import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  Sparkles,
  Target,
  User,
} from 'lucide-react'
import {
  FUNNEL_STAGE_META,
  type Lead,
  type LeadStage,
  type PlanType,
} from '../../types/crm'
import { getTodayDateString, PLAN_CONFIG } from '../../utils/billing'
import { EmptyState } from '../layout/EmptyState'
import { FullScreenModal } from '../layout/FullScreenModal'
import { LeadFormModal } from './LeadFormModal'

interface FunnelTabProps {
  isAdmin: boolean
  leads: Lead[]
  founderClientsCount: number
  onAddLead: (input: Omit<Lead, 'id' | 'createdAt'>) => void
  onUpdateLead: (id: string, patch: Partial<Lead>) => void
  onDeleteLead: (id: string) => void
  onConvertLeadToClient: (leadId: string, plan: PlanType) => void
  onNavigateToOnboarding: () => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

type FilterOption = 'all' | 'trial' | 'audit' | 'quoting' | 'signed' | 'lost'

const STAGE_BADGE_STYLE: Record<LeadStage, string> = {
  trial: 'bg-sky-50 text-sky-700 border-sky-200/80',
  audit: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
  quoting: 'bg-amber-50 text-amber-800 border-amber-200/80',
  signed: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  lost: 'bg-slate-100 text-slate-500 border-slate-200/80',
}

export function FunnelTab({
  isAdmin,
  leads,
  founderClientsCount,
  onAddLead,
  onUpdateLead,
  onDeleteLead,
  onConvertLeadToClient,
  onNavigateToOnboarding,
  onShowToast,
}: FunnelTabProps) {
  const [activeFilter, setActiveFilter] = useState<FilterOption>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
  const [convertTarget, setConvertTarget] = useState<Lead | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<PlanType>('founder')

  const counts = useMemo(() => {
    return {
      all: leads.length,
      trial: leads.filter((l) => l.stage === 'trial').length,
      audit: leads.filter((l) => l.stage === 'audit').length,
      quoting: leads.filter((l) => l.stage === 'quoting').length,
      signed: leads.filter((l) => l.stage === 'signed').length,
      lost: leads.filter((l) => l.stage === 'lost').length,
    }
  }, [leads])

  const filterPills = useMemo(() => {
    const base: Array<{ id: FilterOption; label: string; count: number }> = [
      { id: 'all', label: '全部', count: counts.all },
      { id: 'trial', label: '領體驗版', count: counts.trial },
      { id: 'audit', label: '預約健檢', count: counts.audit },
      { id: 'quoting', label: '報價中', count: counts.quoting },
      { id: 'signed', label: '已簽約', count: counts.signed },
    ]
    if (counts.lost > 0) {
      base.push({ id: 'lost', label: '已流失', count: counts.lost })
    }
    return base
  }, [counts])

  const filteredLeads = useMemo(() => {
    if (activeFilter === 'all') return leads
    return leads.filter((l) => l.stage === activeFilter)
  }, [leads, activeFilter])

  const handleOpenAdd = () => {
    setEditingLead(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (lead: Lead) => {
    setEditingLead(lead)
    setModalOpen(true)
  }

  const handleAdvanceStage = (lead: Lead) => {
    const nextStage = FUNNEL_STAGE_META[lead.stage].next
    if (!nextStage) return

    if (nextStage === 'signed') {
      setSelectedPlan(founderClientsCount < 3 ? 'founder' : 'standard')
      setConvertTarget(lead)
      return
    }

    onUpdateLead(lead.id, {
      stage: nextStage,
      lastContactDate: getTodayDateString(),
    })
    onShowToast(
      `已將「${lead.venueName}」推進至${FUNNEL_STAGE_META[nextStage].label}`,
      'success',
    )
  }

  const handleConfirmSignedOnly = () => {
    if (!convertTarget) return
    onUpdateLead(convertTarget.id, {
      stage: 'signed',
      lastContactDate: getTodayDateString(),
    })
    onShowToast(`已將「${convertTarget.venueName}」標記為已簽約`, 'success')
    setConvertTarget(null)
  }

  const handleConfirmConvert = () => {
    if (!convertTarget) return
    onConvertLeadToClient(convertTarget.id, selectedPlan)
    onShowToast(
      isAdmin
        ? `已簽約並同步建立至「開通」與「帳務」清單`
        : `已簽約並同步建立至「開通」清單`,
      'success',
    )
    setConvertTarget(null)
  }

  return (
    <section className="space-y-3.5">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[17px] font-bold text-[#0F172A]">
            潛客追蹤漏斗
          </h2>
          <p className="text-xs text-[#94A3B8]">
            點選階段篩選名單，一鍵推進並轉入正式導入
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#1C2541] px-3.5 text-sm font-semibold text-white shadow-[0_4px_12px_rgba(28,37,65,0.18)] transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4 shrink-0 text-[#E5B85B]" strokeWidth={2.2} />
          <span>新增潛客</span>
        </button>
      </div>

      {/* Horizontal Scrollable Stage Filter Pills */}
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 no-scrollbar">
        {filterPills.map((pill) => {
          const isActive = activeFilter === pill.id
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveFilter(pill.id)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                isActive
                  ? 'border-[#1C2541] bg-[#1C2541] text-white shadow-xs'
                  : 'border-slate-200/80 bg-white text-[#334155] hover:bg-slate-50'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`tabular-nums rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${
                  isActive
                    ? 'bg-white/15 text-[#E5B85B]'
                    : 'bg-[#F4F6FA] text-slate-500'
                }`}
              >
                {pill.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Lead Cards (1-Column on Mobile, 2-Column on Desktop) */}
      {filteredLeads.length === 0 ? (
        <EmptyState
          icon={Target}
          title="此階段目前沒有潛在客戶"
          description="點擊右上角新增潛客，或切換其他階段檢視追蹤名單。"
          actionLabel="新增第一筆潛客"
          onAction={handleOpenAdd}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredLeads.map((lead) => {
            const stageMeta = FUNNEL_STAGE_META[lead.stage]
            const canAdvance = Boolean(stageMeta.next)

            return (
              <article
                key={lead.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]"
              >
                <div>
                  {/* Card Header: Venue Name + Stage Badge */}
                  <div className="flex items-start justify-between gap-2.5">
                    <h3 className="min-w-0 truncate text-[16px] font-bold text-[#0F172A]">
                      {lead.venueName}
                    </h3>
                    <span
                      className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STAGE_BADGE_STYLE[lead.stage]}`}
                    >
                      {stageMeta.label}
                    </span>
                  </div>

                  {/* Tags Row */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="whitespace-nowrap shrink-0 rounded-lg bg-[#F4F6FA] px-2.5 py-1 text-[11px] font-medium text-[#334155]">
                      {lead.businessType}
                    </span>
                    <span className="whitespace-nowrap shrink-0 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500">
                      來源：{lead.source}
                    </span>
                  </div>

                  {/* Contact & Date */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155]">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <User
                        className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]"
                        strokeWidth={1.8}
                      />
                      <span>{lead.contactName}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#94A3B8] tabular-nums">
                      <Calendar
                        className="h-3.5 w-3.5 shrink-0"
                        strokeWidth={1.8}
                      />
                      <span>最後聯繫 {lead.lastContactDate}</span>
                    </span>
                  </div>

                  {/* Notes */}
                  {lead.notes && (
                    <p className="mt-3 whitespace-pre-line rounded-xl bg-[#F8FAFC] px-3 py-2.5 text-xs leading-relaxed text-[#334155]">
                      {lead.notes}
                    </p>
                  )}

                  {lead.updatedBy && (
                    <p className="mt-2.5 text-[11px] text-[#94A3B8]">
                      最後更新：{lead.updatedBy}
                    </p>
                  )}
                </div>

                {/* Bottom Action Row */}
                <div className="mt-4 grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(lead)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200/90 bg-white px-3 text-xs sm:text-[13px] font-semibold text-[#334155] transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
                  >
                    <Edit3 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                    <span>編輯／記備註</span>
                  </button>

                  {canAdvance ? (
                    <button
                      type="button"
                      onClick={() => handleAdvanceStage(lead)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-3 text-xs sm:text-[13px] font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
                    >
                      <span>推進下一階段</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-[#E5B85B]"
                        strokeWidth={2.1}
                      />
                    </button>
                  ) : lead.stage === 'signed' ? (
                    lead.convertedClientId ? (
                      <button
                        type="button"
                        onClick={onNavigateToOnboarding}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-emerald-50 px-3 text-xs sm:text-[13px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80 transition-all duration-150 hover:bg-emerald-100/70 active:scale-[0.98]"
                      >
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={2}
                        />
                        <span>檢視開通進度</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlan(
                            founderClientsCount < 3 ? 'founder' : 'standard',
                          )
                          setConvertTarget(lead)
                        }}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-[#E5B85B] px-3 text-xs sm:text-[13px] font-semibold text-[#1C2541] transition-all duration-150 hover:brightness-95 active:scale-[0.98]"
                      >
                        <Sparkles
                          className="h-3.5 w-3.5 shrink-0"
                          strokeWidth={2}
                        />
                        <span>轉入開通清單</span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateLead(lead.id, {
                          stage: 'trial',
                          lastContactDate: getTodayDateString(),
                        })
                        onShowToast(`已重新啟用「${lead.venueName}」至領體驗版`)
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap shrink-0 rounded-xl bg-slate-100 px-3 text-xs sm:text-[13px] font-semibold text-slate-600 transition-all duration-150 hover:bg-slate-200 active:scale-[0.98]"
                    >
                      重新追蹤
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Add / Edit Lead Modal */}
      <LeadFormModal
        open={modalOpen}
        editingLead={editingLead}
        onClose={() => setModalOpen(false)}
        onSave={(payload, existingId) => {
          if (existingId) {
            onUpdateLead(existingId, payload)
            onShowToast(`已更新「${payload.venueName}」資料`, 'success')
          } else {
            onAddLead(payload)
            onShowToast(`已新增潛客「${payload.venueName}」`, 'success')
          }
        }}
        onDelete={(id) => {
          onDeleteLead(id)
          onShowToast('已刪除該筆潛客資料')
        }}
      />

      {/* Signed -> Auto-create Client Confirmation Modal */}
      <FullScreenModal
        open={Boolean(convertTarget)}
        title="推進至已簽約"
        subtitle={
          convertTarget
            ? isAdmin
              ? `是否同步將「${convertTarget.venueName}」建立到開通與帳務清單？`
              : `是否同步將「${convertTarget.venueName}」建立到開通清單？`
            : undefined
        }
        onClose={() => setConvertTarget(null)}
        footer={
          <div className="flex flex-col gap-2 sm:grid sm:grid-cols-2">
            <button
              type="button"
              onClick={handleConfirmSignedOnly}
              className="min-h-[44px] whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#334155] transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
            >
              僅標記已簽約
            </button>
            <button
              type="button"
              onClick={handleConfirmConvert}
              className="min-h-[44px] whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
            >
              {isAdmin ? '確認並建立開通與帳務' : '確認並建立開通清單'}
            </button>
          </div>
        }
      >
        {isAdmin ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/10 p-3.5 text-xs leading-relaxed text-[#78530E]">
              自動建立後，系統會立即於「開通」建立 7 項 SOP 檢核表，並於「帳務」套用所選方案與 6 個月合約起算。
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#334155]">
                選擇簽約方案（創始方案已用 {founderClientsCount} / 3 席）
              </span>
              <div className="grid grid-cols-1 gap-2.5">
                {(['founder', 'standard'] as PlanType[]).map((planKey) => {
                  const cfg = PLAN_CONFIG[planKey]
                  const active = selectedPlan === planKey
                  return (
                    <button
                      key={planKey}
                      type="button"
                      onClick={() => setSelectedPlan(planKey)}
                      className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-all duration-150 active:scale-[0.99] ${
                        active
                          ? 'border-[#1C2541] bg-[#1C2541]/[0.04] ring-1 ring-[#1C2541]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#0F172A] whitespace-nowrap">
                          {cfg.name}
                        </span>
                        <span className="whitespace-nowrap shrink-0 rounded-full bg-[#F4F6FA] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[#1C2541]">
                          建置費 NT$ {cfg.setupFee.toLocaleString('zh-TW')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#334155]">
                        {planKey === 'founder'
                          ? '前 3 個月 NT$ 2,000／月，第 4 個月起恢復 NT$ 3,000／月（最低合約 6 個月）'
                          : '每月 NT$ 3,000／月（最低合約 6 個月）'}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#E5B85B]/40 bg-[#E5B85B]/10 p-3.5 text-xs leading-relaxed text-[#78530E]">
            自動建立後，系統會立即於「開通」清單為該場館建立 7 項單租戶導入 SOP 檢核表，方便您接續執行上線交付作業。
          </div>
        )}
      </FullScreenModal>
    </section>
  )
}
