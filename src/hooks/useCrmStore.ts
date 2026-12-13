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

  // Stable refs to prevent callback identity changes from ever re-triggering boot load
  const latestDataRef = useRef<CrmData>(data)
  const latestConfigRef = useRef<GasConfig>(gasConfig)
  const latestUserRef = useRef<Account>(currentUser)
  const onAccountUpdatedRef = useRef(onAccountUpdated)
  const onAccountsChangedRef = useRef(onAccountsChanged)
  const onForceLogoutRef = useRef(onForceLogout)

  // Concurrency & race-condition guards
  const hasBootPulledRef = useRef<boolean>(false)
  const mutationVersionRef = useRef<number>(0)
  const isSavingRef = useRef<boolean>(false)
  const pendingResaveRef = useRef<boolean>(false)
  const debounceTimerRef = useRef<number | null>(null)

  latestDataRef.current = data
  latestConfigRef.current = gasConfig
  latestUserRef.current = currentUser
  onAccountUpdatedRef.current = onAccountUpdated
  onAccountsChangedRef.current = onAccountsChanged
  onForceLogoutRef.current = onForceLogout

  // Always persist immediately to LocalStorage for instant 0ms mobile UX & offline fallback
  useEffect(() => {
    storageService.save(data)
    onAccountsChangedRef.current(data.accounts)
  }, [data])

  // Serialized cloud write queue: guarantees empty arrays (e.g. leads: []) always save cleanly and never race
  const runSerializedCloudSave = useCallback(
    async (
      overrideConfig?: GasConfig,
      overrideData?: CrmData,
    ): Promise<{ ok: boolean; message: string }> => {
      const cfg = overrideConfig ?? latestConfigRef.current
      if (!cfg.enabled || !cfg.webAppUrl) {
        return { ok: false, message: '尚未啟用 Google Apps Script 雲端同步' }
      }

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = null
      }

      if (isSavingRef.current) {
        pendingResaveRef.current = true
        return { ok: true, message: '已排入雲端存檔佇列' }
      }

      isSavingRef.current = true
      setSyncStatus('saving')
      setSyncError(null)

      let lastResult: { ok: boolean; message: string } = {
        ok: true,
        message: '已將目前資料同步寫入 Google Sheets',
      }

      try {
        let payloadToSave: CrmData | undefined = overrideData
        while (true) {
          pendingResaveRef.current = false
          const targetPayload = payloadToSave ?? latestDataRef.current
          payloadToSave = undefined

          const res = await gasStorageService.saveRemote(
            overrideConfig ?? latestConfigRef.current,
            targetPayload,
          )
          setLastSyncedAt(res.updatedAt)
          setSyncError(null)
          lastResult = {
            ok: true,
            message: '已將目前資料同步寫入 Google Sheets',
          }

          if (!pendingResaveRef.current) {
            break
          }
        }
        setSyncStatus('synced')
        return lastResult
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : '雲端自動儲存失敗，資料已保留於本機'
        setSyncStatus('error')
        setSyncError(msg)
        return { ok: false, message: msg }
      } finally {
        isSavingRef.current = false
      }
    },
    [],
  )

  const scheduleCloudSave = useCallback(
    (immediate: boolean, nextData?: CrmData) => {
      const cfg = latestConfigRef.current
      if (!cfg.enabled || !cfg.webAppUrl) return

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = null
      }

      if (immediate) {
        void runSerializedCloudSave(cfg, nextData)
        return
      }

      setSyncStatus('saving')
      setSyncError(null)
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null
        void runSerializedCloudSave()
      }, 600)
    },
    [runSerializedCloudSave],
  )

  // Central mutation helper: updates state, LocalStorage, mutation version, and triggers cloud save
  const commitMutation = useCallback(
    (
      updater: (prev: CrmData) => CrmData,
      options?: { immediate?: boolean },
    ) => {
      mutationVersionRef.current += 1
      const next = updater(latestDataRef.current)
      latestDataRef.current = next
      setData(next)
      storageService.save(next)
      scheduleCloudSave(Boolean(options?.immediate), next)
      return next
    },
    [scheduleCloudSave],
  )

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  // Pull latest data from Google Sheets (protected against overwriting newer local edits/deletes)
  const pullFromCloud = useCallback(
    async (
      overrideConfig?: GasConfig,
      options?: { force?: boolean },
    ): Promise<{ ok: boolean; initialized: boolean; message: string }> => {
      const cfg = overrideConfig ?? latestConfigRef.current
      if (!cfg.webAppUrl) {
        return {
          ok: false,
          initialized: false,
          message: '尚未設定 Google Apps Script 網址',
        }
      }

      // If a save/delete is currently pending or in flight and this is NOT an explicit manual pull, do not overwrite!
      if (!options?.force && (isSavingRef.current || debounceTimerRef.current)) {
        return {
          ok: true,
          initialized: true,
          message: '目前正在同步寫入中，已略過舊資料覆蓋',
        }
      }

      const versionBeforeLoad = mutationVersionRef.current
      setSyncStatus('loading')
      setSyncError(null)

      try {
        const res = await gasStorageService.loadRemote(cfg)

        // Race-condition guard: if the user edited/deleted anything while loadRemote was in flight, discard stale load!
        if (
          !options?.force &&
          (mutationVersionRef.current !== versionBeforeLoad ||
            isSavingRef.current ||
            debounceTimerRef.current !== null)
        ) {
          return {
            ok: true,
            initialized: res.initialized,
            message: '偵測到更新中的本機異動，已保留最新操作並略過舊快照',
          }
        }

        if (res.initialized) {
          latestDataRef.current = res.data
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
            onForceLogoutRef.current(
              resolved.reason || '帳號權限已更新，請重新登入',
            )
            return {
              ok: false,
              initialized: true,
              message: resolved.reason || '帳號權限已更新',
            }
          }
          onAccountUpdatedRef.current(resolved.account)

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
    [],
  )

  // Manual push button handler
  const pushToCloud = useCallback(
    async (
      overrideConfig?: GasConfig,
      overrideData?: CrmData,
    ): Promise<{ ok: boolean; message: string }> => {
      const cfg = overrideConfig ?? latestConfigRef.current
      if (!cfg.webAppUrl) {
        return { ok: false, message: '尚未設定 Google Apps Script 網址' }
      }
      return runSerializedCloudSave({ ...cfg, enabled: true }, overrideData)
    },
    [runSerializedCloudSave],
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
          debounceTimerRef.current = null
        }
        setSyncStatus('local')
        setSyncError(null)
        return { ok: true, message: '已切換為本機 LocalStorage 儲存模式' }
      }

      if (options?.autoPull !== false) {
        const pullResult = await pullFromCloud(saved, { force: true })
        return { ok: pullResult.ok, message: pullResult.message }
      }

      setSyncStatus('synced')
      setSyncError(null)
      return { ok: true, message: '已儲存 Google Sheets 雲端設定' }
    },
    [pullFromCloud],
  )

  // Run initial cloud sync strictly ONCE per authenticated mount
  useEffect(() => {
    if (hasBootPulledRef.current) return
    hasBootPulledRef.current = true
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

      mutationVersionRef.current += 1
      const nextData: CrmData = {
        ...latestDataRef.current,
        updatedAt: nowIso,
        accounts: latestDataRef.current.accounts.map((a) =>
          a.id === updatedAccount.id ? updatedAccount : a,
        ),
      }

      latestDataRef.current = nextData
      setData(nextData)
      storageService.save(nextData)
      saveSession(updatedAccount)
      onAccountUpdatedRef.current(updatedAccount)

      if (latestConfigRef.current.enabled && latestConfigRef.current.webAppUrl) {
        const pushRes = await runSerializedCloudSave(
          latestConfigRef.current,
          nextData,
        )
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
    [runSerializedCloudSave],
  )

  const renameAgentAccount = useCallback(
    (accountId: string, newName: string) => {
      if (latestUserRef.current.role !== 'admin') return
      const trimmed = newName.trim()
      if (!trimmed) return
      const nowIso = new Date().toISOString()
      commitMutation(
        (prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === accountId && a.role === 'agent'
              ? { ...a, name: trimmed, updatedAt: nowIso }
              : a,
          ),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const resetAgentPassword = useCallback(
    (accountId: string) => {
      if (latestUserRef.current.role !== 'admin') return
      const nowIso = new Date().toISOString()
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const toggleAgentActive = useCallback(
    (accountId: string) => {
      if (latestUserRef.current.role !== 'admin') return
      const nowIso = new Date().toISOString()
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  // --- Leads (漏斗) ---
  const addLead = useCallback(
    (input: Omit<Lead, 'id' | 'createdAt'>) => {
      const newLead: Lead = {
        ...input,
        id: makeId('lead'),
        updatedBy: latestUserRef.current.name,
        createdAt: getTodayDateString(),
      }
      commitMutation(
        (prev) => ({
          ...prev,
          leads: [newLead, ...prev.leads],
        }),
        { immediate: true },
      )
      return newLead
    },
    [commitMutation],
  )

  const updateLead = useCallback(
    (id: string, patch: Partial<Lead>) => {
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
          ...prev,
          leads: prev.leads.map((lead) =>
            lead.id === id ? { ...lead, ...patch, updatedBy: operator } : lead,
          ),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const deleteLead = useCallback(
    (id: string) => {
      commitMutation(
        (prev) => ({
          ...prev,
          leads: prev.leads.filter((lead) => lead.id !== id),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const convertLeadToClient = useCallback(
    (leadId: string, plan: PlanType) => {
      const today = getTodayDateString()
      const operator = latestUserRef.current.name
      const clientId = makeId('client')
      commitMutation(
        (prev) => {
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
        },
        { immediate: true },
      )
    },
    [commitMutation, currentMonth],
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
      // Debounce text input typing, save checkbox toggles immediately
      const isCheckboxToggle = patch.done !== undefined && patch.value === undefined
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: isCheckboxToggle },
      )
    },
    [commitMutation],
  )

  const markClientLaunched = useCallback(
    (clientId: string) => {
      const today = getTodayDateString()
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  // --- Billing & Client General (帳務 & 系統) ---
  const toggleMonthlyPayment = useCallback(
    (clientId: string, monthKey: string = currentMonth) => {
      if (latestUserRef.current.role !== 'admin') return
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation, currentMonth],
  )

  const toggleSetupFeePaid = useCallback(
    (clientId: string) => {
      if (latestUserRef.current.role !== 'admin') return
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const updateClient = useCallback(
    (clientId: string, patch: Partial<Client>) => {
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const setClientSystemStatus = useCallback(
    (clientId: string, systemStatus: SystemStatus) => {
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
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
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const setClientTestimonialStatus = useCallback(
    (clientId: string, testimonialStatus: TestimonialStatus) => {
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
          ...prev,
          clients: prev.clients.map((client) =>
            client.id === clientId
              ? { ...client, testimonialStatus, updatedBy: operator }
              : client,
          ),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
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
      commitMutation(
        (prev) => ({
          ...prev,
          clients: [newClient, ...prev.clients],
        }),
        { immediate: true },
      )
    },
    [commitMutation, currentMonth],
  )

  // --- Tweaks (微調) ---
  const addTweak = useCallback(
    (input: Omit<TweakRecord, 'id'>) => {
      const operator = latestUserRef.current.name
      const newRecord: TweakRecord = {
        ...input,
        id: makeId('tweak'),
        updatedBy: operator,
      }
      commitMutation(
        (prev) => ({
          ...prev,
          tweaks: [newRecord, ...prev.tweaks],
          clients: prev.clients.map((c) =>
            c.id === input.clientId
              ? { ...c, lastMaintainedDate: input.date, updatedBy: operator }
              : c,
          ),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const toggleTweakStatus = useCallback(
    (tweakId: string) => {
      const operator = latestUserRef.current.name
      commitMutation(
        (prev) => ({
          ...prev,
          tweaks: prev.tweaks.map((item) =>
            item.id === tweakId
              ? {
                  ...item,
                  status:
                    item.status === 'completed' ? 'in_progress' : 'completed',
                  updatedBy: operator,
                }
              : item,
          ),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const deleteTweak = useCallback(
    (tweakId: string) => {
      commitMutation(
        (prev) => ({
          ...prev,
          tweaks: prev.tweaks.filter((item) => item.id !== tweakId),
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  // --- Settings & Backup (系統) ---
  const setAppQuotaLimit = useCallback(
    (limit: number | null) => {
      commitMutation(
        (prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            appQuotaLimit: limit,
          },
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const toggleInternalApp = useCallback(
    (appId: string) => {
      commitMutation(
        (prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            internalApps: prev.settings.internalApps.map((app) =>
              app.id === appId ? { ...app, active: !app.active } : app,
            ),
          },
        }),
        { immediate: true },
      )
    },
    [commitMutation],
  )

  const importJsonData = useCallback(
    (rawJson: string) => {
      if (latestUserRef.current.role !== 'admin') return
      const parsed = storageService.parseImportJson(rawJson)
      commitMutation(() => parsed, { immediate: true })
    },
    [commitMutation],
  )

  const clearAllData = useCallback(() => {
    if (latestUserRef.current.role !== 'admin') return
    commitMutation(
      (prev) => storageService.clear(prev.accounts),
      { immediate: true },
    )
  }, [commitMutation])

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
    pullFromCloud: useCallback(
      (cfg?: GasConfig) => pullFromCloud(cfg, { force: true }),
      [pullFromCloud],
    ),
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
