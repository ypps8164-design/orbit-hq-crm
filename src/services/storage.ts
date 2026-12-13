import type { CrmData } from '../types/crm'
import { CURRENT_DATA_VERSION, createInitialData } from '../data/demoData'
import { normalizeAccounts } from './authLock'
import { getTodayDateString } from '../utils/billing'

const DEMO_STORAGE_KEY = 'orbit_hq_crm_v1'
const PREV_PROD_STORAGE_KEY = 'orbit_hq_crm_v2'
const STORAGE_KEY = 'orbit_hq_crm_v3'

/**
 * 抽離式資料存取介面：
 * 本機快取與離線備援由 LocalStorageAdapter 實作；
 * 雲端持久化由 gasStorageService（Google Apps Script Web App → Google Sheets）提供，
 * 未來亦可擴充 SupabaseAdapter。
 */
export {
  gasStorageService,
  loadGasConfig,
  saveGasConfig,
  validateGasUrl,
  type GasConfig,
  type GasPingResult,
} from './gasStorage'

export interface CrmStorageAdapter {
  load(): CrmData
  save(data: CrmData): void
  clear(preserveAccounts?: CrmData['accounts']): CrmData
  exportJson(data: CrmData): string
  parseImportJson(rawJson: string): CrmData
}

function isValidCrmData(value: unknown): value is CrmData {
  if (!value || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    Array.isArray(obj.leads) &&
    Array.isArray(obj.clients) &&
    Array.isArray(obj.tweaks) &&
    typeof obj.settings === 'object' &&
    obj.settings !== null &&
    Array.isArray((obj.settings as Record<string, unknown>).internalApps)
  )
}

function purgeDemoCache(): void {
  try {
    window.localStorage.removeItem(DEMO_STORAGE_KEY)
  } catch {
    // Ignore storage cleanup errors
  }
}

class LocalStorageAdapter implements CrmStorageAdapter {
  load(): CrmData {
    purgeDemoCache()
    try {
      const rawV3 = window.localStorage.getItem(STORAGE_KEY)
      if (rawV3) {
        const parsed: unknown = JSON.parse(rawV3)
        if (isValidCrmData(parsed)) {
          return {
            ...parsed,
            version: CURRENT_DATA_VERSION,
            accounts: normalizeAccounts(parsed.accounts),
          }
        }
      }

      // Migrate cleanly from v2 production cache if present (preserving user's real data)
      const rawV2 = window.localStorage.getItem(PREV_PROD_STORAGE_KEY)
      if (rawV2) {
        const parsedV2: unknown = JSON.parse(rawV2)
        if (isValidCrmData(parsedV2)) {
          const migrated: CrmData = {
            ...parsedV2,
            version: CURRENT_DATA_VERSION,
            accounts: normalizeAccounts(parsedV2.accounts),
            updatedAt: new Date().toISOString(),
          }
          this.save(migrated)
          window.localStorage.removeItem(PREV_PROD_STORAGE_KEY)
          return migrated
        }
      }
    } catch {
      // Fallback to clean initial state if storage is unavailable or corrupted
    }
    const initial = createInitialData()
    this.save(initial)
    return initial
  }

  save(data: CrmData): void {
    try {
      const payload: CrmData = {
        ...data,
        version: CURRENT_DATA_VERSION,
        accounts: normalizeAccounts(data.accounts),
        updatedAt: new Date().toISOString(),
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clear(preserveAccounts?: CrmData['accounts']): CrmData {
    purgeDemoCache()
    const empty = createInitialData()
    if (preserveAccounts && preserveAccounts.length > 0) {
      empty.accounts = normalizeAccounts(preserveAccounts)
    }
    this.save(empty)
    return empty
  }

  exportJson(data: CrmData): string {
    return JSON.stringify(
      {
        ...data,
        version: CURRENT_DATA_VERSION,
        exportedAt: new Date().toISOString(),
      },
      null,
      2,
    )
  }

  parseImportJson(rawJson: string): CrmData {
    const parsed: unknown = JSON.parse(rawJson)
    if (!isValidCrmData(parsed)) {
      throw new Error('JSON 結構不符，請確認為星軌 CRM 匯出的備份檔案。')
    }
    return {
      ...parsed,
      version: CURRENT_DATA_VERSION,
      accounts: normalizeAccounts(parsed.accounts),
      updatedAt: new Date().toISOString(),
    }
  }
}

export const storageService: CrmStorageAdapter = new LocalStorageAdapter()

export function downloadBackupFile(data: CrmData): void {
  const json = storageService.exportJson(data)
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `orbit-hq-crm-backup-${getTodayDateString()}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
