import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { NoticeBanner } from './NoticeBanner'
import type { AuthMode, Notice, RequestState } from '../types'

type AuthScreenProps = {
  authMode: AuthMode
  notice: Notice | null
  requestState: RequestState
  onAuthModeChange: (mode: AuthMode) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export function AuthScreen({
  authMode,
  notice,
  requestState,
  onAuthModeChange,
  onSubmit,
}: AuthScreenProps) {
  const navigate = useNavigate()

  return (
    <main className="auth-shell">
      <section className="auth-brand">
        <div className="brand-mark">TQ</div>
        <p className="eyebrow">Tracqqer</p>
        <h1>Time, activity, and proof of work in one place.</h1>
        <p className="lede">
          Sign in to manage teams, start tracking sessions, record activity
          samples, and review recent work logs from the dashboard.
        </p>
        <div className="auth-preview">
          <div>
            <span>Today</span>
            <strong>6h 40m</strong>
          </div>
          <div>
            <span>Activity</span>
            <strong>82%</strong>
          </div>
          <div>
            <span>Sync</span>
            <strong>Live</strong>
          </div>
        </div>
      </section>

      <section className="auth-panel" aria-label="Authentication">
        <div className="mode-switch" role="tablist" aria-label="Auth mode">
          <button
            type="button"
            className={authMode === 'login' ? 'active' : ''}
            onClick={() => {
              onAuthModeChange('login')
              navigate('/login')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={authMode === 'register' ? 'active' : ''}
            onClick={() => {
              onAuthModeChange('register')
              navigate('/register')
            }}
          >
            Create account
          </button>
        </div>

        <form onSubmit={onSubmit} className="auth-form">
          <input type="hidden" name="authMode" value={authMode} />
          {authMode === 'register' && (
            <div className="field-row">
              <label>
                First name
                <input name="firstName" autoComplete="given-name" required />
              </label>
              <label>
                Last name
                <input name="lastName" autoComplete="family-name" required />
              </label>
            </div>
          )}
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={
                authMode === 'login' ? 'current-password' : 'new-password'
              }
              minLength={8}
              required
            />
          </label>
          <button className="primary-action" disabled={requestState === 'loading'}>
            {requestState === 'loading'
              ? 'Working...'
              : authMode === 'login'
                ? 'Sign in'
                : 'Create account'}
          </button>
        </form>
        <NoticeBanner notice={notice} />
      </section>
    </main>
  )
}
