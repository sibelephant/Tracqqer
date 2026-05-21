import { formatTime } from '../lib/format'
import type { RequestState, Team, TrackingSession } from '../types'

type TrackingPanelProps = {
  activeSession: TrackingSession | null
  requestState: RequestState
  selectedTeam: Team | null
  selectedTeamId: string
  teams: Team[]
  onRecordActivity: (score: number, eventType: string) => void
  onSelectedTeamChange: (teamId: string) => void
  onStartTracking: () => void
  onStopTracking: () => void
}

export function TrackingPanel({
  activeSession,
  requestState,
  selectedTeam,
  selectedTeamId,
  teams,
  onRecordActivity,
  onSelectedTeamChange,
  onStartTracking,
  onStopTracking,
}: TrackingPanelProps) {
  return (
    <article className="tracking-panel" id="tracking">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Live tracking</p>
          <h2>{activeSession ? 'Session in progress' : 'Ready to track'}</h2>
        </div>
        <span className={activeSession ? 'status live' : 'status'}>
          {activeSession ? 'Active' : 'Idle'}
        </span>
      </div>

      <label className="team-select">
        Team
        <select
          value={selectedTeamId}
          onChange={(event) => onSelectedTeamChange(event.target.value)}
        >
          <option value="">Select team</option>
          {teams.map((team) => (
            <option key={team.teamId} value={team.teamId}>
              {team.name}
            </option>
          ))}
        </select>
      </label>

      <div className="active-session">
        <div>
          <span>Current team</span>
          <strong>{selectedTeam?.name ?? 'No team selected'}</strong>
        </div>
        <div>
          <span>Started</span>
          <strong>{formatTime(activeSession?.startTime)}</strong>
        </div>
        <div>
          <span>Activity</span>
          <strong>{activeSession?.activityLevel ?? 0}%</strong>
        </div>
      </div>

      <div className="tracking-actions">
        {activeSession ? (
          <>
            <button
              type="button"
              className="primary-action"
              disabled={requestState === 'loading'}
              onClick={() => onRecordActivity(86, 'keypress')}
            >
              Record focus sample
            </button>
            <button
              type="button"
              className="danger-action"
              disabled={requestState === 'loading'}
              onClick={onStopTracking}
            >
              Stop
            </button>
          </>
        ) : (
          <button
            type="button"
            className="primary-action"
            disabled={requestState === 'loading'}
            onClick={onStartTracking}
          >
            Start tracking
          </button>
        )}
      </div>
    </article>
  )
}
