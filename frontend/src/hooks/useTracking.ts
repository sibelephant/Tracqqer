import { useState } from 'react'
import * as activityService from '../services/activity'
import * as sessionsService from '../services/sessions'
import type { Notice, RequestState, TrackingSession } from '../types'

type UseTrackingOptions = {
  token?: string
  selectedTeamId: string
  onNotice: (notice: Notice | null) => void
  onSessionStarted: (session: TrackingSession) => void
  onSessionStopped: (session: TrackingSession) => void
  onActivityRecorded: (sessionId: string, activityLevel: number) => void
}

export function useTracking({
  token,
  selectedTeamId,
  onNotice,
  onSessionStarted,
  onSessionStopped,
  onActivityRecorded,
}: UseTrackingOptions) {
  const [activeSession, setActiveSession] = useState<TrackingSession | null>(
    null,
  )
  const [trackingRequestState, setTrackingRequestState] =
    useState<RequestState>('idle')

  async function loadActiveSession(sessionToken = token) {
    if (!sessionToken) return null
    const currentSession = await sessionsService
      .getActiveSession(sessionToken)
      .catch(() => null)
    setActiveSession(currentSession)
    return currentSession
  }

  async function handleStartTracking() {
    if (!selectedTeamId) {
      onNotice({ tone: 'warning', message: 'Create or select a team first.' })
      return
    }

    setTrackingRequestState('loading')
    onNotice(null)

    try {
      const session = await sessionsService.startSession(
        {
          teamId: selectedTeamId,
          deviceId: navigator.userAgent.slice(0, 80),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          metadata: { projectId: 'dashboard', taskId: 'focus-block' },
        },
        token,
      )

      setActiveSession(session)
      onSessionStarted(session)
      onNotice({ tone: 'success', message: 'Tracking session started.' })
    } catch (error) {
      onNotice({
        tone: 'error',
        message:
          error instanceof Error ? error.message : 'Could not start tracking.',
      })
    } finally {
      setTrackingRequestState('idle')
    }
  }

  async function handleRecordActivity(score: number, eventType: string) {
    if (!activeSession) return

    setTrackingRequestState('loading')
    onNotice(null)

    try {
      await activityService.recordActivity(
        {
          sessionId: activeSession.sessionId,
          timestamp: new Date().toISOString(),
          eventType,
          activityScore: score,
        },
        token,
      )

      setActiveSession((current) =>
        current ? { ...current, activityLevel: score } : current,
      )
      onActivityRecorded(activeSession.sessionId, score)
      onNotice({ tone: 'success', message: 'Activity sample recorded.' })
    } catch (error) {
      onNotice({
        tone: 'error',
        message:
          error instanceof Error ? error.message : 'Could not record activity.',
      })
    } finally {
      setTrackingRequestState('idle')
    }
  }

  async function handleStopTracking() {
    if (!activeSession) return

    setTrackingRequestState('loading')
    onNotice(null)

    try {
      const stopped = await sessionsService.stopSession(
        activeSession.sessionId,
        token,
      )

      setActiveSession(null)
      onSessionStopped(stopped)
      onNotice({ tone: 'success', message: 'Tracking session stopped.' })
    } catch (error) {
      onNotice({
        tone: 'error',
        message:
          error instanceof Error ? error.message : 'Could not stop tracking.',
      })
    } finally {
      setTrackingRequestState('idle')
    }
  }

  function resetTracking() {
    setActiveSession(null)
  }

  return {
    activeSession,
    trackingRequestState,
    setActiveSession,
    loadActiveSession,
    handleStartTracking,
    handleRecordActivity,
    handleStopTracking,
    resetTracking,
  }
}
