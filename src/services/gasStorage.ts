import {
  createEmptyOnboardingSteps,
  type Account,
  type Client,
  type CrmData,
} from '../types/crm'
import { CURRENT_DATA_VERSION } from '../data/demoData'
import { normalizeAccounts } from './authLock'

const GAS_CONFIG_KEY = 'orbit_hq_crm_gas_config_v1'

// 已部署並實測通過之星軌總部 Google Apps Script Web App 預設連線設定
export const DEFAULT_GAS_WEB_APP_URL =
  'https://script.google.com/macros/s/AKfycbzYS4Rfntj2Uwlp0bMRtk-PymQhyiRnm3f4UD15VYgE3BHjWJVJZxcmiCFVT7QlxBb6/exec'
export const DEFAULT_GAS_API_TOKEN = 'orbit_hq_9k4m2x7p8w3v'

export interface GasConfig {
  enabled: boolean
  webAppUrl: string
  apiToken: string
}

export interface GasPingResult {
  spreadsheetName: string
  sheets: string[]
  serverTime: string
}

export interface GasLoadResult {
  initialized: boolean
  data: CrmData
  serverTime: string
}

export interface GasAccountsResult {
  accounts: Account[]
  serverTime: string
}

export interface GasSaveResult {
  updatedAt: string
}

function getEnvDefaultConfig(): GasConfig {
  const envUrl = (import.meta.env.VITE_GAS_WEB_APP_URL ?? '').trim()
  const envToken = (import.meta.env.VITE_GAS_API_TOKEN ?? '').trim()
  const webAppUrl = envUrl || DEFAULT_GAS_WEB_APP_URL
  const apiToken = envUrl ? envToken : envToken || DEFAULT_GAS_API_TOKEN
  return {
    enabled: Boolean(webAppUrl),
    webAppUrl,
    apiToken,
  }
}

export function loadGasConfig(): GasConfig {
  try {
    const raw = window.localStorage.getItem(GAS_CONFIG_KEY)
    if (!raw) return getEnvDefaultConfig()
    const parsed = JSON.parse(raw) as Partial<GasConfig>
    const webAppUrl =
      typeof parsed.webAppUrl === 'string' ? parsed.webAppUrl.trim() : ''
    const apiToken =
      typeof parsed.apiToken === 'string' ? parsed.apiToken.trim() : ''
    // 若先前尚未設定過網址（空白快取），自動套用預設雲端連線設定，讓所有裝置一開啟即同步
    if (!webAppUrl) {
      return getEnvDefaultConfig()
    }
    return {
      enabled: Boolean(parsed.enabled && webAppUrl),
      webAppUrl,
      apiToken,
    }
  } catch {
    return getEnvDefaultConfig()
  }
}

export function saveGasConfig(config: GasConfig): GasConfig {
  const normalized: GasConfig = {
    enabled: Boolean(config.enabled && config.webAppUrl.trim()),
    webAppUrl: config.webAppUrl.trim(),
    apiToken: config.apiToken.trim(),
  }
  try {
    window.localStorage.setItem(GAS_CONFIG_KEY, JSON.stringify(normalized))
  } catch {
    // Ignore localStorage write errors
  }
  return normalized
}

export function validateGasUrl(url: string): string | null {
  const trimmed = url.trim()
  if (!trimmed) return '請輸入 Google Apps Script 網頁應用程式網址'
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:') {
      return '網址必須以 https:// 開頭'
    }
  } catch {
    return '網址格式不正確，請貼上完整的 /exec 部署網址'
  }
  return null
}

function normalizeRemoteData(raw: CrmData): CrmData {
  const normalizedClients: Client[] = (raw.clients ?? []).map((client) => ({
    ...client,
    monthlyPayments: client.monthlyPayments ?? {},
    onboarding: {
      launchedAt: client.onboarding?.launchedAt,
      steps: createEmptyOnboardingSteps(client.onboarding?.steps),
    },
  }))

  return {
    version: Math.max(Number(raw.version) || 0, CURRENT_DATA_VERSION),
    updatedAt: raw.updatedAt || new Date().toISOString(),
    leads: Array.isArray(raw.leads) ? raw.leads : [],
    clients: normalizedClients,
    tweaks: Array.isArray(raw.tweaks) ? raw.tweaks : [],
    settings: {
      appQuotaLimit:
        raw.settings?.appQuotaLimit === null
          ? null
          : Number(raw.settings?.appQuotaLimit) || 5,
      internalApps: Array.isArray(raw.settings?.internalApps)
        ? raw.settings.internalApps
        : [],
    },
    accounts: normalizeAccounts(raw.accounts),
  }
}

