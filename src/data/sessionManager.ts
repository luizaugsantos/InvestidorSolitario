import { normalizeKey } from '../engine/normalize'
import { CURRENT_SESSION_VERSION, STORAGE_KEYS } from './storageKeys'

export const INACTIVITY_LIMIT_MS = 30 * 60 * 1000 // 30 minutos
export const KEEP_SIGNED_IN_MS = 7 * 24 * 60 * 60 * 1000 // 7 dias
export const BROWSER_SESSION_CAP_MS = 24 * 60 * 60 * 1000 // 24h cap sem Manter conectado
export const ACTIVITY_THROTTLE_MS = 30 * 1000 // throttle de 30s
export const RESEND_COOLDOWN_SECONDS = 60

let lastTouchMemoryMs = 0

function safeGetLocal(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetLocal(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignora storage bloqueado
  }
}

function safeRemoveLocal(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignora storage bloqueado
  }
}

export function initSessionMetadata(keepSignedIn: boolean): void {
  const now = Date.now()
  const absExpiry = now + (keepSignedIn ? KEEP_SIGNED_IN_MS : BROWSER_SESSION_CAP_MS)

  safeSetLocal(STORAGE_KEYS.sessionVersion, CURRENT_SESSION_VERSION)
  safeSetLocal(STORAGE_KEYS.lastActivity, String(now))
  safeSetLocal(STORAGE_KEYS.keepSignedIn, keepSignedIn ? 'true' : 'false')
  safeSetLocal(STORAGE_KEYS.absoluteExpiry, String(absExpiry))
  lastTouchMemoryMs = now

  try {
    window.sessionStorage.setItem(STORAGE_KEYS.tabSessionMarker, '1')
  } catch {
    // Ignora
  }
}

export interface SessionValidationResult {
  readonly valid: boolean
  readonly reason?: 'missing_version' | 'version_mismatch' | 'browser_closed' | 'inactive' | 'expired'
}

export function validateSessionMetadata(): SessionValidationResult {
  const version = safeGetLocal(STORAGE_KEYS.sessionVersion)
  if (!version) return { valid: false, reason: 'missing_version' }
  if (version !== CURRENT_SESSION_VERSION) return { valid: false, reason: 'version_mismatch' }

  const keepSignedIn = safeGetLocal(STORAGE_KEYS.keepSignedIn) === 'true'
  if (!keepSignedIn) {
    try {
      const tabActive = window.sessionStorage.getItem(STORAGE_KEYS.tabSessionMarker)
      if (!tabActive) return { valid: false, reason: 'browser_closed' }
    } catch {
      // Se sessionStorage indisponível, segue validação por tempo
    }
  }

  const now = Date.now()
  const lastActivity = Number(safeGetLocal(STORAGE_KEYS.lastActivity) ?? '0')
  if (!Number.isFinite(lastActivity) || now - lastActivity > INACTIVITY_LIMIT_MS) {
    return { valid: false, reason: 'inactive' }
  }

  const absExpiry = Number(safeGetLocal(STORAGE_KEYS.absoluteExpiry) ?? '0')
  if (!Number.isFinite(absExpiry) || now > absExpiry) {
    return { valid: false, reason: 'expired' }
  }

  return { valid: true }
}

export function touchSessionActivity(): void {
  const now = Date.now()
  if (now - lastTouchMemoryMs < ACTIVITY_THROTTLE_MS) return
  lastTouchMemoryMs = now
  safeSetLocal(STORAGE_KEYS.lastActivity, String(now))
}

/**
 * Remove chaves de sessão atuais e também chaves legadas (ex.: prefixo antigo `pulsob3.`).
 */
export function clearSessionMetadata(): void {
  safeRemoveLocal(STORAGE_KEYS.sessionVersion)
  safeRemoveLocal(STORAGE_KEYS.lastActivity)
  safeRemoveLocal(STORAGE_KEYS.keepSignedIn)
  safeRemoveLocal(STORAGE_KEYS.absoluteExpiry)
  lastTouchMemoryMs = 0

  try {
    window.sessionStorage.removeItem(STORAGE_KEYS.tabSessionMarker)
  } catch {
    // Ignora
  }

  try {
    const legacyKeys: string[] = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && (k.startsWith('pulsob3.') || k.startsWith('pulso_b3.'))) {
        legacyKeys.push(k)
      }
    }
    for (const k of legacyKeys) {
      window.localStorage.removeItem(k)
    }
  } catch {
    // Ignora
  }
}

/* ---------- Cooldown de reenvio de e-mail (60s por e-mail) ---------- */

function resendStorageKey(email: string): string {
  return `${STORAGE_KEYS.resendPrefix}${normalizeKey(email)}`
}

export function markResendSent(email: string): void {
  safeSetLocal(resendStorageKey(email), String(Date.now() + RESEND_COOLDOWN_SECONDS * 1000))
}

export function getResendCooldownSeconds(email: string): number {
  if (!email.trim()) return 0
  const raw = safeGetLocal(resendStorageKey(email))
  if (!raw) return 0
  const untilMs = Number(raw)
  if (!Number.isFinite(untilMs)) return 0
  const remaining = Math.ceil((untilMs - Date.now()) / 1000)
  return remaining > 0 ? remaining : 0
}

export function savePendingEmail(email: string): void {
  safeSetLocal(STORAGE_KEYS.pendingEmail, email.trim().toLowerCase())
}

export function getPendingEmail(): string {
  return safeGetLocal(STORAGE_KEYS.pendingEmail) ?? ''
}

export function clearPendingEmail(): void {
  safeRemoveLocal(STORAGE_KEYS.pendingEmail)
}
