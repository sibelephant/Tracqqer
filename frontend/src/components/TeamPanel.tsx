import type { FormEvent } from 'react'
import type { RequestState, Team } from '../types'

type TeamPanelProps = {
  requestState: RequestState
  selectedTeamId: string
  teams: Team[]
  onCreateTeam: (event: FormEvent<HTMLFormElement>) => void
  onSelectedTeamChange: (teamId: string) => void
}

export function TeamPanel({
  requestState,
  selectedTeamId,
  teams,
  onCreateTeam,
  onSelectedTeamChange,
}: TeamPanelProps) {
  return (
    <article className="team-panel" id="team">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2>Teams</h2>
        </div>
        <span className="status">{teams.length}</span>
      </div>
      <form className="team-form" onSubmit={onCreateTeam}>
        <input name="teamName" placeholder="Team name" required />
        <input name="description" placeholder="Description" />
        <button type="submit" disabled={requestState === 'loading'}>
          Create
        </button>
      </form>
      <div className="team-list">
        {teams.length ? (
          teams.map((team) => (
            <button
              type="button"
              key={team.teamId}
              className={team.teamId === selectedTeamId ? 'selected' : ''}
              onClick={() => onSelectedTeamChange(team.teamId)}
            >
              <span>{team.name}</span>
              <small>
                {team.memberCount} members · {team.role}
              </small>
            </button>
          ))
        ) : (
          <p className="empty-state">Create a team to start tracking.</p>
        )}
      </div>
    </article>
  )
}
