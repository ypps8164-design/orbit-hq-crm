import { useCallback, useEffect, useState } from 'react'
import type { Account, NavTab } from './types/crm'
import { useCrmStore } from './hooks/useCrmStore'
import { useToast } from './hooks/useToast'
import {
  clearSession,
  loadSavedSession,
  resolveActiveAccount,
} from './services/authLock'
import {
  gasStorageService,
  loadGasConfig,
  storageService,
} from './services/storage'
import { PasscodeLockScreen } from './components/auth/PasscodeLockScreen'
import { KpiHeroHeader } from './components/layout/KpiHeroHeader'
import { BottomNav } from './components/layout/BottomNav'
import { ToastBanner } from './components/layout/ToastBanner'
import { FunnelTab } from './components/funnel/FunnelTab'
import { OnboardingTab } from './components/onboarding/OnboardingTab'
import { BillingTab } from './components/billing/BillingTab'
import { TweaksTab } from './components/tweaks/TweaksTab'
import { SystemTab } from './components/system/SystemTab'

interface AuthenticatedCrmAppProps {
  currentUser: Account
  onAccountUpdated: (account: Account) => void
  onAccountsChanged: (accounts: Account[]) => void
  onLockLogout: (reason?: string) => void
}

function AuthenticatedCrmApp({
  currentUser,
  onAccountUpdated,
  onAccountsChanged,
  onLockLogout,
}: AuthenticatedCrmAppProps) {
  const isAdmin = currentUser.role === 'admin'
  const [activeTab, setActiveTab] = useState<NavTab>('funnel')
  const [kpiCollapsed, setKpiCollapsed] = useState(false)

  // Strict route-level financial guard: agent can never land on billing tab
  const safeActiveTab: NavTab =
    !isAdmin && activeTab === 'billing' ? 'funnel' : activeTab

  const handleSelectTab = useCallback(
    (tab: NavTab) => {
      if (!isAdmin && tab === 'billing') {
        setActiveTab('funnel')
        return
      }
      setActiveTab(tab)
    },
    [isAdmin],
  )

  const {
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
    setClientTestimonialStatus,
    addClientDirectly,
    addTweak,
    toggleTweakStatus,
    deleteTweak,
    setAppQuotaLimit,
    toggleInternalApp,
    importJsonData,
    clearAllData,
  } = useCrmStore({
    currentUser,
    onAccountUpdated,
    onAccountsChanged,
    onForceLogout: (reason) => onLockLogout(reason),
  })

  const { toast, showToast } = useToast()

  return (
    <div className="min-h-dvh bg-[#F4F6FA] text-[#0F172A]">
      {/* Top Midnight Navy Hero + Role-Isolated KPI Dashboard */}
      <KpiHeroHeader
        currentUser={currentUser}
        kpi={kpi}
        currentMonth={currentMonth}
        collapsed={kpiCollapsed}
        cloudSync={cloudSync}
        onToggleCollapse={() => setKpiCollapsed((prev) => !prev)}
        onOpenCloudSettings={() => {
          if (isAdmin) setActiveTab('system')
        }}
        onRetrySync={() => {
          void pushToCloud().then((res) => {
            showToast(res.message, res.ok ? 'success' : 'warning')
          })
        }}
        onLockLogout={() => onLockLogout()}
      />

      {/* Main Content Container (pb-24 protects against fixed bottom nav) */}
      <main className="mx-auto max-w-3xl px-4 pt-3.5 pb-24">
        {safeActiveTab === 'funnel' && (
          <FunnelTab
            isAdmin={isAdmin}
            leads={data.leads}
            founderClientsCount={kpi.founderClientsCount}
            onAddLead={addLead}
            onUpdateLead={updateLead}
            onDeleteLead={deleteLead}
            onConvertLeadToClient={convertLeadToClient}
            onNavigateToOnboarding={() => handleSelectTab('onboarding')}
            onShowToast={showToast}
          />
        )}

        {safeActiveTab === 'onboarding' && (
          <OnboardingTab
            clients={data.clients}
            onUpdateStep={updateOnboardingStep}
            onMarkLaunched={markClientLaunched}
            onShowToast={showToast}
          />
        )}

        {/* Strict Financial Isolation: BillingTab is never mounted for non-admin roles */}
        {isAdmin && safeActiveTab === 'billing' && (
          <BillingTab
            clients={data.clients}
            currentMonth={currentMonth}
            founderClientsCount={kpi.founderClientsCount}
            onToggleMonthlyPayment={toggleMonthlyPayment}
            onToggleSetupFeePaid={toggleSetupFeePaid}
            onUpdateClient={updateClient}
            onAddClient={addClientDirectly}
            onShowToast={showToast}
          />
        )}

        {safeActiveTab === 'tweaks' && (
          <TweaksTab
            isAdmin={isAdmin}
            clients={data.clients}
            tweaks={data.tweaks}
            currentMonth={currentMonth}
            onAddTweak={addTweak}
            onToggleTweakStatus={toggleTweakStatus}
            onDeleteTweak={deleteTweak}
            onShowToast={showToast}
          />
        )}

        {safeActiveTab === 'system' && (
          <SystemTab
            currentUser={currentUser}
            data={data}
            usedAppSlots={kpi.usedAppSlots}
            cloudSync={cloudSync}
            onChangeOwnPassword={changeOwnPassword}
            onRenameAgent={renameAgentAccount}
            onResetAgentPassword={resetAgentPassword}
            onToggleAgentActive={toggleAgentActive}
            onTestGasConnection={testGasConnection}
            onUpdateGasConfig={updateGasConfig}
            onPullFromCloud={pullFromCloud}
            onPushToCloud={pushToCloud}
            onSetAppQuotaLimit={setAppQuotaLimit}
            onToggleInternalApp={toggleInternalApp}
            onUpdateClient={updateClient}
            onSetTestimonialStatus={setClientTestimonialStatus}
            onImportJson={importJsonData}
            onClearAll={clearAllData}
            onLockLogout={() => onLockLogout()}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Floating Midnight Navy Toast above Bottom Nav */}
      <ToastBanner toast={toast} />

      {/* Frosted Glass Fixed Bottom Navigation (5 tabs for Admin, 4 tabs for Agent) */}
      <BottomNav
        role={currentUser.role}
        activeTab={safeActiveTab}
        onSelectTab={handleSelectTab}
      />
    </div>
  )
}

export default function App() {
  const [accounts, setAccounts] = useState<Account[]>(
    () => storageService.load().accounts,
  )
  const [currentUser, setCurrentUser] = useState<Account | null>(() => {
    const initialAccounts = storageService.load().accounts
    const resolved = resolveActiveAccount(loadSavedSession(), initialAccounts)
    if (!resolved.account && resolved.reason) {
      clearSession()
    }
    return resolved.account
  })
  const [lockNotice, setLockNotice] = useState<string | null>(() => {
    const initialAccounts = storageService.load().accounts
    const resolved = resolveActiveAccount(loadSavedSession(), initialAccounts)
    return !resolved.account && resolved.reason ? resolved.reason : null
  })
  const [syncingAccounts, setSyncingAccounts] = useState(false)

  // On lock screen, pull latest accounts from Google Sheets (if configured) so password changes & disables sync across devices
  useEffect(() => {
    if (currentUser) return
    const cfg = loadGasConfig()
    if (!cfg.enabled || !cfg.webAppUrl) return

    let active = true
    setSyncingAccounts(true)
    void gasStorageService
      .loadAccountsOnly(cfg)
      .then((res) => {
        if (!active || !res) return
        setAccounts(res.accounts)
        const cached = storageService.load()
        storageService.save({ ...cached, accounts: res.accounts })
      })
      .catch(() => {
        // Offline fallback: keep local accounts silently
      })
      .finally(() => {
        if (active) setSyncingAccounts(false)
      })

    return () => {
      active = false
    }
  }, [currentUser])

  const handleLockLogout = useCallback((reason?: string) => {
    clearSession()
    setAccounts(storageService.load().accounts)
    setLockNotice(reason || '已登出並鎖定此裝置，請重新選擇身分並輸入密碼')
    setCurrentUser(null)
  }, [])

  const handleAccountsChanged = useCallback((nextAccounts: Account[]) => {
    setAccounts(nextAccounts)
  }, [])

  if (!currentUser) {
    return (
      <PasscodeLockScreen
        accounts={accounts}
        syncingAccounts={syncingAccounts}
        notice={lockNotice}
        onUnlocked={(account) => {
          setLockNotice(null)
          setCurrentUser(account)
        }}
      />
    )
  }

  return (
    <AuthenticatedCrmApp
      currentUser={currentUser}
      onAccountUpdated={setCurrentUser}
      onAccountsChanged={handleAccountsChanged}
      onLockLogout={handleLockLogout}
    />
  )
}
