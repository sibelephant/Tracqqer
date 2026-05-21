import { useCallback, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import * as teamsService from '../services/teams'
import type { Notice, RequestState, Team } from '../types'

type UseTeamsOptions = {
  token?: string
  onNotice: (notice: Notice | null) => void
}

export function useTeams({ token, onNotice }: UseTeamsOptions) {
  const [teams, setTeams] = useState<Team[]>([])
  const [selectedTeamId, setSelectedTeamId] = useState('')
  const [teamRequestState, setTeamRequestState] = useState<RequestState>('idle')

  const selectedTeam = useMemo(
    () => teams.find((team) => team.teamId === selectedTeamId) ?? null,
    [teams, selectedTeamId],
  )

  const applyTeams = useCallback((nextTeams: Team[]) => {
    setTeams(nextTeams)
    setSelectedTeamId((current) => current || nextTeams[0]?.teamId || '')
  }, [])

  async function loadTeams(sessionToken = token) {
    if (!sessionToken) return { teams: [] }
    const teamList = await teamsService.listTeams(sessionToken)
    applyTeams(teamList.teams)
    return teamList
  }

  async function handleCreateTeam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('teamName') ?? '').trim()
    const description = String(data.get('description') ?? '').trim()
    if (!name) return

    setTeamRequestState('loading')
    onNotice(null)

    try {
      const team = await teamsService.createTeam({ name, description }, token)
      setTeams((current) => [team, ...current])
      setSelectedTeamId(team.teamId)
      event.currentTarget.reset()
      onNotice({ tone: 'success', message: 'Team created.' })
    } catch (error) {
      onNotice({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Team creation failed.',
      })
    } finally {
      setTeamRequestState('idle')
    }
  }

  function resetTeams() {
    setTeams([])
    setSelectedTeamId('')
  }

  return {
    teams,
    selectedTeam,
    selectedTeamId,
    teamRequestState,
    setSelectedTeamId,
    setTeams: applyTeams,
    loadTeams,
    handleCreateTeam,
    resetTeams,
  }
}
