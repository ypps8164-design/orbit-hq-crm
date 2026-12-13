import { useState } from 'react'
import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import type { Client, TweakRecord } from '../../types/crm'
import {
  formatCurrency,
  formatMonthDisplay,
  shiftMonthKey,
} from '../../utils/billing'
import { EmptyState } from '../layout/EmptyState'
import { TweakFormModal } from './TweakFormModal'

interface TweaksTabProps {
  isAdmin: boolean
  clients: Client[]
  tweaks: TweakRecord[]
  currentMonth: string
  onAddTweak: (record: Omit<TweakRecord, 'id'>) => void
  onToggleTweakStatus: (tweakId: string) => void
  onDeleteTweak: (tweakId: string) => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

export function TweaksTab({
  isAdmin,
  clients,
  tweaks,
  currentMonth,
  onAddTweak,
  onToggleTweakStatus,
  onDeleteTweak,
  onShowToast,
}: TweaksTabProps) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({})
  const [targetClient, setTargetClient] = useState<Client | null>(null)

  const toggleExpand = (clientId: string) => {
    setExpandedMap((prev) => ({ ...prev, [clientId]: !(prev[clientId] ?? true) }))
  }

  return (
    <section className="space-y-3.5">
      {/* Header */}
      <div className="min-w-0">
        <h2 className="truncate text-[17px] font-bold text-[#0F172A]">
          每月微調額度控管
        </h2>
        <p className="text-xs text-[#94A3B8]">
          每位正式客戶每月享 2 次免費輕量微調，超額即顯示報價提醒
        </p>
      </div>

      {/* Month Switcher Card */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-white px-3 py-2.5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]">
        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
          aria-label="上個月"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F6FA] text-[#1C2541] transition-all duration-150 hover:bg-slate-200 active:scale-[0.96]"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2} />
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <span className="whitespace-nowrap text-[15px] font-bold tabular-nums text-[#0F172A]">
            {formatMonthDisplay(selectedMonth)}
          </span>
          {selectedMonth !== currentMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonth)}
              className="whitespace-nowrap shrink-0 rounded-full bg-[#1C2541] px-2.5 py-1 text-[11px] font-semibold text-white active:scale-[0.97]"
            >
              回本月
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
          aria-label="下個月"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F4F6FA] text-[#1C2541] transition-all duration-150 hover:bg-slate-200 active:scale-[0.96]"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>

      {/* Client Tweak Cards */}
      {clients.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="尚無正式客戶可追蹤微調"
          description="建立正式客戶後，即可在此按月份追蹤每位場館的 2 次免費微調額度與歷史紀錄。"
        />
      ) : (
        <div className="space-y-3.5">
          {clients.map((client) => {
            const clientTweaks = tweaks.filter(
              (t) => t.clientId === client.id && t.month === selectedMonth,
            )
            const totalCount = clientTweaks.length
            const isOverLimit = totalCount > 2
            const isAtLimit = totalCount === 2
            const isExpanded = expandedMap[client.id] ?? true

            const quotaBadgeClass = isOverLimit
              ? 'border-rose-300 bg-rose-50 text-rose-700'
              : isAtLimit
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : totalCount === 1
                  ? 'border-sky-200 bg-sky-50 text-sky-800'
                  : 'border-slate-200 bg-[#F4F6FA] text-[#334155]'

            const quotaBadgeLabel = isOverLimit
              ? `${totalCount} / 2 超出額度`
              : isAtLimit
                ? '2 / 2 已達上限'
                : `${totalCount} / 2`

            return (
              <article
                key={client.id}
                className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-[16px] font-bold text-[#0F172A]">
                      {client.venueName}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      本月微調共{' '}
                      <span className="font-semibold tabular-nums text-[#334155]">
                        {totalCount}
                      </span>{' '}
                      筆紀錄
                    </p>
                  </div>

                  <span
                    className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums tracking-tight ${quotaBadgeClass}`}
                  >
                    {quotaBadgeLabel}
                  </span>
                </div>

                {/* Over-limit Warning Banner */}
                {isOverLimit && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-700">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={2}
                    />
                    <span className="font-medium">
                      超出額度，需另行報價（本月免費 2 次額度已用畢）
                    </span>
                  </div>
                )}

                {/* Collapsible Records Toggle */}
                {clientTweaks.length > 0 && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(client.id)}
                      className="flex w-full items-center justify-between rounded-xl bg-[#F4F6FA] px-3 py-2 text-xs font-semibold text-[#334155] transition-colors hover:bg-slate-200/70"
                    >
                      <span>本月微調明細（{clientTweaks.length}）</span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" strokeWidth={2} />
                      ) : (
                        <ChevronDown className="h-4 w-4" strokeWidth={2} />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="mt-2.5 space-y-2">
                        {clientTweaks.map((record) => {
                          const isCompleted = record.status === 'completed'
                          return (
                            <div
                              key={record.id}
                              className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium tabular-nums text-[#94A3B8]">
                                  {record.date}
                                </span>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span
                                    className={`whitespace-nowrap shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                      record.billingType === 'extra_quote'
                                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {record.billingType === 'extra_quote'
                                      ? isAdmin && record.extraQuoteAmount
                                        ? `額外報價 ${formatCurrency(record.extraQuoteAmount)}`
                                        : '額外報價'
                                      : '免費額度'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onToggleTweakStatus(record.id)
                                      onShowToast(
                                        isCompleted
                                          ? '已切換微調狀態為處理中'
                                          : '已標記微調完成',
                                      )
                                    }}
                                    className={`whitespace-nowrap shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all active:scale-[0.96] ${
                                      isCompleted
                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                                    }`}
                                  >
                                    {isCompleted ? '已完成' : '處理中'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteTweak(record.id)
                                      onShowToast('已移除該筆微調紀錄')
                                    }}
                                    aria-label="刪除此筆微調"
                                    className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                                  </button>
                                </div>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
                                {record.summary}
                              </p>
                              {record.updatedBy && (
                                <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                                  最後更新：{record.updatedBy}
                                </p>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {clientTweaks.length === 0 && (
                  <p className="mt-3 rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-xs text-[#94A3B8]">
                    {formatMonthDisplay(selectedMonth)} 尚未有微調紀錄，免費額度尚餘 2 次。
                  </p>
                )}

                {/* Bottom Full-width Button */}
                <button
                  type="button"
                  onClick={() => setTargetClient(client)}
                  className="mt-3.5 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
                >
                  <Plus
                    className="h-4 w-4 shrink-0 text-[#E5B85B]"
                    strokeWidth={2.2}
                  />
                  <span>紀錄一次微調</span>
                </button>
              </article>
            )
          })}
        </div>
      )}

      <TweakFormModal
        open={Boolean(targetClient)}
        isAdmin={isAdmin}
        client={targetClient}
        selectedMonth={selectedMonth}
        existingCountInMonth={
          targetClient
            ? tweaks.filter(
                (t) =>
                  t.clientId === targetClient.id && t.month === selectedMonth,
              ).length
            : 0
        }
        onClose={() => setTargetClient(null)}
        onSave={(record) => {
          onAddTweak(record)
          onShowToast('已新增微調紀錄並更新本月額度', 'success')
        }}
      />
    </section>
  )
}
