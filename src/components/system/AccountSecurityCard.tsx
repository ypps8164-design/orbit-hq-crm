import { useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import type { Account } from '../../types/crm'

interface AccountSecurityCardProps {
  currentUser: Account
  onChangeOwnPassword: (
    currentPlain: string,
    newPlain: string,
  ) => Promise<{ ok: boolean; message: string }>
  onLockLogout: () => void
  onShowToast: (text: string, tone?: 'default' | 'success' | 'warning') => void
}

export function AccountSecurityCard({
  currentUser,
  onChangeOwnPassword,
  onLockLogout,
  onShowToast,
}: AccountSecurityCardProps) {
  const isDefaultAgent =
    currentUser.role === 'agent' && currentUser.isDefaultPassword
  const [expanded, setExpanded] = useState<boolean>(isDefaultAgent)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!currentPassword.trim()) {
      setError('請輸入目前使用中的密碼')
      return
    }
    if (newPassword.trim().length < 4) {
      setError('新密碼長度至少需 4 碼')
      return
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError('兩次輸入的新密碼不一致，請重新確認')
      return
    }

    setSaving(true)
    try {
      const res = await onChangeOwnPassword(currentPassword, newPassword)
      if (!res.ok) {
        setError(res.message)
        return
      }
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setExpanded(false)
      onShowToast(res.message, 'success')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="rounded-2xl border border-slate-200/70 bg-white p-4 sm:p-5 shadow-[0_2px_12px_rgba(28,37,65,0.06)]">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1C2541] text-[#E5B85B]">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-[15px] font-bold text-[#0F172A]">
                帳號安全
              </h3>
              <span
                className={`whitespace-nowrap shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  currentUser.role === 'admin'
                    ? 'border-[#E5B85B]/60 bg-[#E5B85B]/15 text-[#78530E]'
                    : 'border-sky-200 bg-sky-50 text-sky-700'
                }`}
              >
                {currentUser.role === 'admin' ? '主理人' : '營運代理人'}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
              目前登入：{currentUser.name}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLockLogout}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-[#F4F6FA] px-3 text-xs font-semibold text-[#1C2541] transition-all duration-150 hover:bg-slate-200/70 active:scale-[0.98]"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
          <span>登出並鎖定</span>
        </button>
      </div>

      {/* Collapsible Toggle for Change Password */}
      <div className="mt-3.5">
        <button
          type="button"
          onClick={() => {
            setExpanded((v) => !v)
            setError(null)
          }}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 text-sm font-semibold text-[#1C2541] transition-colors hover:bg-slate-100 active:scale-[0.99]"
        >
          <span className="inline-flex items-center gap-2 whitespace-nowrap">
            <KeyRound
              className="h-4 w-4 shrink-0 text-[#B47B15]"
              strokeWidth={2}
            />
            <span>修改我的密碼</span>
          </span>
          {expanded ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={2} />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" strokeWidth={2} />
          )}
        </button>

        {expanded && (
          <form onSubmit={handleSubmit} className="mt-3 space-y-3">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="pwd-current"
                className="mb-1 block text-xs font-semibold text-[#334155]"
              >
                目前密碼
              </label>
              <input
                id="pwd-current"
                type="password"
                autoComplete="current-password"
                placeholder="輸入目前使用的密碼"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="pwd-new"
                className="mb-1 block text-xs font-semibold text-[#334155]"
              >
                新密碼（至少 4 碼）
              </label>
              <input
                id="pwd-new"
                type="password"
                autoComplete="new-password"
                placeholder="輸入個人專屬新密碼"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="pwd-confirm"
                className="mb-1 block text-xs font-semibold text-[#334155]"
              >
                再次確認新密碼
              </label>
              <input
                id="pwd-confirm"
                type="password"
                autoComplete="new-password"
                placeholder="請再次輸入新密碼"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0F172A] outline-none focus:border-[#1C2541] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] w-full items-center justify-center whitespace-nowrap rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? '儲存並同步中...' : '確認修改密碼'}
            </button>
          </form>
        )}
      </div>
    </article>
  )
}
