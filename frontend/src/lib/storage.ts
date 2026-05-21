import type { AuthSession } from '../types'

const AUTH_KEY = 'tracqqer.auth'

export function readStoredAuth() {
  try {
    const stored = localStorage.getItem(AUTH_KEY)
    return stored ? (JSON.parse(stored) as AuthSession) : null
  } catch {
    localStorage.removeItem(AUTH_KEY)
    return null
  }
}

export function writeStoredAuth(session: AuthSession) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(session))
}

export function clearStoredAuth() {
  localStorage.removeItem(AUTH_KEY)
}
