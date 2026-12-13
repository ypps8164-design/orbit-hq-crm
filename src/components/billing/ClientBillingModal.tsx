import { useEffect, useState } from 'react'
import {
  BUSINESS_TYPES,
  type BusinessType,
  type Client,
  type PlanType,
} from '../../types/crm'
import {
  formatCurrency,
  getMonthlyFee,
  getTodayDateString,
  PLAN_CONFIG,
} from '../../utils/billing'
import { FullScreenModal } from '../layout/FullScreenModal'

interface ClientBillingModalProps {
  open: boolean
  editingClient: Client | null
  founderClientsCount: number
  onClose: () => void
  onSaveExisting: (clientId: string, patch: Partial<Client>) => void
  onCreateNew: (payload: {
    venueName: string
    businessType: BusinessType
    contactName: string
    plan: PlanType
    contractStartDate: string
    currentMonthNumber: number
    setupFeePaid: boolean
  }) => void
}

export function ClientBillingModal({
  open,
  editingClient,
  founderClientsCount,
  onClose,
  onSaveExisting,
  onCreateNew,
}: ClientBillingModalProps) {
  const [venueName, setVenueName] = useState('')
  const [contactName, setContactName] = useState('')
  const [businessType, setBusinessType] = useState<BusinessType>('跆拳道道館')
  const [plan, setPlan] = useState<PlanType>('founder')
  const [contractStartDate, setContractStartDate] = useState(getTodayDateString())
  const [contractMonths, setContractMonths] = useState(6)
  const [currentMonthNumber, setCurrentMonthNumber] = useState(1)
  const [setupFeePaid, setSetupFeePaid] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editingClient) {
      setVenueName(editingClient.venueName)
      setContactName(editingClient.contactName)
      setBusinessType(editingClient.businessType)
      setPlan(editingClient.plan)
      setContractStartDate(editingClient.contractStartDate)
      setContractMonths(editingClient.contractMonths)
      setCurrentMonthNumber(editingClient.currentMonthNumber)
      setSetupFeePaid(editingClient.setupFeePaid)
    } else {
      setVenueName('')
      setContactName('')
      setBusinessType('跆拳道道館')
      setPlan(founderClientsCount < 3 ? 'founder' : 'standard')
      setContractStartDate(getTodayDateString())
      setContractMonths(6)
      setCurrentMonthNumber(1)
      setSetupFeePaid(false)
    }
  }, [open, editingClient, founderClientsCount])

  const previewFee = getMonthlyFee(plan, currentMonthNumber)
  const setupFee = PLAN_CONFIG[plan].setupFee

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!venueName.trim()) return

    if (editingClient) {
      onSaveExisting(editingClient.id, {
        venueName: venueName.trim(),
        contactName: contactName.trim() || '未填寫',
        businessType,
        plan,
        contractStartDate,
        contractMonths: Math.max(6, contractMonths),
        currentMonthNumber: Math.max(1, currentMonthNumber),
        setupFeePaid,
      })
    } else {
      onCreateNew({
        venueName: venueName.trim(),
        contactName: contactName.trim() || '未填寫',
        businessType,
        plan,
        contractStartDate,
        currentMonthNumber: Math.max(1, currentMonthNumber),
        setupFeePaid,
      })
    }
    onClose()
  }

  return (
    <FullScreenModal
      open={open}
      title={editingClient ? '編輯合約與帳務設定' : '新增正式客戶'}
      subtitle="自動套用創始／標準方案建置費與當月應收月費"
      onClose={onClose}
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
          >
            取消
          </button>
          <button
            type="submit"
            form="client-billing-form"
            disabled={!venueName.trim()}
            className="min-h-[44px] flex-[1.4] whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98] disabled:opacity-45"
          >
            {editingClient ? '儲存設定' : '建立正式客戶'}
          </button>
        </div>
      }
    >
      <form id="client-billing-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="bill-venue"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            場館名稱 *
          </label>
          <input
            id="bill-venue"
            type="text"
            required
            placeholder="例如：極光跆拳道教育學院"
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="bill-contact"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              聯絡人
            </label>
            <input
              id="bill-contact"
              type="text"
              placeholder="例如：周總教練"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="bill-month-num"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              目前合約期數（月）
            </label>
            <input
              id="bill-month-num"
              type="number"
              min={1}
              max={36}
              value={currentMonthNumber}
              onChange={(e) =>
                setCurrentMonthNumber(Math.max(1, Number(e.target.value) || 1))
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-semibold tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="bill-start"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              合約起算日
            </label>
            <input
              id="bill-start"
              type="date"
              value={contractStartDate}
              onChange={(e) => setContractStartDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="bill-months"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              合約總月數（最低 6）
            </label>
            <input
              id="bill-months"
              type="number"
              min={6}
              max={36}
              value={contractMonths}
              onChange={(e) =>
                setContractMonths(Math.max(6, Number(e.target.value) || 6))
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-semibold tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
            />
          </div>
        </div>

        {/* Plan Selector */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            合約方案（創始方案限額 3 名，目前 {founderClientsCount} / 3）
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {(['founder', 'standard'] as PlanType[]).map((key) => {
              const active = plan === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPlan(key)}
                  className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155]'
                  }`}
                >
                  {PLAN_CONFIG[key].name}
                </button>
              )
            })}
          </div>
        </div>

        {/* Live Fee Preview */}
        <div className="rounded-xl border border-slate-200/80 bg-[#F4F6FA] p-3.5">
          <div className="flex items-center justify-between text-xs text-[#334155]">
            <span>方案建置費</span>
            <span className="font-semibold tabular-nums text-[#0F172A]">
              {formatCurrency(setupFee)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-[#334155]">
            <span>第 {currentMonthNumber} 個月應收月費</span>
            <span className="font-semibold tabular-nums text-[#1C2541]">
              {formatCurrency(previewFee)}
            </span>
          </div>
        </div>

        {/* Setup Fee Toggle */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3.5 py-3">
          <div>
            <p className="text-xs font-semibold text-[#0F172A]">建置費收款狀態</p>
            <p className="text-[11px] text-[#94A3B8]">
              {formatCurrency(setupFee)} 一次性導入費用
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSetupFeePaid((v) => !v)}
            className={`min-h-[38px] whitespace-nowrap shrink-0 rounded-full px-3.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
              setupFeePaid
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
            }`}
          >
            {setupFeePaid ? '已收款' : '尚未收款'}
          </button>
        </div>

        {/* Business Type */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            業態類別
          </span>
          <div className="flex flex-wrap gap-2">
            {BUSINESS_TYPES.map((type) => {
              const active = businessType === type
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setBusinessType(type)}
                  className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl border px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155]'
                  }`}
                >
                  {type}
                </button>
              )
            })}
          </div>
        </div>
      </form>
    </FullScreenModal>
  )
}
