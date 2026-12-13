import { useState } from 'react'
import {
  Check,
  Edit3,
  KeyRound,
  Power,
  Users,
  X,
} from 'lucide-react'
import type { Account } from '../../types/crm'

interface TeamAccountsCardProps {
  accounts: Account[]
  onRenameAgent: (accountId: string, newName: string) => void
  onResetAgentPassword: (accountId: string) => void
  onToggleAgentActive: (accountId: string) => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

export function TeamAccountsCard({
  accounts,
  onRenameAgent,
  onResetAgentPassword,
  onToggleAgentActive,
  onShowToast,
}: TeamAccountsCardProps) {
  const agents = accounts.filter((a) => a.role === 'agent')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')

  const startRename = (acc: Account) => {
    setEditingId(acc.id)
    setDraftName(acc.name)
  }

  const saveRename = (accountId: string) => {
    if (!draftName.trim()) return
    onRenameAgent(accountId, draftName.trim())
    setEditingId(null)
    onShowToast(`已更新代理人名稱為「${draftName.trim()}」`, 'success')
  }

  return (
    <article className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-[#1C2541]" strokeWidth={2} />
            <h3 className="truncate text-[15px] font-bold text-[#0F172A]">
              團隊帳號管理
            </h3>
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-[#94A3B8]">
            代理人僅能操作漏斗、開通與微調，完全隔離所有帳務與金額數據。
          </p>
        </div>
        <span className="whitespace-nowrap shrink-0 rounded-full border border-[#E5B85B]/55 bg-[#E5B85B]/15 px-2.5 py-1 text-[10px] font-semibold text-[#78530E]">
          僅主理人可見
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {agents.map((agent) => {
          const isEditing = editingId === agent.id
          return (
            <div
              key={agent.id}
              className="rounded-xl border border-slate-200/80 bg-[#FAFBFD] p-3.5"
            >
              {/* Top Row: Name or Inline Rename + Active Badge */}
              <div className="flex items-center justify-between gap-2">
                {isEditing ? (
                  <div className="flex flex-1 items-center gap-1.5 min-w-0">
                    <input
                      type="text"
                      value={draftName}
                      maxLength={12}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveRename(agent.id)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      className="min-h-[38px] flex-1 min-w-0 rounded-lg border border-[#1C2541] bg-white px-2.5 text-sm font-semibold text-[#0F172A] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => saveRename(agent.id)}
                      aria-label="儲存名稱"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1C2541] text-white active:scale-[0.96]"
                    >
                      <Check className="h-4 w-4" strokeWidth={2.2} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="取消編輯"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600 active:scale-[0.96]"
                    >
                      <X className="h-4 w-4" strokeWidth={2} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-sm font-bold text-[#0F172A]">
                        {agent.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => startRename(agent)}
                        aria-label={`修改 ${agent.name} 名稱`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200/80 hover:bg-slate-100 active:scale-[0.96]"
                      >
                        <Edit3 className="h-3.5 w-3.5" strokeWidth={1.9} />
                      </button>
                    </div>
                    <span
                      className={`whitespace-nowrap shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        agent.active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {agent.active ? '啟用中' : '已停用'}
                    </span>
                  </>
                )}
              </div>

              <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                {agent.isDefaultPassword
                  ? '密碼狀態：預設密碼（123456）'
                  : '密碼狀態：代理人已設定專屬密碼'}
              </p>

              {/* Controls: Reset Password + Enable/Disable */}
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `確定要將「${agent.name}」的密碼重設為 123456 嗎？對方舊裝置重新整理後將需重新登入。`,
                      )
                    ) {
                      onResetAgentPassword(agent.id)
                      onShowToast(`已將「${agent.name}」密碼重設為 123456`, 'success')
                    }
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#334155] transition-all duration-150 hover:bg-slate-50 active:scale-[0.98]"
                >
                  <KeyRound className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                  <span>重設為 123456</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const willDisable = agent.active
                    if (
                      willDisable &&
                      !window.confirm(
                        `確定要停用「${agent.name}」？停用後對方舊裝置重整將立即退回鎖定畫面。`,
                      )
                    ) {
                      return
                    }
                    onToggleAgentActive(agent.id)
                    onShowToast(
                      willDisable
                        ? `已停用「${agent.name}」帳號`
                        : `已重新啟用「${agent.name}」帳號`,
                      willDisable ? 'warning' : 'success',
                    )
                  }}
                  className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-2.5 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    agent.active
                      ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100/70'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100/70'
                  }`}
                >
                  <Power className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>{agent.active ? '停用帳號' : '啟用帳號'}</span>
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </article>
  )
}
