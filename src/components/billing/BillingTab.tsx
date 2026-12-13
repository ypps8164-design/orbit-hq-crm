import { useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Plus,
  Wallet,
} from 'lucide-react'
import type { BusinessType, Client, PlanType } from '../../types/crm'
import {
  buildLineBillingMessage,
  copyToClipboard,
  formatCurrency,
  formatMonthDisplay,
  getClientPaymentStatus,
  getContractEndDate,
  getDaysUntilContractEnd,
  getMonthlyFee,
  getSetupFee,
  isFounderMonthThreeAlert,
  isRenewalDueSoon,
  PLAN_CONFIG,
} from '../../utils/billing'
import { EmptyState } from '../layout/EmptyState'
import { ClientBillingModal } from './ClientBillingModal'

interface BillingTabProps {
  clients: Client[]
  currentMonth: string
  founderClientsCount: number
  onToggleMonthlyPayment: (clientId: string, monthKey: string) => void
  onToggleSetupFeePaid: (clientId: string) => void
  onUpdateClient: (clientId: string, patch: Partial<Client>) => void
  onAddClient: (payload: {
    venueName: string
    businessType: BusinessType
    contactName: string
    plan: PlanType
    contractStartDate: string
    currentMonthNumber: number
    setupFeePaid: boolean
  }) => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

export function BillingTab({
  clients,
  currentMonth,
  founderClientsCount,
  onToggleMonthlyPayment,
  onToggleSetupFeePaid,
  onUpdateClient,
  onAddClient,
  onShowToast,
}: BillingTabProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)

  const handleCopyLineMessage = async (client: Client) => {
    const message = buildLineBillingMessage(client, currentMonth)
    const ok = await copyToClipboard(message)
    if (ok) {
      onShowToast('已複製 LINE 對帳訊息至剪貼簿', 'success')
    } else {
      onShowToast('複製失敗，請手動授權剪貼簿權限', 'warning')
    }
  }

