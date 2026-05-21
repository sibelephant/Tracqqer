import { apiRequest } from '../lib/api'

export type RecordActivityPayload = {
  sessionId: string
  timestamp: string
  eventType: string
  activityScore: number
}

export function recordActivity(payload: RecordActivityPayload, token?: string) {
  return apiRequest(
    '/activity/record',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}
