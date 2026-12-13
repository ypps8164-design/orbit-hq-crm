import { createEmptyOnboardingSteps, type CrmData } from '../types/crm'
import { getCurrentMonthKey, getTodayDateString } from '../utils/billing'

function addDays(base: Date, days: number): string {
  const d = new Date(base)
  d.setDate(d.getDate() + days)
  return getTodayDateString(d)
}

function addMonths(base: Date, months: number): string {
  const d = new Date(base)
  d.setMonth(d.getMonth() + months)
  return getTodayDateString(d)
}

export function createDemoData(now: Date = new Date()): CrmData {
  const currentMonth = getCurrentMonthKey(now)
  const today = getTodayDateString(now)

  return {
    version: 1,
    updatedAt: now.toISOString(),
    leads: [
      {
        id: 'lead-demo-1',
        venueName: '震武跆拳道館',
        businessType: '跆拳道道館',
        source: 'Threads',
        stage: 'trial',
        contactName: '林館長',
        lastContactDate: addDays(now, -1),
        notes: '透過貼文領取體驗版，對家長端請假補課通知很有興趣，預計週三回訪。',
        createdAt: addDays(now, -4),
      },
      {
        id: 'lead-demo-2',
        venueName: '小飛馬兒童體適能',
        businessType: '兒童運動場館',
        source: 'IG',
        stage: 'audit',
        contactName: '陳主任',
        lastContactDate: addDays(now, -2),
        notes: '已約本週四晚間 20:00 線上健檢，目前點名與收費都靠人工 Excel 核對。',
        createdAt: addDays(now, -8),
      },
      {
        id: 'lead-demo-3',
        venueName: '銳動肌力一對一工作室',
        businessType: '一對一工作室',
        source: '轉介',
        stage: 'quoting',
        contactName: '吳教練',
        lastContactDate: today,
        notes: '已提供創始方案最後 1 席報價單，確認學員堂數扣點流程後準備簽約。',
        createdAt: addDays(now, -12),
      },
    ],
    clients: [
      {
        id: 'client-demo-1',
        venueName: '極光跆拳道教育學院',
        businessType: '跆拳道道館',
        contactName: '周總教練',
        plan: 'founder',
        contractStartDate: addMonths(now, -2),
        contractMonths: 6,
        currentMonthNumber: 3,
        setupFeePaid: true,
        monthlyPayments: {
          [currentMonth]: 'unpaid',
        },
        onboarding: {
          launchedAt: addDays(now, -52),
          steps: createEmptyOnboardingSteps({
            db_cloned: { done: true, value: 'ORBIT-TKD-001 獨立母版' },
            branding_applied: { done: true, value: '深海藍 #1D3557 + 金徽 Logo' },
            bank_account_set: { done: true, value: '玉山銀行 (808) 末五碼 48210' },
            gps_configured: { done: true, value: '25.041820, 121.551320' },
            policies_replaced: { done: true, value: '已替換道館請假與退費須知' },
            roster_imported: { done: true, value: '教練 4 位、首批學員 46 位' },
            url_delivered: { done: true, value: 'https://aurora-tkd.orbit-demo.app' },
          }),
        },
        systemStatus: 'active',
        glideAccountNote: '總部主帳號 #1｜極光獨立專案',
        appUrl: 'https://aurora-tkd.orbit-demo.app',
        lastMaintainedDate: addDays(now, -5),
        testimonialStatus: 'pending',
        countsTowardQuota: true,
        createdAt: addMonths(now, -2),
      },
      {
        id: 'client-demo-2',
        venueName: '森呼吸兒童運動空間',
        businessType: '兒童運動場館',
        contactName: '許執行長',
        plan: 'founder',
        contractStartDate: addDays(now, -10),
        contractMonths: 6,
        currentMonthNumber: 1,
        setupFeePaid: true,
        monthlyPayments: {
          [currentMonth]: 'paid',
        },
        onboarding: {
          steps: createEmptyOnboardingSteps({
            db_cloned: { done: true, value: 'ORBIT-KIDS-002 獨立母版' },
            branding_applied: { done: true, value: '森林綠 #2D6A4F + 圓形 Logo' },
            bank_account_set: { done: true, value: '國泰世華 (013) 末五碼 91034' },
            gps_configured: { done: true, value: '24.162780, 120.646910' },
            policies_replaced: { done: false, value: '待館方確認補課期限字句' },
            roster_imported: { done: false, value: '' },
            url_delivered: { done: false, value: 'https://forest-kids.orbit-demo.app' },
          }),
        },
        systemStatus: 'onboarding',
        glideAccountNote: '總部主帳號 #1｜森呼吸導入中',
        appUrl: 'https://forest-kids.orbit-demo.app',
        lastMaintainedDate: addDays(now, -1),
        testimonialStatus: 'not_due',
        countsTowardQuota: true,
        createdAt: addDays(now, -10),
      },
    ],
    tweaks: [
      {
        id: 'tweak-demo-1',
        clientId: 'client-demo-2',
        month: currentMonth,
        date: addDays(now, -2),
        summary: '課表卡片新增週六上午幼兒體適能分齡標籤與教室顯示',
        status: 'completed',
        billingType: 'free_quota',
      },
    ],
    settings: {
      appQuotaLimit: 5,
      internalApps: [
        {
          id: 'internal-stellar-prod',
          name: '恆星運動正式版',
          description: '總部自有直營場館正式系統',
          active: true,
        },
        {
          id: 'internal-orbit-demo',
          name: '星軌免登入推廣版',
          description: '業務陌生開發與體驗試用入口',
          active: true,
        },
      ],
    },
  }
}

export function createEmptyData(now: Date = new Date()): CrmData {
  return {
    version: 1,
    updatedAt: now.toISOString(),
    leads: [],
    clients: [],
    tweaks: [],
    settings: {
      appQuotaLimit: 5,
      internalApps: [
        {
          id: 'internal-stellar-prod',
          name: '恆星運動正式版',
          description: '總部自有直營場館正式系統',
          active: true,
        },
        {
          id: 'internal-orbit-demo',
          name: '星軌免登入推廣版',
          description: '業務陌生開發與體驗試用入口',
          active: true,
        },
      ],
    },
  }
}
