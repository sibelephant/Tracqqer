import { apiRequest } from '../lib/api'
import type { Team } from '../types'

export type CreateTeamPayload = {
  name: string
  description?: string
}

export function listTeams(token: string) {
  return apiRequest<{ teams: Team[] }>('/teams', {}, token)
}

export function createTeam(payload: CreateTeamPayload, token?: string) {
  return apiRequest<Team>(
    '/teams',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  )
}
