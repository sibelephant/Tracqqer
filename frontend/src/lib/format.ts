import type { AuthSession, UserProfile } from '../types'

export function formatDuration(totalSeconds = 0) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  return `${hours}h ${minutes.toString().padStart(2, '0')}m`
}

export function formatTime(value?: string | null) {
  if (!value) return 'In progress'
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    day: 'numeric',
  }).format(new Date(value))
}

export function initials(profile: UserProfile | AuthSession | null) {
  if (!profile) return 'TQ'
  return `${profile.firstName.at(0) ?? ''}${profile.lastName.at(0) ?? ''}`.toUpperCase()
}
