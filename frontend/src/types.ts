export type AuthMode = 'login' | 'register'
export type RequestState = 'idle' | 'loading'

export type AuthSession = {
  userId: string
  email: string
  firstName: string
  lastName: string
  token: string
  refreshToken: string
}

export type UserProfile = Omit<AuthSession, 'token' | 'refreshToken'> & {
  timezone?: string
  role?: string
}

export type Team = {
  teamId: string
  name: string
  description?: string
  memberCount: number
  role: string
}

export type TrackingSession = {
  sessionId: string
  userId: string
  startTime: string
  endTime?: string | null
  duration?: number
  status: string
  activityLevel?: number
  offlineMode?: boolean
}

export type Notice = {
  tone: 'success' | 'warning' | 'error'
  message: string
}
