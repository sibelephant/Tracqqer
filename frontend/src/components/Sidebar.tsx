import { NavLink } from 'react-router-dom'

type SidebarProps = {
  onLogout: () => void
}

export function Sidebar({ onLogout }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">TQ</div>
        <div>
          <strong>Tracqqer</strong>
          <span>Work tracking</span>
        </div>
      </div>
      <nav aria-label="Primary">
        <NavLink to="/dashboard" className={({ isActive }) => isActive ? 'current' : ''}>
          Dashboard
        </NavLink>
        <NavLink to="/tracking" className={({ isActive }) => isActive ? 'current' : ''}>
          Tracking
        </NavLink>
        <NavLink to="/teams" className={({ isActive }) => isActive ? 'current' : ''}>
          Teams
        </NavLink>
        <NavLink to="/sessions" className={({ isActive }) => isActive ? 'current' : ''}>
          Sessions
        </NavLink>
        <NavLink to="/reports" className={({ isActive }) => isActive ? 'current' : ''}>
          Reports
        </NavLink>
      </nav>
      <button className="ghost-action" type="button" onClick={onLogout}>
        Sign out
      </button>
    </aside>
  )
}