import { useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation } from 'react-router'
import { AuthProvider } from './AuthProvider'
import AuthPage from './AuthPage'
import DatasetPage from './DatasetPage'
import DatasetsPage from './DatasetsPage'
import { errorMessage } from './api'
import { useAuth } from './auth-context'
import { Brand, Notice } from './ui'

function Workspace() {
  const { status, logout } = useAuth()
  const location = useLocation()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (status !== 'signed-in') return <Navigate to="/login" state={{ from: location.pathname }} replace />

  async function signOut() {
    setError('')
    setBusy(true)
    try {
      await logout()
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <div className="workspace">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Main navigation">
        <NavLink to="/datasets" className="sidebar-link"><span className="dataset-mark nav-icon" aria-hidden="true"><i /><i /><i /><i /></span> Datasets</NavLink>
      </nav>
      <div className="sidebar-footer">
        {error && <Notice>{error}</Notice>}
        <button className="sidebar-link sign-out" disabled={busy} onClick={signOut}>{busy ? 'Signing out…' : 'Sign out'}</button>
      </div>
    </aside>
    <main className="workspace-main"><div className="workspace-content"><Outlet /></div></main>
  </div>
}

function AppRoutes() {
  const { status, refresh } = useAuth()
  const [retrying, setRetrying] = useState(false)
  if (status === 'loading') return <main className="center-page muted" role="status">Loading workspace…</main>
  if (status === 'error') return <main className="center-page">
    <div className="grid gap-4 justify-items-center">
      <Notice>Unable to reach the server.</Notice>
      <button className="button primary" disabled={retrying} onClick={() => {
        setRetrying(true)
        refresh().catch(() => {}).finally(() => setRetrying(false))
      }}>{retrying ? 'Connecting…' : 'Try again'}</button>
    </div>
  </main>

  return <Routes>
    <Route path="/login" element={<AuthPage key="login" mode="login" />} />
    <Route path="/register" element={<AuthPage key="register" mode="register" />} />
    <Route path="/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
    <Route path="/reset-password" element={<AuthPage key="reset" mode="reset" />} />
    <Route element={<Workspace />}>
      <Route path="/datasets" element={<DatasetsPage />} />
      <Route path="/datasets/:id" element={<DatasetPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/datasets" replace />} />
  </Routes>
}

export default function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>
}
