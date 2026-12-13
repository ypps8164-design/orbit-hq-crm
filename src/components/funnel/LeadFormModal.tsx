import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import {
  BUSINESS_TYPES,
  FUNNEL_STAGE_META,
  LEAD_SOURCES,
  type BusinessType,
  type Lead,
  type LeadSource,
  type LeadStage,
} from '../../types/crm'
import { getTodayDateString } from '../../utils/billing'
import { FullScreenModal } from '../layout/FullScreenModal'

interface LeadFormModalProps {
  open: boolean
  editingLead: Lead | null
  onClose: () => void
  onSave: (payload: Omit<Lead, 'id' | 'createdAt'>, existingId?: string) => void
  onDelete?: (id: string) => void
}

const EDITABLE_STAGES: LeadStage[] = [
  'trial',
  'audit',
  'quoting',
  'signed',
  'lost',
]

export function LeadFormModal({
  open,
  editingLead,
  onClose,
  onSave,
  onDelete,
}: LeadFormModalProps) {
  const [venueName, setVenueName] = useState('')
  const [contactName, setContactName] = useState('')
  const [lastContactDate, setLastContactDate] = useState(getTodayDateString())
  const [businessType, setBusinessType] = useState<BusinessType>('跆拳道道館')
  const [source, setSource] = useState<LeadSource>('Threads')
  const [stage, setStage] = useState<LeadStage>('trial')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!open) return
    if (editingLead) {
      setVenueName(editingLead.venueName)
      setContactName(editingLead.contactName)
      setLastContactDate(editingLead.lastContactDate)
      setBusinessType(editingLead.businessType)
      setSource(editingLead.source)
      setStage(editingLead.stage)
      setNotes(editingLead.notes)
    } else {
      setVenueName('')
      setContactName('')
      setLastContactDate(getTodayDateString())
      setBusinessType('跆拳道道館')
      setSource('Threads')
      setStage('trial')
      setNotes('')
    }
  }, [open, editingLead])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!venueName.trim()) return
    onSave(
      {
        venueName: venueName.trim(),
        contactName: contactName.trim() || '未填寫',
        lastContactDate: lastContactDate || getTodayDateString(),
        businessType,
        source,
        stage,
        notes: notes.trim(),
        convertedClientId: editingLead?.convertedClientId,
      },
      editingLead?.id,
    )
    onClose()
  }

  return (
    <FullScreenModal
      open={open}
      title={editingLead ? '編輯潛在客戶與備註' : '新增潛在客戶'}
      subtitle="輸入基本資訊與聯繫進度，送出後即時同步漏斗"
      onClose={onClose}
      footer={
        <div className="flex items-center gap-2.5">
          {editingLead && onDelete && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`確定要刪除「${editingLead.venueName}」？`)) {
                  onDelete(editingLead.id)
                  onClose()
                }
              }}
              aria-label="刪除此筆潛客"
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition-all duration-150 hover:bg-rose-100 active:scale-[0.98]"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.9} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-600 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
          >
            取消
          </button>
          <button
            type="submit"
            form="lead-form"
            disabled={!venueName.trim()}
            className="min-h-[44px] flex-[1.4] whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98] disabled:opacity-45"
          >
            {editingLead ? '儲存變更' : '建立潛客'}
          </button>
        </div>
      }
    >
      <form id="lead-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Top text/date inputs positioned high to avoid mobile keyboard overlap */}
        <div>
          <label
            htmlFor="lead-venue"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            場館名稱 *
          </label>
          <input
            id="lead-venue"
            type="text"
            required
            placeholder="例如：震武跆拳道館"
            value={venueName}
            onChange={(e) => setVenueName(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="lead-contact"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              聯絡人
            </label>
            <input
              id="lead-contact"
              type="text"
              placeholder="例如：林館長"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="lead-date"
              className="mb-1.5 block text-xs font-semibold text-[#334155]"
            >
              最後聯繫日期
            </label>
            <input
              id="lead-date"
              type="date"
              value={lastContactDate}
              onChange={(e) => setLastContactDate(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums text-[#0F172A] outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="lead-notes"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            聯繫備註
          </label>
          <textarea
            id="lead-notes"
            rows={3}
            placeholder="紀錄館長需求痛點、約訪時間或報價回饋..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm leading-relaxed text-[#0F172A] outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
          />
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
                  className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155] hover:bg-slate-50'
                  }`}
                >
                  {type}
                </button>
              )
            })}
          </div>
        </div>

        {/* Source */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            來源管道
          </span>
          <div className="flex flex-wrap gap-2">
            {LEAD_SOURCES.map((item) => {
              const active = source === item
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSource(item)}
                  className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155] hover:bg-slate-50'
                  }`}
                >
                  {item}
                </button>
              )
            })}
          </div>
        </div>

        {/* Stage */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            目前階段
          </span>
          <div className="flex flex-wrap gap-2">
            {EDITABLE_STAGES.map((st) => {
              const active = stage === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStage(st)}
                  className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155] hover:bg-slate-50'
                  }`}
                >
                  {FUNNEL_STAGE_META[st].label}
                </button>
              )
            })}
          </div>
        </div>
      </form>
    </FullScreenModal>
  )
}
