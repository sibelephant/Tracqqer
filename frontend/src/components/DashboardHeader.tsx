import { initials } from '../lib/format'
import type { AuthSession, UserProfile } from '../types'

type DashboardHeaderProps = {
  auth: AuthSession
  profile: UserProfile | null
}

export function DashboardHeader({ auth, profile }: DashboardHeaderProps) {
  return (
    <header className="topbar">
      <div>
        <p className="eyebrow">Dashboard</p>
        <h1>
          {profile
            ? `Welcome back, ${profile.firstName}`
            : `Welcome back, ${auth.firstName}`}
        </h1>
      </div>
      <div className="profile-pill">
        <span>{initials(profile ?? auth)}</span>
        <div>
          <strong>{profile?.email ?? auth.email}</strong>
          <small>{profile?.role ?? 'employee'}</small>
        </div>
      </div>
    </header>
  )
}
