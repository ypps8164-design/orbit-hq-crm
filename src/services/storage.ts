import type { CrmData } from '../types/crm'
import { createDemoData, createEmptyData } from '../data/demoData'
import { getTodayDateString } from '../utils/billing'

const STORAGE_KEY = 'orbit_hq_crm_v1'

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
  clear(): CrmData
  resetDemo(): CrmData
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

class LocalStorageAdapter implements CrmStorageAdapter {
  load(): CrmData {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) {
        const demo = createDemoData()
        this.save(demo)
        return demo
      }
      const parsed: unknown = JSON.parse(raw)
      if (isValidCrmData(parsed)) {
        return parsed
      }
    } catch {
      // Fallback to demo data if local storage is unavailable or corrupted
    }
    const fallback = createDemoData()
    this.save(fallback)
    return fallback
  }

  save(data: CrmData): void {
    try {
      const payload: CrmData = {
        ...data,
        version: 1,
        updatedAt: new Date().toISOString(),
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clear(): CrmData {
    const empty = createEmptyData()
    this.save(empty)
    return empty
  }

  resetDemo(): CrmData {
    const demo = createDemoData()
    this.save(demo)
    return demo
  }

  exportJson(data: CrmData): string {
    return JSON.stringify(
      {
        ...data,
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
      version: 1,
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
