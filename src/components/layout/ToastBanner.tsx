import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import type { ToastMessage } from '../../hooks/useToast'

interface ToastBannerProps {
  toast: ToastMessage | null
}

export function ToastBanner({ toast }: ToastBannerProps) {
  if (!toast) return null

  const Icon =
    toast.tone === 'warning'
      ? AlertTriangle
      : toast.tone === 'success'
        ? CheckCircle2
        : Info

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4">
      <div
        key={toast.id}
        role="status"
        aria-live="polite"
        className="animate-toast flex max-w-full items-center gap-2 rounded-full border border-white/10 bg-[#1C2541] px-4 py-2.5 text-sm font-medium text-white shadow-[0_10px_28px_rgba(28,37,65,0.32)]"
      >
        <Icon
          className="h-4 w-4 shrink-0 text-[#E5B85B]"
          strokeWidth={2}
        />
        <span className="truncate">{toast.text}</span>
      </div>
    </div>
  )
}
