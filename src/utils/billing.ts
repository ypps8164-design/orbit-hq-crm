import type { Client, PlanType } from '../types/crm'

export const PLAN_CONFIG: Record<
  PlanType,
  {
    name: string
    shortLabel: string
    setupFee: number
    minContractMonths: number
    promoMonths: number
    promoMonthlyFee: number
    regularMonthlyFee: number
    maxSlots?: number
  }
> = {
  founder: {
    name: '創始方案',
    shortLabel: '創始',
    setupFee: 8000,
    minContractMonths: 6,
    promoMonths: 3,
    promoMonthlyFee: 2000,
    regularMonthlyFee: 3000,
    maxSlots: 3,
  },
  standard: {
    name: '標準方案',
    shortLabel: '標準',
    setupFee: 15000,
    minContractMonths: 6,
    promoMonths: 0,
    promoMonthlyFee: 3000,
    regularMonthlyFee: 3000,
  },
}

export function getCurrentMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

export function getTodayDateString(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return getCurrentMonthKey(d)
}

export function formatMonthDisplay(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  return `${y} 年 ${m} 月`
}

export function formatCurrency(amount: number): string {
  return `NT$ ${amount.toLocaleString('zh-TW')}`
}

export function getMonthlyFee(plan: PlanType, monthNumber: number): number {
  const cfg = PLAN_CONFIG[plan]
  if (plan === 'founder' && monthNumber <= cfg.promoMonths) {
    return cfg.promoMonthlyFee
  }
  return cfg.regularMonthlyFee
}

export function getSetupFee(plan: PlanType): number {
  return PLAN_CONFIG[plan].setupFee
}

export function isFounderMonthThreeAlert(client: Client): boolean {
  return client.plan === 'founder' && client.currentMonthNumber === 3
}

export function getContractEndDate(
  startDateStr: string,
  contractMonths: number,
): string {
  const parsed = new Date(`${startDateStr}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) {
    return startDateStr
  }
  const end = new Date(parsed)
  end.setMonth(end.getMonth() + contractMonths)
  end.setDate(end.getDate() - 1)
  return getTodayDateString(end)
}

export function getDaysUntilContractEnd(
  startDateStr: string,
  contractMonths: number,
  today: Date = new Date(),
): number {
  const endStr = getContractEndDate(startDateStr, contractMonths)
  const end = new Date(`${endStr}T23:59:59`)
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  )
  const diffMs = end.getTime() - todayStart.getTime()
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24))
}

export function isRenewalDueSoon(
  client: Client,
  today: Date = new Date(),
): boolean {
  const days = getDaysUntilContractEnd(
    client.contractStartDate,
    client.contractMonths,
    today,
  )
  return days <= 30
}

export function getClientPaymentStatus(
  client: Client,
  monthKey: string,
): 'paid' | 'unpaid' {
  return client.monthlyPayments[monthKey] ?? 'unpaid'
}

export function buildLineBillingMessage(
  client: Client,
  monthKey: string,
): string {
  const [year, monthNum] = monthKey.split('-').map(Number)
  const fee = getMonthlyFee(client.plan, client.currentMonthNumber)
  const planName = PLAN_CONFIG[client.plan].name
  const greetingName = client.contactName?.trim()
    ? `${client.contactName.trim()} 您好：`
    : `${client.venueName} 您好：`

  const lines = [
    greetingName,
    `向您通知【${client.venueName}】${year} 年 ${monthNum} 月的星軌系統月費對帳資訊：`,
    '',
    `・方案與期數：${planName}（第 ${client.currentMonthNumber} / ${client.contractMonths} 個月）`,
    `・本月應繳月費：${formatCurrency(fee)}`,
  ]

  if (isFounderMonthThreeAlert(client)) {
    lines.push(
      '',
      '※ 貼心提醒：創始方案前 3 個月享優惠價 NT$ 2,000／月，下個月（第 4 個月）起月費將恢復為原價 NT$ 3,000／月，先提前與您說明。',
    )
  }

  lines.push(
    '',
    '匯款完成後再請協助回傳帳號後五碼，收到後會立即為您標記完成對帳，感謝您的支持與配合！',
  )

  return lines.join('\n')
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to textarea fallback
    }
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    textarea.style.top = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}
