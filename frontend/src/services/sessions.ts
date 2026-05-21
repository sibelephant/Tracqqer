import { apiRequest } from '../lib/api'
import type { TrackingSession } from '../types'

export type StartSessionPayload = {
  teamId: string
  deviceId: string
  timezone: string
  metadata?: {
    projectId?: string
    taskId?: string
  }
}

export function listSessions(token: string, limit = 8) {
  return apiRequest<{ sessions: TrackingSession[] }>(
    `/sessions?limit=${limit}`,
    {},
    token,
  )
}

export function getActiveSession(token: string) {
  return apiRequest<TrackingSession>('/sessions/active', {}, token)
}

export function startSession(payload: StartSessionPayload, token?: string) {
  return apiRequest<TrackingSession>(
    '/sessions/start',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}

export function stopSession(sessionId: string, token?: string) {
  return apiRequest<TrackingSession>(
    `/sessions/${sessionId}/stop`,
    {
      method: 'POST',
      body: JSON.stringify({
        endTime: new Date().toISOString(),
        notes: 'Stopped from the web dashboard.',
      }),
    },
    token,
  )
}
