import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  createEmptyOnboardingSteps,
  ONBOARDING_STEPS,
  type Account,
  type Client,
  type CrmData,
  type Lead,
  type OnboardingStepKey,
  type PlanType,
  type SystemStatus,
  type TestimonialStatus,
  type TweakRecord,
} from '../types/crm'
import {
  gasStorageService,
  loadGasConfig,
  saveGasConfig,
  storageService,
  type GasConfig,
  type GasPingResult,
} from '../services/storage'
import {
  clearSession,
  DEFAULT_AGENT_PASSCODE,
  hashPassword,
  loadSavedSession,
  resolveActiveAccount,
  saveSession,
  verifyAccountLogin,
} from '../services/authLock'
import {
  getClientPaymentStatus,
  getCurrentMonthKey,
  getMonthlyFee,
  getTodayDateString,
  PLAN_CONFIG,
} from '../utils/billing'

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export type SyncStatus = 'local' | 'loading' | 'saving' | 'synced' | 'error'

export interface CloudSyncState {
  config: GasConfig
  status: SyncStatus
  lastSyncedAt: string | null
  error: string | null
}

export interface KpiSummary {
  mrr: number
  pendingPaymentsCount: number
  activeLeadsCount: number
  onboardingClientsCount: number
  currentMonthTweaksCount: number
  usedAppSlots: number
  quotaLimit: number | null
  founderClientsCount: number
}

interface UseCrmStoreOptions {
  currentUser: Account
  onAccountUpdated: (account: Account) => void
  onAccountsChanged: (accounts: Account[]) => void
  onForceLogout: (reason: string) => void
}

