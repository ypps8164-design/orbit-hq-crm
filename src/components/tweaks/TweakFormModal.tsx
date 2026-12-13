import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type {
  Client,
  TweakBillingType,
  TweakRecord,
  TweakStatus,
} from '../../types/crm'
import { formatMonthDisplay, getTodayDateString } from '../../utils/billing'
import { FullScreenModal } from '../layout/FullScreenModal'

interface TweakFormModalProps {
  open: boolean
  isAdmin: boolean
  client: Client | null
  selectedMonth: string
  existingCountInMonth: number
  onClose: () => void
  onSave: (record: Omit<TweakRecord, 'id'>) => void
}

export function TweakFormModal({
  open,
  isAdmin,
  client,
  selectedMonth,
  existingCountInMonth,
  onClose,
  onSave,
}: TweakFormModalProps) {
  const [summary, setSummary] = useState('')
  const [date, setDate] = useState(getTodayDateString())
  const [status, setStatus] = useState<TweakStatus>('in_progress')
  const [billingType, setBillingType] = useState<TweakBillingType>('free_quota')
  const [extraQuoteAmount, setExtraQuoteAmount] = useState('')

  useEffect(() => {
    if (!open) return
    setSummary('')
    const today = getTodayDateString()
    setDate(today.startsWith(selectedMonth) ? today : `${selectedMonth}-01`)
    setStatus('in_progress')
    setBillingType(existingCountInMonth >= 2 ? 'extra_quote' : 'free_quota')
    setExtraQuoteAmount('')
  }, [open, selectedMonth, existingCountInMonth])

  if (!client) return null

  const willExceedFree = existingCountInMonth >= 2

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!summary.trim()) return
    const parsedAmount = Number(extraQuoteAmount)
    onSave({
      clientId: client.id,
      month: selectedMonth,
      date,
      summary: summary.trim(),
      status,
      billingType,
      extraQuoteAmount:
        isAdmin && billingType === 'extra_quote' && parsedAmount > 0
          ? parsedAmount
          : undefined,
    })
    onClose()
  }

  return (
    <FullScreenModal
      open={open}
      title="紀錄一次微調需求"
      subtitle={`${client.venueName}・${formatMonthDisplay(selectedMonth)}`}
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
            form="tweak-form"
            disabled={!summary.trim()}
            className="min-h-[44px] flex-[1.4] whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98] disabled:opacity-45"
          >
            儲存微調紀錄
          </button>
        </div>
      }
    >
      <form id="tweak-form" onSubmit={handleSubmit} className="space-y-4">
        {willExceedFree && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} />
            <span>
              本月已累計 <strong className="tabular-nums">{existingCountInMonth}</strong> 次微調，超出每月 2 次免費額度，建議以「額外報價」處理。
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="tweak-summary"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            微調內容摘要 *
          </label>
          <textarea
            id="tweak-summary"
            rows={3}
            required
            placeholder="例如：新增週六早班課程分類標籤、調整報到畫面提示字樣..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm leading-relaxed text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="tweak-date"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            需求日期
          </label>
          <input
            id="tweak-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        {/* Status */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            處理狀態
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { key: 'in_progress', label: '處理中' },
                { key: 'completed', label: '已完成' },
              ] as const
            ).map((item) => {
              const active = status === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setStatus(item.key)}
                  className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155]'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Quota / Extra Quote */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            額度歸類
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                { key: 'free_quota', label: '計入免費額度' },
                { key: 'extra_quote', label: '額外報價' },
              ] as const
            ).map((item) => {
              const active = billingType === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setBillingType(item.key)}
                  className={`min-h-[44px] whitespace-nowrap rounded-xl border px-3 text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155]'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        {isAdmin && billingType === 'extra_quote' && (
          <div>
            <label
              htmlFor="tweak-quote"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              報價金額（選填，NT$）
            </label>
            <input
              id="tweak-quote"
              type="number"
              min={0}
              step={100}
              placeholder="例如：1500"
              value={extraQuoteAmount}
              onChange={(e) => setExtraQuoteAmount(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-semibold tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
            />
          </div>
        )}
      </form>
    </FullScreenModal>
  )
}
