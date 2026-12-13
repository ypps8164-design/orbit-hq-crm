import type { CrmData } from '../types/crm'
import { createDefaultAccounts } from '../services/authLock'

export const CURRENT_DATA_VERSION = 3

export function createInitialData(now: Date = new Date()): CrmData {
  return {
    version: CURRENT_DATA_VERSION,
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
    accounts: createDefaultAccounts(now),
  }
}
