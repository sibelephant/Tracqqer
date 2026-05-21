import { useCallback, useEffect, useMemo, useState } from 'react'
import { getMe } from '../services/auth'
import { getActiveSession } from '../services/sessions'
import { listSessions } from '../services/sessions'
import { listTeams } from '../services/teams'
import type { Notice, RequestState } from '../types'
import { useAuth } from './useAuth'
import { useSessions } from './useSessions'
import { useTeams } from './useTeams'
import { useTracking } from './useTracking'

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export function useWorkspace() {
  const [notice, setNotice] = useState<Notice | null>(null)
  const authState = useAuth({ onNotice: setNotice })
  const token = authState.auth?.token
  const teamsState = useTeams({ token, onNotice: setNotice })
  const sessionsState = useSessions(token)
  const trackingState = useTracking({
    token,
    selectedTeamId: teamsState.selectedTeamId,
    onNotice: setNotice,
    onSessionStarted: sessionsState.prependSession,
    onSessionStopped: sessionsState.updateSession,
    onActivityRecorded: sessionsState.updateSessionActivity,
  })

  const requestState: RequestState = useMemo(
    () =>
      authState.authRequestState === 'loading' ||
      teamsState.teamRequestState === 'loading' ||
      trackingState.trackingRequestState === 'loading'
        ? 'loading'
        : 'idle',
    [
      authState.authRequestState,
      teamsState.teamRequestState,
      trackingState.trackingRequestState,
    ],
  )

  const auth = authState.auth
  const setProfile = authState.setProfile
  const setTeams = teamsState.setTeams
  const setSessions = sessionsState.setSessions
  const setActiveSession = trackingState.setActiveSession

  const loadWorkspace = useCallback(
    async (session = auth) => {
      if (!session) return

      try {
        const [me, teamList, sessionList, currentSession] = await Promise.all([
          getMe(session.token),
          listTeams(session.token),
          listSessions(session.token),
          getActiveSession(session.token).catch(() => null),
        ])

        setProfile(me)
        setTeams(teamList.teams)
        setSessions(sessionList.sessions)
        setActiveSession(currentSession)
      } catch (error) {
        setNotice({
          tone: 'error',
          message: getErrorMessage(error, 'Could not load your workspace.'),
        })
      }
    },
    [auth, setActiveSession, setProfile, setSessions, setTeams],
  )

  useEffect(() => {
    if (!auth) return
    const session = auth
    let cancelled = false

    async function restoreWorkspace() {
      try {
        const [me, teamList, sessionList, currentSession] = await Promise.all([
          getMe(session.token),
          listTeams(session.token),
          listSessions(session.token),
          getActiveSession(session.token).catch(() => null),
        ])

        if (cancelled) return
        setProfile(me)
        setTeams(teamList.teams)
        setSessions(sessionList.sessions)
        setActiveSession(currentSession)
      } catch (error) {
        if (cancelled) return
        setNotice({
          tone: 'error',
          message: getErrorMessage(error, 'Could not load your workspace.'),
        })
      }
    }

    void restoreWorkspace()

    return () => {
      cancelled = true
    }
  }, [auth, setActiveSession, setProfile, setSessions, setTeams])

  async function handleLogout() {
    await authState.handleLogout()
    teamsState.resetTeams()
    sessionsState.resetSessions()
    trackingState.resetTracking()
  }

  return {
    auth: authState.auth,
    profile: authState.profile,
    teams: teamsState.teams,
    selectedTeam: teamsState.selectedTeam,
    selectedTeamId: teamsState.selectedTeamId,
    sessions: sessionsState.sessions,
    activeSession: trackingState.activeSession,
    authMode: authState.authMode,
    requestState,
    notice,
    stats: sessionsState.stats,
    setAuthMode: authState.setAuthMode,
    setSelectedTeamId: teamsState.setSelectedTeamId,
    handleAuth: authState.handleAuth,
    handleCreateTeam: teamsState.handleCreateTeam,
    handleStartTracking: trackingState.handleStartTracking,
    handleRecordActivity: trackingState.handleRecordActivity,
    handleStopTracking: trackingState.handleStopTracking,
    handleLogout,
    loadWorkspace,
  }
}
