import { useMemo, useState } from 'react'
import { formatDuration } from '../lib/format'
import * as sessionsService from '../services/sessions'
import type { TrackingSession } from '../types'

export function useSessions(token?: string) {
  const [sessions, setSessions] = useState<TrackingSession[]>([])

  const stats = useMemo(() => {
    const completed = sessions.filter((session) => session.status === 'completed')
    const trackedSeconds = completed.reduce(
      (sum, session) => sum + (session.duration ?? 0),
      0,
    )
    const averageActivity = sessions.length
      ? Math.round(
          sessions.reduce(
            (sum, session) => sum + (session.activityLevel ?? 0),
            0,
          ) / sessions.length,
        )
      : 0

    return {
      tracked: formatDuration(trackedSeconds),
      averageActivity,
      completedCount: completed.length,
    }
  }, [sessions])

  async function loadSessions(sessionToken = token) {
    if (!sessionToken) return { sessions: [] }
    const sessionList = await sessionsService.listSessions(sessionToken)
    setSessions(sessionList.sessions)
    return sessionList
  }

  function prependSession(session: TrackingSession) {
    setSessions((current) => [session, ...current])
  }

  function updateSession(nextSession: TrackingSession) {
    setSessions((current) =>
      current.map((session) =>
        session.sessionId === nextSession.sessionId ? nextSession : session,
      ),
    )
  }

  function updateSessionActivity(sessionId: string, activityLevel: number) {
    setSessions((current) =>
      current.map((session) =>
        session.sessionId === sessionId ? { ...session, activityLevel } : session,
      ),
    )
  }

  function resetSessions() {
    setSessions([])
  }

  return {
    sessions,
    stats,
    setSessions,
    loadSessions,
    prependSession,
    updateSession,
    updateSessionActivity,
    resetSessions,
  }
}
