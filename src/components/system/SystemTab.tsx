import { useRef, useState } from 'react'
import {
  AlertCircle,
  AppWindow,
  Calendar,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Layers,
  Settings2,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  SYSTEM_STATUS_LABEL,
  TESTIMONIAL_STATUS_LABEL,
  type Account,
  type Client,
  type CrmData,
  type SystemStatus,
  type TestimonialStatus,
} from '../../types/crm'
import type { CloudSyncState } from '../../hooks/useCrmStore'
import {
  downloadBackupFile,
  type GasConfig,
  type GasPingResult,
} from '../../services/storage'
import { copyToClipboard } from '../../utils/billing'
import { EmptyState } from '../layout/EmptyState'
import { AccountSecurityCard } from './AccountSecurityCard'
import { ClientSystemModal } from './ClientSystemModal'
import { CloudSyncCard } from './CloudSyncCard'
import { TeamAccountsCard } from './TeamAccountsCard'

interface SystemTabProps {
  currentUser: Account
  data: CrmData
  usedAppSlots: number
  cloudSync: CloudSyncState
  onChangeOwnPassword: (
    currentPlain: string,
    newPlain: string,
  ) => Promise<{ ok: boolean; message: string }>
  onRenameAgent: (accountId: string, newName: string) => void
  onResetAgentPassword: (accountId: string) => void
  onToggleAgentActive: (accountId: string) => void
  onTestGasConnection: (config: GasConfig) => Promise<GasPingResult>
  onUpdateGasConfig: (
    nextConfig: GasConfig,
    options?: { autoPull?: boolean },
  ) => Promise<{ ok: boolean; message: string }>
  onPullFromCloud: (
    overrideConfig?: GasConfig,
  ) => Promise<{ ok: boolean; initialized: boolean; message: string }>
  onPushToCloud: (
    overrideConfig?: GasConfig,
  ) => Promise<{ ok: boolean; message: string }>
  onSetAppQuotaLimit: (limit: number | null) => void
  onToggleInternalApp: (appId: string) => void
  onUpdateClient: (clientId: string, patch: Partial<Client>) => void
  onSetTestimonialStatus: (
    clientId: string,
    status: TestimonialStatus,
  ) => void
  onImportJson: (rawJson: string) => void
  onClearAll: () => void
  onLockLogout: () => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

const SYSTEM_STATUS_STYLE: Record<SystemStatus, string> = {
  active: 'border-emerald-200/80 bg-emerald-50 text-emerald-700',
  onboarding: 'border-amber-200/80 bg-amber-50 text-amber-800',
  paused: 'border-slate-200 bg-slate-100 text-slate-500',
}

const TESTIMONIAL_OPTIONS: TestimonialStatus[] = [
  'not_due',
  'pending',
  'completed',
]

export function SystemTab({
  currentUser,
  data,
  usedAppSlots,
  cloudSync,
  onChangeOwnPassword,
  onRenameAgent,
  onResetAgentPassword,
  onToggleAgentActive,
  onTestGasConnection,
  onUpdateGasConfig,
  onPullFromCloud,
  onPushToCloud,
  onSetAppQuotaLimit,
  onToggleInternalApp,
  onUpdateClient,
  onSetTestimonialStatus,
  onImportJson,
  onClearAll,
  onLockLogout,
  onShowToast,
}: SystemTabProps) {
  const isAdmin = currentUser.role === 'admin'
  const showDefaultPwdHint =
    currentUser.role === 'agent' && currentUser.isDefaultPassword

  const [editingQuota, setEditingQuota] = useState(false)
  const [customQuotaInput, setCustomQuotaInput] = useState(
    data.settings.appQuotaLimit ? String(data.settings.appQuotaLimit) : '10',
  )
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const quotaLimit = data.settings.appQuotaLimit
  const isUnlimited = quotaLimit === null
  const usagePercent =
    isUnlimited || quotaLimit <= 0
      ? 25
      : Math.min(100, Math.round((usedAppSlots / quotaLimit) * 100))
  const isQuotaFull = !isUnlimited && usedAppSlots >= quotaLimit

  const occupiedClients = data.clients.filter(
    (c) => c.countsTowardQuota && c.systemStatus !== 'paused',
  )

  const handleApplyCustomQuota = () => {
    const parsed = Number(customQuotaInput)
    if (!Number.isFinite(parsed) || parsed < 1) {
      onShowToast('請輸入大於 0 的額度上限數字', 'warning')
      return
    }
    onSetAppQuotaLimit(Math.floor(parsed))
    setEditingQuota(false)
    onShowToast(`已更新 App 額度上限為 ${Math.floor(parsed)} 個`, 'success')
  }

  const handleCopyUrl = async (url: string) => {
    if (!url.trim()) {
      onShowToast('尚未設定此客戶的 App 網址', 'warning')
      return
    }
    const ok = await copyToClipboard(url.trim())
    if (ok) {
      onShowToast('已複製客戶系統網址', 'success')
    } else {
      onShowToast('複製失敗，請檢查瀏覽器權限', 'warning')
    }
  }

  const handleOpenUrl = (client: Client) => {
    if (!client.appUrl.trim()) {
      setEditingClient(client)
      onShowToast('請先填入客戶獨立 App 網址', 'warning')
      return
    }
    window.open(client.appUrl.trim(), '_blank', 'noopener,noreferrer')
  }

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '')
        onImportJson(text)
        onShowToast('已成功匯入 JSON 備份並還原資料', 'success')
      } catch (err) {
        onShowToast(
          err instanceof Error ? err.message : '匯入失敗，請檢查檔案格式',
          'warning',
        )
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <section className="space-y-4">
      {/* Default Password Soft Reminder for Agents */}
      {showDefaultPwdHint && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#E5B85B]/55 bg-[#E5B85B]/15 p-3.5 text-xs leading-relaxed text-[#78530E]">
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#B47B15]"
            strokeWidth={2}
          />
          <span className="font-medium">
            您目前使用預設密碼，建議立即修改為個人專屬密碼
          </span>
        </div>
      )}

      {/* Header */}
      <div className="min-w-0">
        <h2 className="truncate text-[17px] font-bold text-[#0F172A]">
          系統維運與帳號設定
        </h2>
        <p className="text-xs text-[#94A3B8]">
          {isAdmin
            ? '管理帳號安全、團隊權限、Glide App 額度與雲端同步'
            : '管理個人密碼安全、客戶系統入口與滿月見證追蹤'}
        </p>
      </div>

      {/* 1. Account Security Card (All Roles: Admin & Agent) */}
      <AccountSecurityCard
        currentUser={currentUser}
        onChangeOwnPassword={onChangeOwnPassword}
        onLockLogout={onLockLogout}
        onShowToast={onShowToast}
      />

      {/* 2. Admin Only: Team Accounts Management */}
      {isAdmin && (
        <TeamAccountsCard
          accounts={data.accounts}
          onRenameAgent={onRenameAgent}
          onResetAgentPassword={onResetAgentPassword}
          onToggleAgentActive={onToggleAgentActive}
          onShowToast={onShowToast}
        />
      )}

      {/* 3. Glide Published App Quota Management Card */}
      <article className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Layers
                className="h-4 w-4 shrink-0 text-[#1C2541]"
                strokeWidth={2}
              />
              <h3 className="truncate text-[15px] font-bold text-[#0F172A]">
                Glide 已發布 App 額度管理
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              {isAdmin
                ? '升級方案後可隨時調整總額度上限'
                : '檢視目前總部已發布 App 額度占用狀態'}
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setEditingQuota((v) => !v)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-[#F4F6FA] px-3 text-xs font-semibold text-[#1C2541] transition-all duration-150 hover:bg-slate-200/70 active:scale-[0.98]"
            >
              <Settings2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
              <span>{editingQuota ? '完成' : '修改上限'}</span>
            </button>
          )}
        </div>

        {/* Usage Bar */}
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-[#334155]">
              目前已占用額度
            </span>
            <span
              className={`text-base font-semibold tabular-nums tracking-tight ${
                isQuotaFull ? 'text-amber-700' : 'text-[#1C2541]'
              }`}
            >
              {usedAppSlots} / {isUnlimited ? '無限' : quotaLimit}
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#F4F6FA]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isQuotaFull ? 'bg-[#E5B85B]' : 'bg-[#1C2541]'
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
        </div>

        {/* Inline Quota Editor (Admin Only) */}
        {isAdmin && editingQuota && (
          <div className="mt-3.5 rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 space-y-2.5">
            <p className="text-xs font-semibold text-[#334155]">
              快速切換方案總額度
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: '5 個（預設）', value: 5 },
                { label: '10 個', value: 10 },
                { label: '無上限', value: null },
              ].map((preset) => {
                const active = quotaLimit === preset.value
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      onSetAppQuotaLimit(preset.value)
                      if (preset.value !== null) {
                        setCustomQuotaInput(String(preset.value))
                      }
                      onShowToast(
                        preset.value === null
                          ? '已設定為無上限額度'
                          : `已更新額度上限為 ${preset.value} 個`,
                        'success',
                      )
                    }}
                    className={`min-h-[40px] whitespace-nowrap rounded-xl border px-2 text-xs font-semibold transition-all active:scale-[0.98] ${
                      active
                        ? 'border-[#1C2541] bg-[#1C2541] text-white'
                        : 'border-slate-200 bg-white text-[#334155]'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="number"
                min={1}
                max={999}
                value={customQuotaInput}
                onChange={(e) => setCustomQuotaInput(e.target.value)}
                placeholder="自訂額度"
                className="min-h-[40px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541]"
              />
              <button
                type="button"
                onClick={handleApplyCustomQuota}
                className="min-h-[40px] whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-xs font-semibold text-white active:scale-[0.98]"
              >
                套用自訂
              </button>
            </div>
          </div>
        )}

        {/* Occupied App Slots List */}
        <div className="mt-4 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            目前占用清單（共 {usedAppSlots} 個）
          </p>

          {data.settings.internalApps.map((app) => (
            <div
              key={app.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-[#FAFBFD] px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#0F172A]">
                  {app.name}
                </p>
                <p className="truncate text-[11px] text-[#94A3B8]">
                  {app.description}
                </p>
              </div>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onToggleInternalApp(app.id)}
                  className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-[0.97] ${
                    app.active
                      ? 'bg-[#1C2541]/10 text-[#1C2541]'
                      : 'bg-slate-200/70 text-slate-500'
                  }`}
                >
                  {app.active ? '內部占用中' : '未占用'}
                </button>
              ) : (
                <span
                  className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    app.active
                      ? 'bg-[#1C2541]/10 text-[#1C2541]'
                      : 'bg-slate-200/70 text-slate-500'
                  }`}
                >
                  {app.active ? '內部占用中' : '未占用'}
                </span>
              )}
            </div>
          ))}

          {occupiedClients.map((client) => (
            <div
              key={client.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[#0F172A]">
                  {client.venueName}
                </p>
                <p className="truncate text-[11px] text-[#94A3B8]">
                  正式客戶獨立 App
                </p>
              </div>
              <span className="whitespace-nowrap shrink-0 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                {SYSTEM_STATUS_LABEL[client.systemStatus]}
              </span>
            </div>
          ))}
        </div>
      </article>

      {/* 4. Client Systems List */}
      <div className="space-y-3">
        <h3 className="px-0.5 text-sm font-bold text-[#0F172A]">
          正式客戶系統入口（{data.clients.length}）
        </h3>

        {data.clients.length === 0 ? (
          <EmptyState
            icon={AppWindow}
            title="尚無正式客戶系統"
            description="建立正式客戶後，即可於此統一管理客戶獨立 App 網址、Glide 歸屬與滿月見證追蹤。"
          />
        ) : (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {data.clients.map((client) => (
              <article
                key={client.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]"
              >
                <div>
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="min-w-0 truncate text-[16px] font-bold text-[#0F172A]">
                      {client.venueName}
                    </h4>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${SYSTEM_STATUS_STYLE[client.systemStatus]}`}
                      >
                        {SYSTEM_STATUS_LABEL[client.systemStatus]}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingClient(client)}
                        aria-label={`編輯 ${client.venueName} 系統設定`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F4F6FA] text-slate-500 transition-all hover:bg-slate-200 active:scale-[0.96]"
                      >
                        <Edit3 className="h-4 w-4" strokeWidth={1.8} />
                      </button>
                    </div>
                  </div>

                  {/* Account & Maintenance Meta */}
                  <div className="mt-3 space-y-1.5 text-xs">
                    <div className="flex items-center gap-2 text-[#334155]">
                      <Database
                        className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]"
                        strokeWidth={1.8}
                      />
                      <span className="truncate">
                        {client.glideAccountNote || '尚未填寫 Glide 歸屬備註'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[#94A3B8] tabular-nums">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.8}
                      />
                      <span>最後維護更新：{client.lastMaintainedDate}</span>
                    </div>
                  </div>

                  {/* Testimonial 1-Month Segmented Control */}
                  <div className="mt-3.5">
                    <span className="mb-1.5 block text-[11px] font-semibold text-[#334155]">
                      上線滿 1 個月見證訪談追蹤
                    </span>
                    <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F4F6FA] p-1">
                      {TESTIMONIAL_OPTIONS.map((statusKey) => {
                        const active = client.testimonialStatus === statusKey
                        return (
                          <button
                            key={statusKey}
                            type="button"
                            onClick={() => {
                              onSetTestimonialStatus(client.id, statusKey)
                              onShowToast(
                                `見證狀態已更新為「${TESTIMONIAL_STATUS_LABEL[statusKey]}」`,
                              )
                            }}
                            className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-lg px-1.5 text-[11px] font-semibold transition-all duration-150 active:scale-[0.98] ${
                              active
                                ? 'bg-white text-[#1C2541] shadow-xs ring-1 ring-slate-200/80'
                                : 'text-slate-500 hover:text-slate-700'
                            }`}
                          >
                            {TESTIMONIAL_STATUS_LABEL[statusKey]}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Bottom Action: Full-width Open URL + Copy URL Icon */}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenUrl(client)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
                  >
                    <ExternalLink
                      className="h-4 w-4 shrink-0 text-[#E5B85B]"
                      strokeWidth={2}
                    />
                    <span>開啟客戶系統網址</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyUrl(client.appUrl)}
                    aria-label="複製客戶系統網址"
                    title="複製網址"
                    className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#F4F6FA] text-[#1C2541] transition-all duration-150 hover:bg-slate-200/70 active:scale-[0.96]"
                  >
                    <Copy className="h-4 w-4" strokeWidth={1.9} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* 5. Admin Only: Google Sheets Cloud Sync Settings */}
      {isAdmin && (
        <CloudSyncCard
          cloudSync={cloudSync}
          onTestConnection={onTestGasConnection}
          onUpdateGasConfig={onUpdateGasConfig}
          onPullFromCloud={onPullFromCloud}
          onPushToCloud={onPushToCloud}
          onShowToast={onShowToast}
        />
      )}

      {/* 6. Admin Only: Data Backup & Settings Card */}
      {isAdmin && (
        <article className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-[#0F172A]">
                資料備份與還原
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
                匯出或還原完整 JSON 備份，或清空本機客戶清單。
              </p>
            </div>
            <span className="whitespace-nowrap shrink-0 rounded-full border border-[#E5B85B]/55 bg-[#E5B85B]/15 px-2.5 py-1 text-[10px] font-semibold text-[#78530E]">
              僅主理人可見
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFileChange}
            className="hidden"
          />

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                downloadBackupFile(data)
                onShowToast('已匯出 JSON 備份檔案', 'success')
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
            >
              <Download
                className="h-4 w-4 shrink-0 text-[#E5B85B]"
                strokeWidth={2}
              />
              <span>匯出 JSON 備份</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-[#F4F6FA] px-4 text-sm font-semibold text-[#1C2541] transition-all duration-150 hover:bg-slate-200/70 active:scale-[0.98]"
            >
              <Upload className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>匯入 JSON 還原</span>
            </button>
          </div>

          <div className="mt-2.5">
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    '確定要清空所有潛客、客戶與微調資料嗎？建議先匯出 JSON 備份（內部 App 額度與團隊帳號設定將保留）。',
                  )
                ) {
                  onClearAll()
                  onShowToast('已清空所有客戶資料，帳號與內部系統已保留')
                }
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition-all duration-150 hover:bg-rose-100/70 active:scale-[0.98]"
            >
              <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              <span>清空所有資料</span>
            </button>
          </div>
        </article>
      )}

      <ClientSystemModal
        open={Boolean(editingClient)}
        client={editingClient}
        onClose={() => setEditingClient(null)}
        onSave={(clientId, patch) => {
          onUpdateClient(clientId, patch)
          onShowToast('已更新客戶系統設定', 'success')
        }}
      />
    </section>
  )
}
