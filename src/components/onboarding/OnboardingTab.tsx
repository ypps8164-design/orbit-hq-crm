import { useState } from 'react'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Rocket,
} from 'lucide-react'
import {
  ONBOARDING_STEPS,
  type Client,
  type OnboardingStepKey,
} from '../../types/crm'
import { EmptyState } from '../layout/EmptyState'

interface OnboardingTabProps {
  clients: Client[]
  onUpdateStep: (
    clientId: string,
    stepKey: OnboardingStepKey,
    patch: { done?: boolean; value?: string },
  ) => void
  onMarkLaunched: (clientId: string) => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

export function OnboardingTab({
  clients,
  onUpdateStep,
  onMarkLaunched,
  onShowToast,
}: OnboardingTabProps) {
  // Default expand onboarding (not yet launched) clients for immediate action
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    for (const c of clients) {
      if (!c.onboarding.launchedAt) {
        initial[c.id] = true
      }
    }
    return initial
  })

  const toggleExpand = (clientId: string) => {
    setExpandedIds((prev) => ({ ...prev, [clientId]: !prev[clientId] }))
  }

  const onboardingCount = clients.filter((c) => !c.onboarding.launchedAt).length
  const launchedCount = clients.length - onboardingCount

  return (
    <section className="space-y-3.5">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[17px] font-bold text-[#0F172A]">
            單租戶導入 SOP
          </h2>
          <p className="text-xs text-[#94A3B8]">
            逐項檢核交付設定值，滿 7 項即可一鍵正式上線
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="whitespace-nowrap shrink-0 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[#334155]">
            導入 {onboardingCount}・上線 {launchedCount}
          </span>
        </div>
      </div>

      {clients.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="尚無導入中的正式客戶"
          description="在「漏斗」將潛客推進至已簽約並同步建立客戶，或於「帳務」新增正式客戶後，即可在此追蹤 7 項交付 SOP。"
        />
      ) : (
        <div className="space-y-3.5">
          {clients.map((client) => {
            const completedCount = ONBOARDING_STEPS.filter(
              (step) => client.onboarding.steps[step.key]?.done,
            ).length
            const totalSteps = ONBOARDING_STEPS.length
            const percent = Math.round((completedCount / totalSteps) * 100)
            const allDone = completedCount === totalSteps
            const isLaunched = Boolean(client.onboarding.launchedAt)
            const isExpanded = Boolean(expandedIds[client.id])

            return (
              <article
                key={client.id}
                className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_12px_rgba(28,37,65,0.06)]"
              >
                {/* Clickable Card Header */}
                <button
                  type="button"
                  onClick={() => toggleExpand(client.id)}
                  className="w-full p-4 sm:p-5 text-left transition-colors hover:bg-slate-50/70 active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <h3 className="truncate text-[16px] font-bold text-[#0F172A]">
                        {client.venueName}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#94A3B8]">
                        {client.businessType}・聯絡人 {client.contactName}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                          isLaunched
                            ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700'
                            : 'border-amber-200/80 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {isLaunched ? '已正式上線' : '導入作業中'}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F4F6FA] text-slate-500">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" strokeWidth={2} />
                        ) : (
                          <ChevronDown className="h-4 w-4" strokeWidth={2} />
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Progress Row */}
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#334155]">
                        標準交付進度
                      </span>
                      <span className="font-semibold tabular-nums tracking-tight text-[#1C2541]">
                        {completedCount} / {totalSteps} 完成
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F4F6FA]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isLaunched
                            ? 'bg-emerald-500'
                            : allDone
                              ? 'bg-[#E5B85B]'
                              : 'bg-[#1C2541]'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    {isLaunched && (
                      <p className="mt-2 text-xs text-emerald-700 tabular-nums">
                        正式上線日期：{client.onboarding.launchedAt}
                      </p>
                    )}
                    {client.updatedBy && (
                      <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                        最後更新：{client.updatedBy}
                      </p>
                    )}
                  </div>
                </button>

                {/* Expanded 7-Item SOP Checklist */}
                {isExpanded && (
                  <div className="border-t border-slate-200/70 bg-[#FAFBFD] px-4 py-4 sm:px-5">
                    <div className="space-y-2.5">
                      {ONBOARDING_STEPS.map((step) => {
                        const state = client.onboarding.steps[step.key] ?? {
                          done: false,
                          value: '',
                        }
                        return (
                          <div
                            key={step.key}
                            className={`rounded-xl border p-3 transition-colors ${
                              state.done
                                ? 'border-emerald-200/80 bg-white'
                                : 'border-slate-200/80 bg-white'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStep(client.id, step.key, {
                                  done: !state.done,
                                })
                              }
                              className="flex w-full min-h-[36px] items-start gap-3 text-left active:scale-[0.99]"
                            >
                              <span
                                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                                  state.done
                                    ? 'border-[#1C2541] bg-[#1C2541] text-[#E5B85B]'
                                    : 'border-slate-300 bg-white text-transparent'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={2.6} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <span
                                  className={`block text-[13px] leading-snug font-medium ${
                                    state.done
                                      ? 'text-slate-400 line-through'
                                      : 'text-[#0F172A]'
                                  }`}
                                >
                                  <span className="mr-1.5 font-semibold tabular-nums text-[#94A3B8] no-underline">
                                    {step.order}.
                                  </span>
                                  {step.label}
                                </span>
                              </div>
                            </button>

                            <div className="mt-2 pl-8">
                              <input
                                type="text"
                                value={state.value}
                                onChange={(e) =>
                                  onUpdateStep(client.id, step.key, {
                                    value: e.target.value,
                                  })
                                }
                                placeholder={step.placeholder}
                                className="min-h-[38px] w-full rounded-lg border border-slate-200/80 bg-[#F8FAFC] px-3 text-xs text-[#334155] placeholder:text-slate-400 outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {/* Launch CTA */}
                    <div className="mt-4">
                      {isLaunched ? (
                        <div className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50 px-4 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
                          <span className="tabular-nums">
                            已完成正式上線（{client.onboarding.launchedAt}）
                          </span>
                        </div>
                      ) : allDone ? (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkLaunched(client.id)
                            onShowToast(
                              `「${client.venueName}」已標記正式上線`,
                              'success',
                            )
                          }}
                          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(28,37,65,0.2)] transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
                        >
                          <Rocket
                            className="h-4 w-4 shrink-0 text-[#E5B85B]"
                            strokeWidth={2}
                          />
                          <span>一鍵標記正式上線</span>
                        </button>
                      ) : (
                        <div className="flex min-h-[44px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 text-xs font-medium text-[#94A3B8]">
                          尚餘 {totalSteps - completedCount} 項 SOP 檢核，全部勾選後即可正式上線
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
