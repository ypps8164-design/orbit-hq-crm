import { useEffect, useState } from 'react'
import {
  SYSTEM_STATUS_LABEL,
  type Client,
  type SystemStatus,
} from '../../types/crm'
import { getTodayDateString } from '../../utils/billing'
import { FullScreenModal } from '../layout/FullScreenModal'

interface ClientSystemModalProps {
  open: boolean
  client: Client | null
  onClose: () => void
  onSave: (clientId: string, patch: Partial<Client>) => void
}

const SYSTEM_STATUSES: SystemStatus[] = ['active', 'onboarding', 'paused']

export function ClientSystemModal({
  open,
  client,
  onClose,
  onSave,
}: ClientSystemModalProps) {
  const [appUrl, setAppUrl] = useState('')
  const [glideAccountNote, setGlideAccountNote] = useState('')
  const [lastMaintainedDate, setLastMaintainedDate] = useState(
    getTodayDateString(),
  )
  const [systemStatus, setSystemStatus] = useState<SystemStatus>('active')
  const [countsTowardQuota, setCountsTowardQuota] = useState(true)

  useEffect(() => {
    if (!open || !client) return
    setAppUrl(client.appUrl)
    setGlideAccountNote(client.glideAccountNote)
    setLastMaintainedDate(client.lastMaintainedDate)
    setSystemStatus(client.systemStatus)
    setCountsTowardQuota(client.countsTowardQuota)
  }, [open, client])

  if (!client) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave(client.id, {
      appUrl: appUrl.trim(),
      glideAccountNote: glideAccountNote.trim(),
      lastMaintainedDate: lastMaintainedDate || getTodayDateString(),
      systemStatus,
      countsTowardQuota,
    })
    onClose()
  }

  return (
    <FullScreenModal
      open={open}
      title="編輯客戶系統資訊"
      subtitle={client.venueName}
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
            form="client-system-form"
            className="min-h-[44px] flex-[1.4] whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
          >
            儲存系統設定
          </button>
        </div>
      }
    >
      <form id="client-system-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="sys-url"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            客戶獨立 App 網址
          </label>
          <input
            id="sys-url"
            type="url"
            placeholder="https://client-venue.glide.page"
            value={appUrl}
            onChange={(e) => setAppUrl(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="sys-glide-note"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            Glide 帳號／專案歸屬備註
          </label>
          <input
            id="sys-glide-note"
            type="text"
            placeholder="例如：總部主帳號 #1｜極光獨立專案"
            value={glideAccountNote}
            onChange={(e) => setGlideAccountNote(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="sys-maintained"
            className="mb-1.5 block text-xs font-semibold text-[#334155]"
          >
            最後維護更新日期
          </label>
          <input
            id="sys-maintained"
            type="date"
            value={lastMaintainedDate}
            onChange={(e) => setLastMaintainedDate(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm tabular-nums text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
          />
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold text-[#334155]">
            系統運作狀態
          </span>
          <div className="grid grid-cols-3 gap-2">
            {SYSTEM_STATUSES.map((st) => {
              const active = systemStatus === st
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSystemStatus(st)}
                  className={`min-h-[44px] whitespace-nowrap rounded-xl border px-2 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    active
                      ? 'border-[#1C2541] bg-[#1C2541] text-white'
                      : 'border-slate-200 bg-white text-[#334155]'
                  }`}
                >
                  {SYSTEM_STATUS_LABEL[st]}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-3">
          <div>
            <p className="text-xs font-semibold text-[#0F172A]">
              計入已發布 App 額度
            </p>
            <p className="text-[11px] text-[#94A3B8]">
              系統狀態為「已暫停」時會自動釋放額度
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCountsTowardQuota((v) => !v)}
            className={`min-h-[36px] whitespace-nowrap shrink-0 rounded-full px-3 text-xs font-semibold transition-all active:scale-[0.98] ${
              countsTowardQuota
                ? 'bg-[#1C2541] text-white'
                : 'bg-slate-200 text-slate-600'
            }`}
          >
            {countsTowardQuota ? '計入額度' : '不計入'}
          </button>
        </div>
      </form>
    </FullScreenModal>
  )
}