export function useCrmStore({
  currentUser,
  onAccountUpdated,
  onAccountsChanged,
  onForceLogout,
}: UseCrmStoreOptions) {
  const [data, setData] = useState<CrmData>(() => storageService.load())
  const [gasConfig, setGasConfig] = useState<GasConfig>(() => loadGasConfig())
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    loadGasConfig().enabled ? 'loading' : 'local',
  )
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)

  const currentMonth = useMemo(() => getCurrentMonthKey(), [])
  const latestDataRef = useRef<CrmData>(data)
  const latestConfigRef = useRef<GasConfig>(gasConfig)
  const latestUserRef = useRef<Account>(currentUser)
  const skipNextRemoteSaveRef = useRef<boolean>(true)
  const debounceTimerRef = useRef<number | null>(null)

  latestDataRef.current = data
  latestConfigRef.current = gasConfig
  latestUserRef.current = currentUser

  // Always cache immediately to LocalStorage for instant 0ms mobile UX & offline fallback
  useEffect(() => {
    storageService.save(data)
    onAccountsChanged(data.accounts)
  }, [data, onAccountsChanged])

  // Debounced auto-save to Google Apps Script when cloud mode is enabled
  useEffect(() => {
    if (skipNextRemoteSaveRef.current) {
      skipNextRemoteSaveRef.current = false
      return
    }
    const cfg = latestConfigRef.current
    if (!cfg.enabled || !cfg.webAppUrl) return

    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current)
    }

    setSyncStatus('saving')
    setSyncError(null)

    debounceTimerRef.current = window.setTimeout(async () => {
      try {
        const result = await gasStorageService.saveRemote(
          latestConfigRef.current,
          latestDataRef.current,
        )
        setSyncStatus('synced')
        setLastSyncedAt(result.updatedAt)
        setSyncError(null)
      } catch (err) {
        setSyncStatus('error')
        setSyncError(
          err instanceof Error
            ? err.message
            : '雲端自動儲存失敗，資料已保留於本機',
        )
      }
    }, 750)

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current)
      }
    }
  }, [data])

  // Pull latest data from Google Sheets
  const pullFromCloud = useCallback(
    async (
      overrideConfig?: GasConfig,
    ): Promise<{ ok: boolean; initialized: boolean; message: string }> => {
      const cfg = overrideConfig ?? latestConfigRef.current
      if (!cfg.webAppUrl) {
        return {
          ok: false,
          initialized: false,
          message: '尚未設定 Google Apps Script 網址',
        }
      }

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current)
      }

      setSyncStatus('loading')
      setSyncError(null)

      try {
        const res = await gasStorageService.loadRemote(cfg)
        if (res.initialized) {
          skipNextRemoteSaveRef.current = true
          setData(res.data)
          storageService.save(res.data)
          setSyncStatus('synced')
          setLastSyncedAt(res.serverTime)
          setSyncError(null)

          // Re-verify active session against latest cloud accounts (enforces admin disable / password reset)
          const savedSession = loadSavedSession()
          const resolved = resolveActiveAccount(savedSession, res.data.accounts)
          if (!resolved.account) {
            clearSession()
            onForceLogout(
              resolved.reason || '帳號權限已更新，請重新登入',
            )
            return {
              ok: false,
              initialized: true,
              message: resolved.reason || '帳號權限已更新',
            }
          }
          onAccountUpdated(resolved.account)

          return {
            ok: true,
            initialized: true,
            message: `已從 Google Sheets 載入最新資料（潛客 ${res.data.leads.length}・客戶 ${res.data.clients.length}）`,
          }
        }

        // Brand-new empty spreadsheet: keep local data safe so user can upload it
        setSyncStatus('synced')
        setLastSyncedAt(res.serverTime)
        setSyncError(null)
        return {
          ok: true,
          initialized: false,
          message:
            '已連線至空白 Google Sheets，本機資料已保留，請點「上傳至雲端」寫入初始資料',
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : '無法讀取 Google Sheets 雲端資料'
        setSyncStatus('error')
        setSyncError(msg)
        return { ok: false, initialized: false, message: msg }
      }
    },
    [onAccountUpdated, onForceLogout],
  )

  // Push current local data immediately to Google Sheets
  const pushToCloud = useCallback(
    async (
      overrideConfig?: GasConfig,
      overrideData?: CrmData,
    ): Promise<{ ok: boolean; message: string }> => {
      const cfg = overrideConfig ?? latestConfigRef.current
      if (!cfg.webAppUrl) {
        return { ok: false, message: '尚未設定 Google Apps Script 網址' }
      }

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current)
      }

      setSyncStatus('saving')
      setSyncError(null)

      try {
        const payload = overrideData ?? latestDataRef.current
        const res = await gasStorageService.saveRemote(cfg, payload)
        setSyncStatus('synced')
        setLastSyncedAt(res.updatedAt)
        setSyncError(null)
        return { ok: true, message: '已將目前資料同步寫入 Google Sheets' }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : '寫入 Google Sheets 失敗'
        setSyncStatus('error')
        setSyncError(msg)
        return { ok: false, message: msg }
      }
    },
    [],
  )

  const testGasConnection = useCallback(
    async (config: GasConfig): Promise<GasPingResult> => {
      return gasStorageService.ping(config)
    },
    [],
  )

  const updateGasConfig = useCallback(
    async (
      nextConfig: GasConfig,
      options?: { autoPull?: boolean },
    ): Promise<{ ok: boolean; message: string }> => {
      const saved = saveGasConfig(nextConfig)
      setGasConfig(saved)
      latestConfigRef.current = saved

      if (!saved.enabled) {
        if (debounceTimerRef.current) {
          window.clearTimeout(debounceTimerRef.current)
        }
        setSyncStatus('local')
        setSyncError(null)
        return { ok: true, message: '已切換為本機 LocalStorage 儲存模式' }
      }

      if (options?.autoPull !== false) {
        const pullResult = await pullFromCloud(saved)
        return { ok: pullResult.ok, message: pullResult.message }
      }

      setSyncStatus('synced')
      setSyncError(null)
      return { ok: true, message: '已儲存 Google Sheets 雲端設定' }
    },
    [pullFromCloud],
  )

  // Initial cloud sync on app boot if cloud mode is already enabled
  useEffect(() => {
    const initialCfg = loadGasConfig()
    if (initialCfg.enabled && initialCfg.webAppUrl) {
      void pullFromCloud(initialCfg)
    }
  }, [pullFromCloud])

  const kpi = useMemo<KpiSummary>(() => {
    const activeClients = data.clients.filter(
      (c) => c.systemStatus !== 'paused',
    )

    const mrr = activeClients.reduce(
      (sum, client) =>
        sum + getMonthlyFee(client.plan, client.currentMonthNumber),
      0,
    )

    const pendingPaymentsCount = activeClients.filter(
      (client) => getClientPaymentStatus(client, currentMonth) === 'unpaid',
    ).length

    const activeLeadsCount = data.leads.filter(
      (lead) => lead.stage !== 'signed' && lead.stage !== 'lost',
    ).length

    const onboardingClientsCount = activeClients.filter(
      (client) => !client.onboarding.launchedAt,
    ).length

    const currentMonthTweaksCount = data.tweaks.filter(
      (tweak) => tweak.month === currentMonth,
    ).length

    const activeInternalCount = data.settings.internalApps.filter(
      (app) => app.active,
    ).length
    const activeClientAppsCount = data.clients.filter(
      (client) => client.countsTowardQuota && client.systemStatus !== 'paused',
    ).length

    const founderClientsCount = data.clients.filter(
      (client) => client.plan === 'founder',
    ).length

    return {
      mrr,
      pendingPaymentsCount,
      activeLeadsCount,
      onboardingClientsCount,
      currentMonthTweaksCount,
      usedAppSlots: activeInternalCount + activeClientAppsCount,
      quotaLimit: data.settings.appQuotaLimit,
      founderClientsCount,
    }
  }, [data, currentMonth])

  // --- Accounts & Password Management ---
  const changeOwnPassword = useCallback(
    async (
      currentPlain: string,
      newPlain: string,
    ): Promise<{ ok: boolean; message: string }> => {
      const target = latestDataRef.current.accounts.find(
        (a) => a.id === latestUserRef.current.id,
      )
      if (!target) {
        return { ok: false, message: '找不到目前登入的帳號' }
      }
      const check = verifyAccountLogin(target, currentPlain)
      if (!check.ok) {
        return { ok: false, message: '目前密碼不正確，請重新輸入' }
      }
      const trimmedNew = newPlain.trim()
      if (trimmedNew.length < 4) {
        return { ok: false, message: '新密碼長度至少需 4 碼' }
      }

      const nowIso = new Date().toISOString()
      const updatedAccount: Account = {
        ...target,
        passwordHash: hashPassword(target.id, trimmedNew),
        isDefaultPassword: false,
        sessionVersion: target.sessionVersion + 1,
        updatedAt: nowIso,
      }

      const nextData: CrmData = {
        ...latestDataRef.current,
        updatedAt: nowIso,
        accounts: latestDataRef.current.accounts.map((a) =>
          a.id === updatedAccount.id ? updatedAccount : a,
        ),
      }

      skipNextRemoteSaveRef.current = true
      setData(nextData)
      storageService.save(nextData)
      saveSession(updatedAccount)
      onAccountUpdated(updatedAccount)

      if (latestConfigRef.current.enabled && latestConfigRef.current.webAppUrl) {
        const pushRes = await pushToCloud(latestConfigRef.current, nextData)
        if (!pushRes.ok) {
          return {
            ok: true,
            message: '密碼已更新於本機，但雲端同步失敗，請稍後重試同步',
          }
        }
        return { ok: true, message: '密碼已更新並同步至雲端' }
      }

      return { ok: true, message: '密碼已更新生效' }
    },
    [onAccountUpdated, pushToCloud],
  )

  const renameAgentAccount = useCallback(
    (accountId: string, newName: string) => {
      if (latestUserRef.current.role !== 'admin') return
      const trimmed = newName.trim()
      if (!trimmed) return
      const nowIso = new Date().toISOString()
      setData((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === accountId && a.role === 'agent'
            ? { ...a, name: trimmed, updatedAt: nowIso }
            : a,
        ),
      }))
    },
    [],
  )

  const resetAgentPassword = useCallback((accountId: string) => {
    if (latestUserRef.current.role !== 'admin') return
    const nowIso = new Date().toISOString()
    setData((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === accountId && a.role === 'agent'
          ? {
              ...a,
              passwordHash: hashPassword(a.id, DEFAULT_AGENT_PASSCODE),
              isDefaultPassword: true,
              sessionVersion: a.sessionVersion + 1,
              updatedAt: nowIso,
            }
          : a,
      ),
    }))
  }, [])

  const toggleAgentActive = useCallback((accountId: string) => {
    if (latestUserRef.current.role !== 'admin') return
    const nowIso = new Date().toISOString()
    setData((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) =>
        a.id === accountId && a.role === 'agent'
          ? {
              ...a,
              active: !a.active,
              sessionVersion: a.sessionVersion + 1,
              updatedAt: nowIso,
            }
          : a,
      ),
    }))
  }, [])

  // --- Leads (漏斗) ---
  const addLead = useCallback((input: Omit<Lead, 'id' | 'createdAt'>) => {
    const newLead: Lead = {
      ...input,
      id: makeId('lead'),
      updatedBy: latestUserRef.current.name,
      createdAt: getTodayDateString(),
    }
    setData((prev) => ({
      ...prev,
      leads: [newLead, ...prev.leads],
    }))
    return newLead
  }, [])

  const updateLead = useCallback((id: string, patch: Partial<Lead>) => {
    const operator = latestUserRef.current.name
    setData((prev) => ({
      ...prev,
      leads: prev.leads.map((lead) =>
        lead.id === id ? { ...lead, ...patch, updatedBy: operator } : lead,
      ),
    }))
  }, [])

  const deleteLead = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      leads: prev.leads.filter((lead) => lead.id !== id),
    }))
  }, [])

  const convertLeadToClient = useCallback(
    (leadId: string, plan: PlanType) => {
      const today = getTodayDateString()
      const operator = latestUserRef.current.name
      const clientId = makeId('client')
      setData((prev) => {
        const lead = prev.leads.find((l) => l.id === leadId)
        if (!lead) return prev
        if (lead.convertedClientId) {
          return {
            ...prev,
            leads: prev.leads.map((l) =>
              l.id === leadId
                ? {
                    ...l,
                    stage: 'signed',
                    lastContactDate: today,
                    updatedBy: operator,
                  }
                : l,
            ),
          }
        }
        const newClient: Client = {
          id: clientId,
          leadId: lead.id,
          venueName: lead.venueName,
          businessType: lead.businessType,
          contactName: lead.contactName,
          plan,
          contractStartDate: today,
          contractMonths: PLAN_CONFIG[plan].minContractMonths,
          currentMonthNumber: 1,
          setupFeePaid: false,
          monthlyPayments: {
            [currentMonth]: 'unpaid',
          },
          onboarding: {
            steps: createEmptyOnboardingSteps(),
          },
          systemStatus: 'onboarding',
          glideAccountNote: '總部主帳號｜新簽約待配置',
          appUrl: '',
          lastMaintainedDate: today,
          testimonialStatus: 'not_due',
          countsTowardQuota: true,
          updatedBy: operator,
          createdAt: today,
        }

        return {
          ...prev,
          leads: prev.leads.map((l) =>
            l.id === leadId
              ? {
                  ...l,
                  stage: 'signed',
                  lastContactDate: today,
                  convertedClientId: clientId,
                  updatedBy: operator,
                }
              : l,
          ),
          clients: [newClient, ...prev.clients],
        }
      })
    },
    [currentMonth],
  )

  // --- Onboarding (開通) ---
  const updateOnboardingStep = useCallback(
    (
      clientId: string,
      stepKey: OnboardingStepKey,
      patch: { done?: boolean; value?: string },
    ) => {
      const today = getTodayDateString()
      const operator = latestUserRef.current.name
      setData((prev) => ({
        ...prev,
        clients: prev.clients.map((client) => {
          if (client.id !== clientId) return client
          const currentStep = client.onboarding.steps[stepKey]
          const nextStep = {
            done: patch.done ?? currentStep.done,
            value: patch.value ?? currentStep.value,
          }
          const nextAppUrl =
            stepKey === 'url_delivered' && patch.value !== undefined
              ? patch.value.trim()
              : client.appUrl
          return {
            ...client,
            appUrl: nextAppUrl,
            lastMaintainedDate: today,
            updatedBy: operator,
            onboarding: {
              ...client.onboarding,
              steps: {
                ...client.onboarding.steps,
                [stepKey]: nextStep,
              },
            },
          }
        }),
      }))
    },
    [],
  )

  const markClientLaunched = useCallback((clientId: string) => {
    const today = getTodayDateString()
    const operator = latestUserRef.current.name
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((client) => {
        if (client.id !== clientId) return client
        const allDone = ONBOARDING_STEPS.every(
          (step) => client.onboarding.steps[step.key]?.done,
        )
        if (!allDone) return client
        return {
          ...client,
          systemStatus: 'active',
          lastMaintainedDate: today,
          updatedBy: operator,
          onboarding: {
            ...client.onboarding,
            launchedAt: client.onboarding.launchedAt ?? today,
          },
        }
      }),
    }))
  }, [])

  // --- Billing & Client General (帳務 & 系統) ---
  const toggleMonthlyPayment = useCallback(
    (clientId: string, monthKey: string = currentMonth) => {
      if (latestUserRef.current.role !== 'admin') return
      const operator = latestUserRef.current.name
      setData((prev) => ({
        ...prev,
        clients: prev.clients.map((client) => {
          if (client.id !== clientId) return client
          const current = getClientPaymentStatus(client, monthKey)
          const nextStatus = current === 'paid' ? 'unpaid' : 'paid'
          return {
            ...client,
            updatedBy: operator,
            monthlyPayments: {
              ...client.monthlyPayments,
              [monthKey]: nextStatus,
            },
          }
        }),
      }))
    },
    [currentMonth],
  )

  const toggleSetupFeePaid = useCallback((clientId: string) => {
    if (latestUserRef.current.role !== 'admin') return
    const operator = latestUserRef.current.name
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((client) =>
        client.id === clientId
          ? {
              ...client,
              setupFeePaid: !client.setupFeePaid,
              updatedBy: operator,
            }
          : client,
      ),
    }))
  }, [])

  const updateClient = useCallback((clientId: string, patch: Partial<Client>) => {
    const operator = latestUserRef.current.name
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((client) => {
        if (client.id !== clientId) return client
        const updated: Client = { ...client, ...patch, updatedBy: operator }
        if (patch.appUrl !== undefined) {
          updated.onboarding = {
            ...client.onboarding,
            steps: {
              ...client.onboarding.steps,
              url_delivered: {
                ...client.onboarding.steps.url_delivered,
                value: patch.appUrl,
              },
            },
          }
        }
        return updated
      }),
    }))
  }, [])

  const setClientSystemStatus = useCallback(
    (clientId: string, systemStatus: SystemStatus) => {
      const operator = latestUserRef.current.name
      setData((prev) => ({
        ...prev,
        clients: prev.clients.map((client) =>
          client.id === clientId
            ? {
                ...client,
                systemStatus,
                lastMaintainedDate: getTodayDateString(),
                updatedBy: operator,
              }
            : client,
        ),
      }))
    },
    [],
  )

  const setClientTestimonialStatus = useCallback(
    (clientId: string, testimonialStatus: TestimonialStatus) => {
      const operator = latestUserRef.current.name
      setData((prev) => ({
        ...prev,
        clients: prev.clients.map((client) =>
          client.id === clientId
            ? { ...client, testimonialStatus, updatedBy: operator }
            : client,
        ),
      }))
    },
    [],
  )

  const addClientDirectly = useCallback(
    (input: {
      venueName: string
      businessType: Client['businessType']
      contactName: string
      plan: PlanType
      contractStartDate: string
      currentMonthNumber: number
      setupFeePaid: boolean
    }) => {
      if (latestUserRef.current.role !== 'admin') return
      const today = getTodayDateString()
      const operator = latestUserRef.current.name
      const newClient: Client = {
        id: makeId('client'),
        venueName: input.venueName,
        businessType: input.businessType,
        contactName: input.contactName,
        plan: input.plan,
        contractStartDate: input.contractStartDate,
        contractMonths: PLAN_CONFIG[input.plan].minContractMonths,
        currentMonthNumber: input.currentMonthNumber,
        setupFeePaid: input.setupFeePaid,
        monthlyPayments: {
          [currentMonth]: 'unpaid',
        },
        onboarding: {
          steps: createEmptyOnboardingSteps(),
        },
        systemStatus: 'onboarding',
        glideAccountNote: '總部主帳號｜新建立客戶',
        appUrl: '',
        lastMaintainedDate: today,
        testimonialStatus: 'not_due',
        countsTowardQuota: true,
        updatedBy: operator,
        createdAt: today,
      }
      setData((prev) => ({
        ...prev,
        clients: [newClient, ...prev.clients],
      }))
    },
    [currentMonth],
  )

  // --- Tweaks (微調) ---
  const addTweak = useCallback((input: Omit<TweakRecord, 'id'>) => {
    const operator = latestUserRef.current.name
    const newRecord: TweakRecord = {
      ...input,
      id: makeId('tweak'),
      updatedBy: operator,
    }
    setData((prev) => ({
      ...prev,
      tweaks: [newRecord, ...prev.tweaks],
      clients: prev.clients.map((c) =>
        c.id === input.clientId
          ? { ...c, lastMaintainedDate: input.date, updatedBy: operator }
          : c,
      ),
    }))
  }, [])

  const toggleTweakStatus = useCallback((tweakId: string) => {
    const operator = latestUserRef.current.name
    setData((prev) => ({
      ...prev,
      tweaks: prev.tweaks.map((item) =>
        item.id === tweakId
          ? {
              ...item,
              status: item.status === 'completed' ? 'in_progress' : 'completed',
              updatedBy: operator,
            }
          : item,
      ),
    }))
  }, [])

  const deleteTweak = useCallback((tweakId: string) => {
    setData((prev) => ({
      ...prev,
      tweaks: prev.tweaks.filter((item) => item.id !== tweakId),
    }))
  }, [])

  // --- Settings & Backup (系統) ---
  const setAppQuotaLimit = useCallback((limit: number | null) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        appQuotaLimit: limit,
      },
    }))
  }, [])

  const toggleInternalApp = useCallback((appId: string) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        internalApps: prev.settings.internalApps.map((app) =>
          app.id === appId ? { ...app, active: !app.active } : app,
        ),
      },
    }))
  }, [])

  const importJsonData = useCallback((rawJson: string) => {
    if (latestUserRef.current.role !== 'admin') return
    const parsed = storageService.parseImportJson(rawJson)
    setData(parsed)
  }, [])

  const clearAllData = useCallback(() => {
    if (latestUserRef.current.role !== 'admin') return
    const empty = storageService.clear(latestDataRef.current.accounts)
    setData(empty)
  }, [])

  const cloudSync = useMemo<CloudSyncState>(
    () => ({
      config: gasConfig,
      status: syncStatus,
      lastSyncedAt,
      error: syncError,
    }),
    [gasConfig, syncStatus, lastSyncedAt, syncError],
  )

  return {
    data,
    kpi,
    currentMonth,
    cloudSync,
    updateGasConfig,
    testGasConnection,
    pullFromCloud,
    pushToCloud,
    changeOwnPassword,
    renameAgentAccount,
    resetAgentPassword,
    toggleAgentActive,
    addLead,
    updateLead,
    deleteLead,
    convertLeadToClient,
    updateOnboardingStep,
    markClientLaunched,
    toggleMonthlyPayment,
    toggleSetupFeePaid,
    updateClient,
    setClientSystemStatus,
    setClientTestimonialStatus,
    addClientDirectly,
    addTweak,
    toggleTweakStatus,
    deleteTweak,
    setAppQuotaLimit,
    toggleInternalApp,
    importJsonData,
    clearAllData,
  }
}
