import { useState } from 'react'
import type { FormEvent } from 'react'
import { clearStoredAuth, readStoredAuth, writeStoredAuth } from '../lib/storage'
import * as authService from '../services/auth'
import type {
  AuthMode,
  AuthSession,
  Notice,
  RequestState,
  UserProfile,
} from '../types'

type UseAuthOptions = {
  onNotice: (notice: Notice | null) => void
}

export function useAuth({ onNotice }: UseAuthOptions) {
  const [auth, setAuth] = useState<AuthSession | null>(() => readStoredAuth())
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  const [authRequestState, setAuthRequestState] =
    useState<RequestState>('idle')

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAuthRequestState('loading')
    onNotice(null)

    const data = new FormData(event.currentTarget)
    const email = String(data.get('email') ?? '')
    const password = String(data.get('password') ?? '')
    const firstName = String(data.get('firstName') ?? '')
    const lastName = String(data.get('lastName') ?? '')
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const mode = (String(data.get('authMode') ?? authMode) ||
      'login') as AuthMode

    try {
      const session =
        mode === 'register'
          ? await authService.register({
              email,
              password,
              firstName,
              lastName,
              timezone,
            })
          : await authService.login({ email, password })

      writeStoredAuth(session)
      setAuth(session)
      setProfile(session)
      onNotice({ tone: 'success', message: 'Signed in successfully.' })
    } catch (error) {
      onNotice({
        tone: 'error',
        message:
          error instanceof Error ? error.message : 'Authentication failed.',
      })
    } finally {
      setAuthRequestState('idle')
    }
  }

  async function handleLogout() {
    if (auth?.refreshToken) {
      await authService.logout(auth.refreshToken, auth.token).catch(() => undefined)
    }

    clearStoredAuth()
    setAuth(null)
    setProfile(null)
    onNotice(null)
  }

  return {
    auth,
    profile,
    authMode,
    authRequestState,
    setAuth,
    setProfile,
    setAuthMode,
    handleAuth,
    handleLogout,
  }
}
