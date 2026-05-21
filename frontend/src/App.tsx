import { useEffect } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AuthScreen } from './components/AuthScreen'
import { DashboardScreen } from './components/DashboardScreen'
import { useWorkspace } from './hooks/useWorkspace'
import './App.css'

function App() {
  const workspace = useWorkspace()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    if (!workspace.auth && location.pathname !== '/login' && location.pathname !== '/register') {
      navigate('/login', { replace: true })
    }

    if (workspace.auth && (location.pathname === '/login' || location.pathname === '/register')) {
      navigate('/dashboard', { replace: true })
    }
  }, [location.pathname, workspace.auth, navigate])

  if (!workspace.auth) {
    return (
      <Routes>
        <Route path="/login" element={<AuthScreen authMode="login" notice={workspace.notice} requestState={workspace.requestState} onAuthModeChange={workspace.setAuthMode} onSubmit={workspace.handleAuth} />} />
        <Route path="/register" element={<AuthScreen authMode="register" notice={workspace.notice} requestState={workspace.requestState} onAuthModeChange={workspace.setAuthMode} onSubmit={workspace.handleAuth} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<DashboardScreen {...workspace} activeRoute="/dashboard" auth={workspace.auth} />} />
      <Route path="/tracking" element={<DashboardScreen {...workspace} activeRoute="/tracking" auth={workspace.auth} />} />
      <Route path="/teams" element={<DashboardScreen {...workspace} activeRoute="/teams" auth={workspace.auth} />} />
      <Route path="/sessions" element={<DashboardScreen {...workspace} activeRoute="/sessions" auth={workspace.auth} />} />
      <Route path="/reports" element={<DashboardScreen {...workspace} activeRoute="/reports" auth={workspace.auth} />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

export default App