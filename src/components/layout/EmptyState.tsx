import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/70 bg-white px-6 py-10 text-center shadow-[0_2px_12px_rgba(28,37,65,0.06)]">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4F6FA] text-slate-400">
        <Icon className="h-6 w-6" strokeWidth={1.6} />
      </div>
      <h3 className="mt-3.5 text-[15px] font-bold text-[#0F172A]">{title}</h3>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#94A3B8]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[44px] items-center justify-center whitespace-nowrap shrink-0 rounded-xl bg-[#1C2541] px-5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#26355D] active:scale-[0.98]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
