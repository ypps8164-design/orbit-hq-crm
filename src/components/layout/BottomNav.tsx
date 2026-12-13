import {
  AppWindow,
  ClipboardCheck,
  SlidersHorizontal,
  Target,
  Wallet,
} from 'lucide-react'
import type { NavTab, UserRole } from '../../types/crm'

interface BottomNavProps {
  role: UserRole
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
}

const ALL_NAV_ITEMS: Array<{
  id: NavTab
  label: string
  icon: typeof Target
  adminOnly?: boolean
}> = [
  { id: 'funnel', label: '漏斗', icon: Target },
  { id: 'onboarding', label: '開通', icon: ClipboardCheck },
  { id: 'billing', label: '帳務', icon: Wallet, adminOnly: true },
  { id: 'tweaks', label: '微調', icon: SlidersHorizontal },
  { id: 'system', label: '系統', icon: AppWindow },
]

export function BottomNav({ role, activeTab, onSelectTab }: BottomNavProps) {
  const visibleItems =
    role === 'admin'
      ? ALL_NAV_ITEMS
      : ALL_NAV_ITEMS.filter((item) => !item.adminOnly)

  return (
    <nav
      aria-label="主導覽列"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/90 backdrop-blur-md pb-safe"
    >
      <div
        className={`mx-auto grid h-16 max-w-3xl px-1 ${
          visibleItems.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
        }`}
      >
        {visibleItems.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl transition-all duration-150 active:scale-[0.96] ${
                isActive
                  ? 'text-[#1C2541]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 h-[3px] w-8 rounded-full bg-[#E5B85B]" />
              )}
              <Icon
                className="h-5 w-5 shrink-0"
                strokeWidth={isActive ? 2.15 : 1.7}
              />
              <span
                className={`whitespace-nowrap shrink-0 text-[11px] leading-none ${
                  isActive ? 'font-bold text-[#1C2541]' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
