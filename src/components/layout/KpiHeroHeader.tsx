import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Lock,
  Orbit,
  RefreshCw,
} from 'lucide-react'
import type { Account } from '../../types/crm'
import type { CloudSyncState, KpiSummary } from '../../hooks/useCrmStore'
import { formatCurrency, formatMonthDisplay } from '../../utils/billing'

interface KpiHeroHeaderProps {
  currentUser: Account
  kpi: KpiSummary
  currentMonth: string
  collapsed: boolean
  cloudSync: CloudSyncState
  onToggleCollapse: () => void
  onOpenCloudSettings: () => void
  onRetrySync: () => void
  onLockLogout: () => void
}

export function KpiHeroHeader({
  currentUser,
  kpi,
  currentMonth,
  collapsed,
  cloudSync,
  onToggleCollapse,
  onOpenCloudSettings,
  onRetrySync,
  onLockLogout,
}: KpiHeroHeaderProps) {
  const isAdmin = currentUser.role === 'admin'
  const isQuotaFull =
    kpi.quotaLimit !== null && kpi.usedAppSlots >= kpi.quotaLimit
  const quotaText =
    kpi.quotaLimit === null
      ? `${kpi.usedAppSlots} / 無限`
      : `${kpi.usedAppSlots} / ${kpi.quotaLimit}`

  const isBusy =
    cloudSync.status === 'loading' || cloudSync.status === 'saving'

  const syncBadgeLabel =
    cloudSync.status === 'local'
      ? '本機模式'
      : cloudSync.status === 'loading'
        ? '讀取雲端...'
        : cloudSync.status === 'saving'
          ? '同步中...'
          : cloudSync.status === 'synced'
            ? '雲端已同步'
            : '同步異常'

  return (
    <header className="px-4 pb-1 pt-safe-header">
      <div className="mx-auto max-w-3xl rounded-2xl bg-gradient-to-br from-[#1C2541] via-[#212E52] to-[#26355D] p-4 sm:p-5 text-white shadow-[0_10px_28px_rgba(28,37,65,0.22)]">
        {/* Top Brand Row */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E5B85B]/15 ring-1 ring-[#E5B85B]/35">
              <Orbit className="h-5 w-5 text-[#E5B85B]" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-[16px] font-bold tracking-wide text-white">
                  星軌 ORBIT
                </h1>
                <span className="whitespace-nowrap shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#FCD37D]">
                  {currentUser.name}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300/85">
                <span className="whitespace-nowrap shrink-0 tabular-nums">
                  {formatMonthDisplay(currentMonth)}
                </span>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={onOpenCloudSettings}
                    className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      cloudSync.status === 'synced'
                        ? 'bg-emerald-400/15 text-emerald-200'
                        : cloudSync.status === 'error'
                          ? 'bg-rose-400/20 text-rose-200'
                          : isBusy
                            ? 'bg-[#E5B85B]/20 text-[#FCD37D]'
                            : 'bg-white/10 text-slate-200 hover:bg-white/15'
                    }`}
                  >
                    {isBusy ? (
                      <RefreshCw
                        className="h-2.5 w-2.5 shrink-0 animate-spin"
                        strokeWidth={2.2}
                      />
                    ) : cloudSync.status === 'synced' ? (
                      <Cloud className="h-2.5 w-2.5 shrink-0" strokeWidth={2.2} />
                    ) : cloudSync.status === 'error' ? (
                      <AlertCircle
                        className="h-2.5 w-2.5 shrink-0"
                        strokeWidth={2.2}
                      />
                    ) : (
                      <CloudOff
                        className="h-2.5 w-2.5 shrink-0"
                        strokeWidth={2.2}
                      />
                    )}
                    <span>{syncBadgeLabel}</span>
                  </button>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                      cloudSync.status === 'synced'
                        ? 'bg-emerald-400/15 text-emerald-200'
                        : isBusy
                          ? 'bg-[#E5B85B]/20 text-[#FCD37D]'
                          : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {isBusy ? (
                      <RefreshCw
                        className="h-2.5 w-2.5 shrink-0 animate-spin"
                        strokeWidth={2.2}
                      />
                    ) : cloudSync.status === 'synced' ? (
                      <Cloud className="h-2.5 w-2.5 shrink-0" strokeWidth={2.2} />
                    ) : (
                      <CloudOff
                        className="h-2.5 w-2.5 shrink-0"
                        strokeWidth={2.2}
                      />
                    )}
                    <span>{syncBadgeLabel}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-expanded={!collapsed}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-medium text-slate-100 ring-1 ring-white/10 transition-all duration-150 hover:bg-white/15 active:scale-[0.98]"
            >
              <span>{collapsed ? '展開' : '收合'}</span>
              {collapsed ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              ) : (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              )}
            </button>

            <button
              type="button"
              onClick={onLockLogout}
              title="登出並鎖定系統"
              aria-label="登出並鎖定系統"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-100 ring-1 ring-white/10 transition-all duration-150 hover:bg-white/20 active:scale-[0.96]"
            >
              <Lock className="h-4 w-4 text-[#E5B85B]" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Cloud Sync Error Quick Retry Bar */}
        {cloudSync.status === 'error' && cloudSync.error && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-100">
            <span className="min-w-0 truncate">{cloudSync.error}</span>
            <button
              type="button"
              onClick={onRetrySync}
              className="whitespace-nowrap shrink-0 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25 active:scale-[0.97]"
            >
              重新同步
            </button>
          </div>
        )}

        {/* Role-Isolated KPI Grid */}
        {!collapsed &&
          (isAdmin ? (
            /* Admin: Full 2x2 Financial + Operational KPIs */
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {/* 1. MRR */}
              <div className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-xs">
                <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  本月預估月費收入
                </p>
                <p className="mt-1.5 text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums text-[#E5B85B]">
                  {formatCurrency(kpi.mrr)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                  MRR 啟用中總計
                </p>
              </div>

              {/* 2. Pending Billing */}
              <div className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-xs">
                <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  本月待對帳家數
                </p>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span
                    className={`text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums ${
                      kpi.pendingPaymentsCount > 0
                        ? 'text-[#FCD37D]'
                        : 'text-emerald-300'
                    }`}
                  >
                    {kpi.pendingPaymentsCount}
                  </span>
                  <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                    家
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                  {kpi.pendingPaymentsCount > 0
                    ? '尚未標記已收款'
                    : '本月已全數對帳'}
                </p>
              </div>

              {/* 3. Active Leads */}
              <div className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-xs">
                <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  進行中潛在客戶
                </p>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums text-white">
                    {kpi.activeLeadsCount}
                  </span>
                  <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                    筆
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                  體驗／健檢／報價中
                </p>
              </div>

              {/* 4. Published App Quota */}
              <div className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-xs">
                <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  已發布 App 額度
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span
                    className={`text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums whitespace-nowrap ${
                      isQuotaFull ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {quotaText}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                  {isQuotaFull ? '已達方案上限' : '含內部與正式客戶'}
                </p>
              </div>
            </div>
          ) : (
            /* Agent: Strictly Financial-Free 2-Column Operational KPIs */
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-xs">
                <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  進行中潛在客戶
                </p>
                <div className="mt-1.5 flex items-baseline gap-1">
                  <span className="text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums text-[#E5B85B]">
                    {kpi.activeLeadsCount}
                  </span>
                  <span className="text-xs font-medium text-slate-300 whitespace-nowrap">
                    筆
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                  體驗／健檢／報價中
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-xs">
                <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                  導入中／本月微調
                </p>
                <div className="mt-1.5 flex items-baseline gap-1.5">
                  <span className="text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums text-white">
                    {kpi.onboardingClientsCount}
                  </span>
                  <span className="text-xs text-white/40">/</span>
                  <span className="text-[18px] sm:text-[20px] font-semibold tracking-tight tabular-nums text-white">
                    {kpi.currentMonthTweaksCount}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400 whitespace-nowrap">
                  導入場館・本月微調數
                </p>
              </div>
            </div>
          ))}
      </div>
    </header>
  )
}
