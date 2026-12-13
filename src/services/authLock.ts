const AUTH_STORAGE_KEY = 'orbit_hq_crm_auth_unlocked_v1'
const DEFAULT_PASSCODE = '251002'

function getExpectedPasscode(): string {
  const fromEnv = (import.meta.env.VITE_APP_PASSCODE ?? '').trim()
  return fromEnv || DEFAULT_PASSCODE
}

function fingerprintPasscode(code: string): string {
  // Lightweight deterministic fingerprint so changing VITE_APP_PASSCODE invalidates old sessions
  let hash = 2166136261
  const salted = `orbit-hq-lock::${code}`
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `v1_${(hash >>> 0).toString(16)}`
}

export function isDeviceUnlocked(): boolean {
  try {
    const saved = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!saved) return false
    return saved === fingerprintPasscode(getExpectedPasscode())
  } catch {
    return false
  }
}

export function verifyPasscode(input: string): boolean {
  const expected = getExpectedPasscode()
  if (input.trim() !== expected) {
    return false
  }
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, fingerprintPasscode(expected))
  } catch {
    // Allow unlock in memory even if storage is restricted
  }
  return true
}

export function lockDevice(): void {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // Ignore storage error
  }
}
