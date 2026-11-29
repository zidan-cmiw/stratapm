import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { AppShell } from './components/AppShell'
import { AuthProvider, useAuth } from './lib/auth'
import { ToastProvider } from './lib/toast'
import type { Role } from './lib/types'
import { Button } from './components/ui/core'
import { LoginPage } from './pages/LoginPage'
import { DashboardPage } from './pages/DashboardPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { ProjectDetailPage } from './pages/ProjectDetailPage'
import { BoardPage } from './pages/BoardPage'
import { CapacityPage } from './pages/CapacityPage'
import { TimesheetsPage } from './pages/TimesheetsPage'
import { AuditPage } from './pages/AuditPage'
import { MasterDataPage } from './pages/MasterDataPage'

function FullPageLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas">
      <div className="flex flex-col items-center gap-3">
        <span className="size-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden="true" />
        <p className="text-md text-ink-500">Menyiapkan ruang kerja…</p>
      </div>
    </div>
  )
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

function RoleGate({ allow, children }: { allow: Role[]; children: React.ReactNode }) {
  const { user } = useAuth()

  if (!user) return null
  if (!allow.includes(user.role)) {
    return (
      <div className="panel mx-auto mt-10 flex max-w-md flex-col items-center px-6 py-10 text-center">
        <span className="mb-3 flex size-11 items-center justify-center rounded-xl border border-bad-100 bg-bad-50 text-bad-600">
          <ShieldAlert className="size-5" strokeWidth={1.7} />
        </span>
        <h2 className="text-lg font-semibold text-ink-900">Akses ditolak</h2>
        <p className="mt-1 text-md leading-relaxed text-ink-500">
          Peran <span className="font-medium text-ink-700">{user.role}</span> tidak diizinkan membuka halaman ini. Aturan RBAC
          ditegakkan di API (HTTP 403) dan di router SPA.
        </p>
        <Button variant="secondary" className="mt-5" onClick={() => window.history.back()}>
          Kembali
        </Button>
      </div>
    )
  }

  return <>{children}</>
}

function HomeRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={user.role === 'member' ? '/projects' : '/dashboard'} replace />
}

function NotFound() {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-400">404</p>
      <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-ink-900">Halaman tidak ditemukan</h2>
      <p className="mt-1 text-md text-ink-500">Tautan yang Anda buka tidak ada di ruang kerja ini.</p>
      <Link to="/" className="mt-5 inline-block text-md font-medium text-brand-600 hover:text-brand-700">
        Kembali ke ruang kerja
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <AppShell />
                </RequireAuth>
              }
            >
              <Route path="/" element={<HomeRedirect />} />
              <Route
                path="/dashboard"
                element={
                  <RoleGate allow={['executive', 'pm']}>
                    <DashboardPage />
                  </RoleGate>
                }
              />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
              <Route path="/projects/:projectId/board" element={<BoardPage />} />
              <Route path="/capacity" element={<CapacityPage />} />
              <Route path="/timesheets" element={<TimesheetsPage />} />
              <Route
                path="/audit"
                element={
                  <RoleGate allow={['executive', 'pm']}>
                    <AuditPage />
                  </RoleGate>
                }
              />
              <Route
                path="/master"
                element={
                  <RoleGate allow={['executive']}>
                    <MasterDataPage />
                  </RoleGate>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
