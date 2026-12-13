import { useState } from 'react'
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Orbit,
  ShieldCheck,
} from 'lucide-react'
import { verifyPasscode } from '../../services/authLock'

interface PasscodeLockScreenProps {
  notice?: string | null
  onUnlocked: () => void
}

export function PasscodeLockScreen({
  notice,
  onUnlocked,
}: PasscodeLockScreenProps) {
  const [passcode, setPasscode] = useState('')
  const [showPasscode, setShowPasscode] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!passcode.trim()) {
      setError('請輸入通行密碼')
      return
    }
    if (verifyPasscode(passcode)) {
      setError(null)
      onUnlocked()
    } else {
      setError('密碼不正確，請重新確認後輸入')
      setPasscode('')
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-start bg-gradient-to-br from-[#1C2541] via-[#212E52] to-[#26355D] px-4 pb-10 pt-safe-lock sm:justify-center sm:pt-10">
      <div className="w-full max-w-sm">
        {/* Brand Identity */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5B85B]/15 ring-1 ring-[#E5B85B]/40 shadow-[0_8px_24px_rgba(0,0,0,0.2)]">
            <Orbit className="h-7 w-7 text-[#E5B85B]" strokeWidth={1.85} />
          </div>
          <div className="mt-3.5 flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-wide text-white">
              星軌 ORBIT
            </h1>
            <span className="whitespace-nowrap shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
              HQ CRM
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-300/85">
            總部客戶管理系統・裝置安全鎖
          </p>
        </div>

        {/* Pure White Unlock Card */}
        <div className="rounded-2xl border border-white/15 bg-white p-5 sm:p-6 shadow-[0_20px_50px_rgba(10,16,32,0.38)]">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F4F6FA] text-[#1C2541]">
              <Lock className="h-4 w-4" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-bold text-[#0F172A]">
                輸入通行密碼
              </h2>
              <p className="truncate text-[11px] text-[#94A3B8]">
                驗證通過後本裝置將免重複輸入
              </p>
            </div>
          </div>

          {notice && !error && (
            <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="mt-3.5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="orbit-passcode-input"
                className="mb-1.5 block text-xs font-semibold text-[#334155]"
              >
                總部登入密碼
              </label>
              <div className="relative">
                <input
                  id="orbit-passcode-input"
                  type={showPasscode ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="current-password"
                  autoFocus
                  placeholder="請輸入密碼"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value)
                    if (error) setError(null)
                  }}
                  className="min-h-[48px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-4 pr-12 text-center text-lg font-semibold tracking-[0.3em] tabular-nums text-[#0F172A] placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 outline-none transition-colors focus:border-[#1C2541] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? '隱藏密碼' : '顯示密碼'}
                  className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                >
                  {showPasscode ? (
                    <EyeOff className="h-4 w-4" strokeWidth={1.9} />
                  ) : (
                    <Eye className="h-4 w-4" strokeWidth={1.9} />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#1C2541] px-4 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(28,37,65,0.22)] transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
            >
              <Lock className="h-4 w-4 shrink-0 text-[#E5B85B]" strokeWidth={2} />
              <span>解鎖進入系統</span>
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] leading-relaxed text-[#94A3B8]">
            登入狀態僅記憶於此裝置瀏覽器，日後可隨時於頂部或「系統」頁籤手動登出鎖定。
          </p>
        </div>
      </div>
    </div>
  )
}
