import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

interface FullScreenModalProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

export function FullScreenModal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: FullScreenModalProps) {
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/45 backdrop-blur-[2px] md:items-center md:p-4"
    >
      {/* Mobile: Full-screen slide-up; Desktop: Centered dialog */}
      <div className="animate-slide-up flex h-full w-full flex-col bg-white md:h-auto md:max-h-[88vh] md:max-w-lg md:rounded-2xl md:shadow-2xl">
        {/* Sticky Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 pb-3.5 pt-safe-modal md:rounded-t-2xl md:pt-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-[16px] font-bold text-[#0F172A]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-[#94A3B8]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition-all duration-150 hover:bg-slate-200 active:scale-[0.96]"
          >
            <X className="h-5 w-5" strokeWidth={1.9} />
          </button>
        </div>

        {/* Top-aligned Scrollable Body (keeps inputs high above mobile keyboard) */}
        <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>

        {/* Sticky Footer */}
        {footer && (
          <div className="shrink-0 border-t border-slate-200/80 bg-white px-4 py-3 pb-safe md:rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}
