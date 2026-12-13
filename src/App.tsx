import { useState } from 'react'
import type { NavTab } from './types/crm'
import { useCrmStore } from './hooks/useCrmStore'
import { useToast } from './hooks/useToast'
import { isDeviceUnlocked, lockDevice } from './services/authLock'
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
  onLockLogout: () => void
}

function AuthenticatedCrmApp({ onLockLogout }: AuthenticatedCrmAppProps) {
  const [activeTab, setActiveTab] = useState<NavTab>('funnel')
  const [kpiCollapsed, setKpiCollapsed] = useState(false)

  const {
    data,
    kpi,
    currentMonth,
    cloudSync,
    updateGasConfig,
    testGasConnection,
    pullFromCloud,
    pushToCloud,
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
    resetDemoData,
  } = useCrmStore()

  const { toast, showToast } = useToast()

  return (
    <div className="min-h-dvh bg-[#F4F6FA] text-[#0F172A]">
      {/* Top Midnight Navy Hero + 2x2 Live KPI Dashboard */}
      <KpiHeroHeader
        kpi={kpi}
        currentMonth={currentMonth}
        collapsed={kpiCollapsed}
        cloudSync={cloudSync}
        onToggleCollapse={() => setKpiCollapsed((prev) => !prev)}
        onOpenCloudSettings={() => setActiveTab('system')}
        onRetrySync={() => {
          void pushToCloud().then((res) => {
            showToast(res.message, res.ok ? 'success' : 'warning')
          })
        }}
        onLockLogout={onLockLogout}
      />

      {/* Main Content Container (pb-24 protects against fixed bottom nav) */}
      <main className="mx-auto max-w-3xl px-4 pt-3.5 pb-24">
        {activeTab === 'funnel' && (
          <FunnelTab
            leads={data.leads}
            founderClientsCount={kpi.founderClientsCount}
            onAddLead={addLead}
            onUpdateLead={updateLead}
            onDeleteLead={deleteLead}
            onConvertLeadToClient={convertLeadToClient}
            onNavigateToOnboarding={() => setActiveTab('onboarding')}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'onboarding' && (
          <OnboardingTab
            clients={data.clients}
            onUpdateStep={updateOnboardingStep}
            onMarkLaunched={markClientLaunched}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'billing' && (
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

        {activeTab === 'tweaks' && (
          <TweaksTab
            clients={data.clients}
            tweaks={data.tweaks}
            currentMonth={currentMonth}
            onAddTweak={addTweak}
            onToggleTweakStatus={toggleTweakStatus}
            onDeleteTweak={deleteTweak}
            onShowToast={showToast}
          />
        )}

        {activeTab === 'system' && (
          <SystemTab
            data={data}
            usedAppSlots={kpi.usedAppSlots}
            cloudSync={cloudSync}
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
            onResetDemo={resetDemoData}
            onLockLogout={onLockLogout}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Floating Midnight Navy Toast above Bottom Nav */}
      <ToastBanner toast={toast} />

      {/* Frosted Glass Fixed 5-Tab Bottom Navigation */}
      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  )
}

export default function App() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isDeviceUnlocked())
  const [lockNotice, setLockNotice] = useState<string | null>(null)

  const handleLockLogout = () => {
    lockDevice()
    setLockNotice('已登出並鎖定此裝置，請重新輸入密碼進入')
    setUnlocked(false)
  }

  if (!unlocked) {
    return (
      <PasscodeLockScreen
        notice={lockNotice}
        onUnlocked={() => {
          setLockNotice(null)
          setUnlocked(true)
        }}
      />
    )
  }

  return <AuthenticatedCrmApp onLockLogout={handleLockLogout} />
}
