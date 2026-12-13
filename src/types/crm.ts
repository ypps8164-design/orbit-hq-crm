export type NavTab = 'funnel' | 'onboarding' | 'billing' | 'tweaks' | 'system'

export type UserRole = 'admin' | 'agent'

export interface Account {
  id: string
  name: string
  role: UserRole
  passwordHash: string
  isDefaultPassword: boolean
  active: boolean
  sessionVersion: number
  updatedAt: string
}

export type BusinessType = '跆拳道道館' | '兒童運動場館' | '一對一工作室'

export type LeadSource =
  | 'Threads'
  | 'IG'
  | 'FB'
  | 'LINE'
  | '轉介'
  | '星軌體驗版表單'

export type LeadStage = 'trial' | 'audit' | 'quoting' | 'signed' | 'lost'

export type PlanType = 'founder' | 'standard'

export type PaymentStatus = 'unpaid' | 'paid'

export type SystemStatus = 'active' | 'onboarding' | 'paused'

export type TestimonialStatus = 'not_due' | 'pending' | 'completed'

export type TweakStatus = 'in_progress' | 'completed'

export type TweakBillingType = 'free_quota' | 'extra_quote'

export type OnboardingStepKey =
  | 'db_cloned'
  | 'branding_applied'
  | 'bank_account_set'
  | 'gps_configured'
  | 'policies_replaced'
  | 'roster_imported'
  | 'url_delivered'

export interface OnboardingStepState {
  done: boolean
  value: string
}

export interface OnboardingState {
  steps: Record<OnboardingStepKey, OnboardingStepState>
  launchedAt?: string
}

export interface Lead {
  id: string
  venueName: string
  businessType: BusinessType
  source: LeadSource
  stage: LeadStage
  contactName: string
  lastContactDate: string
  notes: string
  convertedClientId?: string
  updatedBy?: string
  createdAt: string
}

export interface Client {
  id: string
  leadId?: string
  venueName: string
  businessType: BusinessType
  contactName: string
  plan: PlanType
  contractStartDate: string
  contractMonths: number
  currentMonthNumber: number
  setupFeePaid: boolean
  monthlyPayments: Record<string, PaymentStatus>
  onboarding: OnboardingState
  systemStatus: SystemStatus
  glideAccountNote: string
  appUrl: string
  lastMaintainedDate: string
  testimonialStatus: TestimonialStatus
  countsTowardQuota: boolean
  updatedBy?: string
  createdAt: string
}

export interface TweakRecord {
  id: string
  clientId: string
  month: string // YYYY-MM
  date: string // YYYY-MM-DD
  summary: string
  status: TweakStatus
  billingType: TweakBillingType
  extraQuoteAmount?: number
  updatedBy?: string
}

export interface InternalAppSlot {
  id: string
  name: string
  description: string
  active: boolean
}

export interface SystemSettings {
  appQuotaLimit: number | null // null = 無限
  internalApps: InternalAppSlot[]
}

export interface CrmData {
  version: number
  updatedAt: string
  leads: Lead[]
  clients: Client[]
  tweaks: TweakRecord[]
  settings: SystemSettings
  accounts: Account[]
}

export interface OnboardingStepDefinition {
  key: OnboardingStepKey
  order: number
  label: string
  placeholder: string
}

export const ONBOARDING_STEPS: OnboardingStepDefinition[] = [
  {
    key: 'db_cloned',
    order: 1,
    label: '獨立資料庫母版複製完成',
    placeholder: '紀錄資料庫代號或工作表備註',
  },
  {
    key: 'branding_applied',
    order: 2,
    label: '更換客戶專屬 Logo 與品牌配色',
    placeholder: '例如：主色 #1C2541、已替換 SVG Logo',
  },
  {
    key: 'bank_account_set',
    order: 3,
    label: '填入客戶匯款帳號資訊',
    placeholder: '例如：中國信託 (822) 帳號末五碼與戶名',
  },
  {
    key: 'gps_configured',
    order: 4,
    label: '設定真實場地 GPS 座標',
    placeholder: '例如：25.033964, 121.564468',
  },
  {
    key: 'policies_replaced',
    order: 5,
    label: '替換工作室須知與退費規章（清除恆星預設字樣）',
    placeholder: '備註確認日期或條款版本',
  },
  {
    key: 'roster_imported',
    order: 6,
    label: '匯入首批教練與學員測試名單',
    placeholder: '例如：教練 3 位、學員 15 位',
  },
  {
    key: 'url_delivered',
    order: 7,
    label: '綁定獨立 App 網址並交付館長測試',
    placeholder: '貼上獨立 App 網址（同步至系統頁）',
  },
]

export const BUSINESS_TYPES: BusinessType[] = [
  '跆拳道道館',
  '兒童運動場館',
  '一對一工作室',
]

export const LEAD_SOURCES: LeadSource[] = [
  'Threads',
  'IG',
  'FB',
  'LINE',
  '轉介',
  '星軌體驗版表單',
]

export const FUNNEL_STAGE_META: Record<
  LeadStage,
  { label: string; next?: LeadStage; nextLabel?: string }
> = {
  trial: { label: '領體驗版', next: 'audit', nextLabel: '推進至預約健檢' },
  audit: { label: '預約健檢', next: 'quoting', nextLabel: '推進至報價中' },
  quoting: { label: '報價中', next: 'signed', nextLabel: '推進至已簽約' },
  signed: { label: '已簽約' },
  lost: { label: '已流失' },
}

export const SYSTEM_STATUS_LABEL: Record<SystemStatus, string> = {
  active: '營運中',
  onboarding: '導入中',
  paused: '已暫停',
}

export const TESTIMONIAL_STATUS_LABEL: Record<TestimonialStatus, string> = {
  not_due: '未滿月',
  pending: '待邀約',
  completed: '已完成見證',
}

export function createEmptyOnboardingSteps(
  prefill?: Partial<Record<OnboardingStepKey, Partial<OnboardingStepState>>>,
): Record<OnboardingStepKey, OnboardingStepState> {
  const result = {} as Record<OnboardingStepKey, OnboardingStepState>
  for (const step of ONBOARDING_STEPS) {
    result[step.key] = {
      done: prefill?.[step.key]?.done ?? false,
      value: prefill?.[step.key]?.value ?? '',
    }
  }
  return result
}