  return (
    <section className="space-y-3.5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[17px] font-bold text-[#0F172A]">
            合約與月費帳務
          </h2>
          <p className="text-xs text-[#94A3B8]">
            {formatMonthDisplay(currentMonth)}・創始方案已用{' '}
            <span className="font-semibold tabular-nums text-[#334155]">
              {founderClientsCount} / 3
            </span>{' '}
            席
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingClient(null)
            setModalOpen(true)
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1C2541] px-3.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(28,37,65,0.18)] transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4 shrink-0 text-[#E5B85B]" strokeWidth={2.2} />
          <span>新增客戶</span>
        </button>
      </div>

      {/* Client Billing Cards */}
      {clients.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="目前尚無正式合約客戶"
          description="可從「漏斗」將潛客推進至已簽約，或直接點擊右上角新增正式客戶以管理月費對帳。"
          actionLabel="新增正式客戶"
          onAction={() => {
            setEditingClient(null)
            setModalOpen(true)
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {clients.map((client) => {
            const paymentStatus = getClientPaymentStatus(client, currentMonth)
            const isPaid = paymentStatus === 'paid'
            const monthlyFee = getMonthlyFee(
              client.plan,
              client.currentMonthNumber,
            )
            const setupFee = getSetupFee(client.plan)
            const contractEndDate = getContractEndDate(
              client.contractStartDate,
              client.contractMonths,
            )
            const daysRemaining = getDaysUntilContractEnd(
              client.contractStartDate,
              client.contractMonths,
            )
            const showMonth3Alert = isFounderMonthThreeAlert(client)
            const showRenewalSoon = isRenewalDueSoon(client)

            return (
              <article
                key={client.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]"
              >
                <div>
                  {/* Card Top: Venue Name + Edit */}
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 truncate text-[16px] font-bold text-[#0F172A]">
                      {client.venueName}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClient(client)
                        setModalOpen(true)
                      }}
                      aria-label={`編輯 ${client.venueName} 帳務`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F4F6FA] text-slate-500 transition-all duration-150 hover:bg-slate-200 active:scale-[0.96]"
                    >
                      <Edit3 className="h-4 w-4" strokeWidth={1.8} />
                    </button>
                  </div>

                  {/* Badges Row: Plan + Monthly Status + Renewal */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        client.plan === 'founder'
                          ? 'border-[#E5B85B]/60 bg-[#E5B85B]/15 text-[#78530E]'
                          : 'border-slate-200 bg-[#F4F6FA] text-[#334155]'
                      }`}
                    >
                      {PLAN_CONFIG[client.plan].name}
                    </span>

                    <span
                      className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        isPaid
                          ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200/80 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {isPaid ? '已對帳' : '未繳費'}
                    </span>

                    {showRenewalSoon && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-full border border-amber-300/80 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                        <Clock className="h-3 w-3 shrink-0" strokeWidth={2} />
                        <span className="tabular-nums">
                          {daysRemaining <= 0
                            ? '合約已屆期，請續約'
                            : `續約提醒（剩 ${daysRemaining} 天）`}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Middle Structured Data Grid */}
                  <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#F8FAFC] p-3">
                      <p className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                        合約期數進度
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums tracking-tight text-[#0F172A]">
                        第 {client.currentMonthNumber} / {client.contractMonths} 個月
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#F8FAFC] p-3">
                      <p className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                        本月應收月費
                      </p>
                      <p className="mt-1 text-sm font-semibold tabular-nums tracking-tight text-[#1C2541]">
                        {formatCurrency(monthlyFee)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleSetupFeePaid(client.id)
                        onShowToast(
                          client.setupFeePaid
                            ? `已將「${client.venueName}」建置費改為未收款`
                            : `已標記「${client.venueName}」建置費收款完成`,
                        )
                      }}
                      className="rounded-xl bg-[#F8FAFC] p-3 text-left transition-colors hover:bg-slate-100 active:scale-[0.98]"
                    >
                      <p className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                        建置費（點擊切換）
                      </p>
                      <p
                        className={`mt-1 text-xs font-semibold tabular-nums ${
                          client.setupFeePaid
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {formatCurrency(setupFee)}・
                        {client.setupFeePaid ? '已收' : '未收'}
                      </p>
                    </button>

                    <div className="rounded-xl bg-[#F8FAFC] p-3">
                      <p className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                        合約到期日
                      </p>
                      <p className="mt-1 text-xs font-semibold tabular-nums tracking-tight text-[#334155]">
                        {contractEndDate}
                      </p>
                    </div>
                  </div>

                  {/* Smart Alert Banner: Founder Month 3 */}
                  {showMonth3Alert && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-[#E5B85B]/55 bg-[#E5B85B]/14 p-3 text-xs leading-relaxed text-[#78530E]">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#B47B15]"
                        strokeWidth={2}
                      />
                      <span className="font-medium">
                        下個月（第 4 個月）起月費將恢復為 NT$3,000，對帳時請一併通知
                      </span>
                    </div>
                  )}
                </div>

                {/* Bottom Action Buttons (Full-width stacked on compact mobile to guarantee zero squeezing) */}
                <div className="mt-4 flex flex-col gap-2 sm:grid sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleMonthlyPayment(client.id, currentMonth)
                      onShowToast(
                        isPaid
                          ? `已將「${client.venueName}」改為未繳費`
                          : `「${client.venueName}」已完成本月對帳`,
                        isPaid ? 'default' : 'success',
                      )
                    }}
                    className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-3.5 text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                      isPaid
                        ? 'border border-slate-200 bg-white text-[#334155] hover:bg-slate-50'
                        : 'bg-[#1C2541] text-white hover:bg-[#26355D]'
                    }`}
                  >
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${
                        isPaid ? 'text-emerald-600' : 'text-[#E5B85B]'
                      }`}
                      strokeWidth={2}
                    />
                    <span>{isPaid ? '切換為未繳費' : '標記為已對帳'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyLineMessage(client)}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[#1C2541]/20 bg-[#F4F6FA] px-3.5 text-sm font-semibold text-[#1C2541] transition-all duration-150 hover:bg-[#E9EEF7] active:scale-[0.98]"
                  >
                    <Copy className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                    <span>複製 LINE 對帳訊息</span>
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <ClientBillingModal
        open={modalOpen}
        editingClient={editingClient}
        founderClientsCount={founderClientsCount}
        onClose={() => setModalOpen(false)}
        onSaveExisting={(clientId, patch) => {
          onUpdateClient(clientId, patch)
          onShowToast('已更新合約與帳務設定', 'success')
        }}
        onCreateNew={(payload) => {
          onAddClient(payload)
          onShowToast(`已建立正式客戶「${payload.venueName}」`, 'success')
        }}
      />
    </section>
  )
}
