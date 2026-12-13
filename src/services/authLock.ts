import type { Account } from '../types/crm'

const LEGACY_AUTH_KEY = 'orbit_hq_crm_auth_unlocked_v1'
const SESSION_STORAGE_KEY = 'orbit_hq_crm_session_v2'

export const DEFAULT_ADMIN_PASSCODE =
  (import.meta.env.VITE_APP_PASSCODE ?? '').trim() || '251002'
export const DEFAULT_AGENT_PASSCODE = '123456'

export interface AuthSession {
  accountId: string
  passwordHash: string
  sessionVersion: number
  loggedInAt: string
}

/**
 * 同步式雙重雜湊（FNV-1a 64-bit 雙通道混合），
 * 在任何 HTTP/HTTPS 瀏覽器環境皆可同步運作，避免在 LocalStorage / Sheets 留下明文密碼。
 */
export function hashPassword(accountId: string, plainPassword: string): string {
  const input = `orbit-hq-auth-v2::${accountId}::${plainPassword.trim()}`
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i) ^ (round * 31)
      h1 ^= ch
      h1 = Math.imul(h1, 0x01000193)
      h2 ^= (ch + i + round) & 0xff
      h2 = Math.imul(h2, 0x85ebca6b)
      h2 = (h2 ^ (h2 >>> 13)) >>> 0
    }
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0')
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0')
  return `h2_${p1}${p2}`
}

export function createDefaultAccounts(now: Date = new Date()): Account[] {
  const iso = now.toISOString()
  return [
    {
      id: 'acc-admin',
      name: '主理人',
      role: 'admin',
      passwordHash: hashPassword('acc-admin', DEFAULT_ADMIN_PASSCODE),
      isDefaultPassword: false,
      active: true,
      sessionVersion: 1,
      updatedAt: iso,
    },
    {
      id: 'acc-agent-a',
      name: '代理人 A',
      role: 'agent',
      passwordHash: hashPassword('acc-agent-a', DEFAULT_AGENT_PASSCODE),
      isDefaultPassword: true,
      active: true,
      sessionVersion: 1,
      updatedAt: iso,
    },
    {
      id: 'acc-agent-b',
      name: '代理人 B',
      role: 'agent',
      passwordHash: hashPassword('acc-agent-b', DEFAULT_AGENT_PASSCODE),
      isDefaultPassword: true,
      active: true,
      sessionVersion: 1,
      updatedAt: iso,
    },
  ]
}

export function normalizeAccounts(accounts: unknown): Account[] {
  const defaults = createDefaultAccounts()
  if (!Array.isArray(accounts) || accounts.length === 0) {
    return defaults
  }
  const byId = new Map<string, Account>()
  for (const raw of accounts) {
    if (!raw || typeof raw !== 'object') continue
    const item = raw as Partial<Account>
    if (!item.id || !item.name) continue
    byId.set(item.id, {
      id: String(item.id),
      name: String(item.name).trim() || '未命名',
      role: item.role === 'admin' ? 'admin' : 'agent',
      passwordHash:
        typeof item.passwordHash === 'string' && item.passwordHash
          ? item.passwordHash
          : hashPassword(
              String(item.id),
              item.role === 'admin'
                ? DEFAULT_ADMIN_PASSCODE
                : DEFAULT_AGENT_PASSCODE,
            ),
      isDefaultPassword: Boolean(item.isDefaultPassword),
      active: item.active !== false,
      sessionVersion: Number(item.sessionVersion) || 1,
      updatedAt: item.updatedAt || new Date().toISOString(),
    })
  }

  // Ensure the 3 core accounts always exist in canonical order
  const result: Account[] = []
  for (const def of defaults) {
    const existing = byId.get(def.id)
    if (existing) {
      // Admin cannot be deactivated
      result.push({
        ...existing,
        role: def.role,
        active: def.role === 'admin' ? true : existing.active,
      })
      byId.delete(def.id)
    } else {
      result.push(def)
    }
  }
  // Keep any extra custom accounts if present
  for (const extra of byId.values()) {
    result.push(extra)
  }
  return result
}

export function loadSavedSession(): AuthSession | null {
  try {
    window.localStorage.removeItem(LEGACY_AUTH_KEY)
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (
      typeof parsed.accountId === 'string' &&
      typeof parsed.passwordHash === 'string'
    ) {
      return {
        accountId: parsed.accountId,
        passwordHash: parsed.passwordHash,
        sessionVersion: Number(parsed.sessionVersion) || 1,
        loggedInAt: parsed.loggedInAt || new Date().toISOString(),
      }
    }
    return null
  } catch {
    return null
  }
}

export function saveSession(account: Account): AuthSession {
  const session: AuthSession = {
    accountId: account.id,
    passwordHash: account.passwordHash,
    sessionVersion: account.sessionVersion,
    loggedInAt: new Date().toISOString(),
  }
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // Ignore storage quota errors
  }
  return session
}

export function clearSession(): void {
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY)
    window.localStorage.removeItem(LEGACY_AUTH_KEY)
  } catch {
    // Ignore
  }
}

export function resolveActiveAccount(
  session: AuthSession | null,
  accounts: Account[],
): { account: Account | null; reason?: string } {
  if (!session) return { account: null }
  const found = accounts.find((a) => a.id === session.accountId)
  if (!found) {
    return { account: null, reason: '找不到此帳號，請重新登入' }
  }
  if (!found.active) {
    return {
      account: null,
      reason: '此帳號已被主理人停用，無法繼續存取系統',
    }
  }
  if (
    found.passwordHash !== session.passwordHash ||
    found.sessionVersion !== session.sessionVersion
  ) {
    return {
      account: null,
      reason: '此帳號密碼已變更或重設，請使用新密碼重新登入',
    }
  }
  return { account: found }
}

export function verifyAccountLogin(
  account: Account,
  plainPassword: string,
): { ok: boolean; error?: string } {
  if (!account.active) {
    return { ok: false, error: '此帳號目前已停用，請聯繫主理人重新啟用' }
  }
  const inputHash = hashPassword(account.id, plainPassword)
  if (inputHash !== account.passwordHash) {
    return { ok: false, error: '密碼不正確，請重新確認後輸入' }
  }
  return { ok: true }
}
