import { DashboardHeader } from './DashboardHeader'
import { Metrics } from './Metrics'
import { NoticeBanner } from './NoticeBanner'
import { SessionsPanel } from './SessionsPanel'
import { Sidebar } from './Sidebar'
import { TeamPanel } from './TeamPanel'
import { TrackingPanel } from './TrackingPanel'
import type { useWorkspace } from '../hooks/useWorkspace'

type DashboardScreenProps = ReturnType<typeof useWorkspace> & {
  activeRoute: string
  auth: NonNullable<ReturnType<typeof useWorkspace>['auth']>
}

export function DashboardScreen(props: DashboardScreenProps) {
  const showOverview = props.activeRoute === '/dashboard'
  const showTracking = showOverview || props.activeRoute === '/tracking'
  const showTeams = showOverview || props.activeRoute === '/teams'
  const showSessions = showOverview || props.activeRoute === '/sessions'
  const showReports = props.activeRoute === '/reports'

  return (
    <main className="app-shell">
      <Sidebar onLogout={props.handleLogout} />

      <section className="workspace" id="dashboard">
        <DashboardHeader auth={props.auth} profile={props.profile} />
        <NoticeBanner notice={props.notice} />
        {(showOverview || showReports) && <Metrics stats={props.stats} />}

        {(showTracking || showTeams) && (
          <section className="content-grid">
            {showTracking && (
              <TrackingPanel
                activeSession={props.activeSession}
                requestState={props.requestState}
                selectedTeam={props.selectedTeam}
                selectedTeamId={props.selectedTeamId}
                teams={props.teams}
                onRecordActivity={props.handleRecordActivity}
                onSelectedTeamChange={props.setSelectedTeamId}
                onStartTracking={props.handleStartTracking}
                onStopTracking={props.handleStopTracking}
              />
            )}
            {showTeams && (
              <TeamPanel
                requestState={props.requestState}
                selectedTeamId={props.selectedTeamId}
                teams={props.teams}
                onCreateTeam={props.handleCreateTeam}
                onSelectedTeamChange={props.setSelectedTeamId}
              />
            )}
          </section>
        )}

        {showSessions && (
          <SessionsPanel
            sessions={props.sessions}
            onRefresh={() => void props.loadWorkspace()}
          />
        )}

        {showReports && (
          <section className="sessions-panel">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Reports</p>
                <h2>Productivity overview</h2>
              </div>
              <span className="status">Preview</span>
            </div>
            <p className="empty-state">
              Report routing is ready. The next step is wiring charts and export
              controls to the backend reports endpoints.
            </p>
          </section>
        )}
      </section>
    </main>
  )
}