async function parseGasJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text()
  if (!res.ok) {
    throw new Error(`雲端回應異常（HTTP ${res.status}）`)
  }
  try {
    const json = JSON.parse(text) as { ok?: boolean; error?: string } & T
    if (json.ok === false) {
      throw new Error(json.error || 'Google Apps Script 回傳錯誤')
    }
    return json
  } catch (err) {
    if (err instanceof Error && !err.message.includes('JSON')) {
      throw err
    }
    throw new Error(
      '無法解析雲端回應，請確認 Apps Script 部署權限已設為「所有人 (Anyone)」且網址以 /exec 結尾。',
    )
  }
}

export class GasStorageAdapter {
  async ping(config: GasConfig): Promise<GasPingResult> {
    const urlError = validateGasUrl(config.webAppUrl)
    if (urlError) throw new Error(urlError)

    const target = new URL(config.webAppUrl.trim())
    target.searchParams.set('action', 'ping')
    if (config.apiToken.trim()) {
      target.searchParams.set('token', config.apiToken.trim())
    }

    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
    })
    const parsed = await parseGasJsonResponse<GasPingResult>(res)
    return {
      spreadsheetName: parsed.spreadsheetName || 'Google Sheets',
      sheets: parsed.sheets || [
        'Leads',
        'Clients',
        'Tweaks',
        'Settings',
        'Accounts',
      ],
      serverTime: parsed.serverTime || new Date().toISOString(),
    }
  }

  /**
   * 僅於登入畫面拉取帳號清單（不含任何客戶或財務資料），
   * 讓代理人在他處改密碼或被停用後，其他裝置可立即同步最新驗證狀態。
   */
  async loadAccountsOnly(config: GasConfig): Promise<GasAccountsResult | null> {
    if (!config.enabled || !config.webAppUrl.trim()) return null
    const urlError = validateGasUrl(config.webAppUrl)
    if (urlError) return null

    const target = new URL(config.webAppUrl.trim())
    target.searchParams.set('action', 'accounts')
    if (config.apiToken.trim()) {
      target.searchParams.set('token', config.apiToken.trim())
    }

    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
    })
    const parsed = await parseGasJsonResponse<{
      accounts?: Account[]
      serverTime?: string
    }>(res)
    if (!Array.isArray(parsed.accounts) || parsed.accounts.length === 0) {
      return null
    }
    return {
      accounts: normalizeAccounts(parsed.accounts),
      serverTime: parsed.serverTime || new Date().toISOString(),
    }
  }

  async loadRemote(config: GasConfig): Promise<GasLoadResult> {
    const urlError = validateGasUrl(config.webAppUrl)
    if (urlError) throw new Error(urlError)

    const target = new URL(config.webAppUrl.trim())
    target.searchParams.set('action', 'load')
    if (config.apiToken.trim()) {
      target.searchParams.set('token', config.apiToken.trim())
    }

    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
    })
    const parsed = await parseGasJsonResponse<GasLoadResult>(res)
    return {
      initialized: Boolean(parsed.initialized),
      data: normalizeRemoteData(parsed.data),
      serverTime: parsed.serverTime || new Date().toISOString(),
    }
  }

  async saveRemote(
    config: GasConfig,
    data: CrmData,
  ): Promise<GasSaveResult> {
    const urlError = validateGasUrl(config.webAppUrl)
    if (urlError) throw new Error(urlError)

    // 使用 text/plain;charset=utf-8 作為 CORS Simple Request，避免 Apps Script 不支援 OPTIONS Preflight 的問題
    const res = await fetch(config.webAppUrl.trim(), {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'save',
        token: config.apiToken.trim() || undefined,
        data: {
          ...data,
          version: CURRENT_DATA_VERSION,
          updatedAt: new Date().toISOString(),
        },
      }),
    })

    const parsed = await parseGasJsonResponse<GasSaveResult>(res)
    return {
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    }
  }
}

export const gasStorageService = new GasStorageAdapter()
