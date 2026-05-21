import { formatDuration, formatTime } from '../lib/format'
import type { TrackingSession } from '../types'

type SessionsPanelProps = {
  sessions: TrackingSession[]
  onRefresh: () => void
}

export function SessionsPanel({ sessions, onRefresh }: SessionsPanelProps) {
  return (
    <section className="sessions-panel" id="sessions">
      <div className="section-heading">
        <div>
          <p className="eyebrow">History</p>
          <h2>Recent sessions</h2>
        </div>
        <button type="button" className="ghost-action" onClick={onRefresh}>
          Refresh
        </button>
      </div>
      <div className="session-table">
        <div className="table-row table-head">
          <span>Started</span>
          <span>Status</span>
          <span>Duration</span>
          <span>Activity</span>
        </div>
        {sessions.length ? (
          sessions.map((session) => (
            <div className="table-row" key={session.sessionId}>
              <span>{formatTime(session.startTime)}</span>
              <span>{session.status}</span>
              <span>{formatDuration(session.duration)}</span>
              <span>{session.activityLevel ?? 0}%</span>
            </div>
          ))
        ) : (
          <p className="empty-state">No sessions recorded yet.</p>
        )}
      </div>
    </section>
  )
}
