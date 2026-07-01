import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { PageTransition } from '@/components/ui/PageTransition'
import { ToastContainer } from '@/components/ui/Toast'
import { useInactivityLogout } from '@/hooks/useInactivityLogout'
import { useSessionExpiry } from '@/hooks/useSessionExpiry'
import { InactivityWarningModal } from '@/components/auth/InactivityWarningModal'
import { SessionExpiredModal } from '@/components/auth/SessionExpiredModal'
import type { FeatureKey } from '@/types'

// Guards: must be logged in
export function ProtectedLayout() {
  const { employee }                      = useAuth()
  const location                          = useLocation()
  const { showWarning, secondsLeft, dismiss } = useInactivityLogout()
  const sessionExpired                    = useSessionExpiry()

  if (!employee) return <Navigate to="/login" replace />

  return (
    <div className="flex h-screen overflow-hidden bg-bg">
      <Sidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-6">
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
      <ToastContainer />
      {sessionExpired && <SessionExpiredModal />}
      {!sessionExpired && showWarning && (
        <InactivityWarningModal secondsLeft={secondsLeft} onDismiss={dismiss} />
      )}
    </div>
  )
}

// Guards: must be ADMIN
export function AdminLayout() {
  const { isAdmin } = useAuth()

  if (!isAdmin) return <Navigate to="/dashboard" replace />

  return <Outlet />
}

// Guards: must be SUPERADMIN
export function SuperAdminLayout() {
  const { isSuperAdmin } = useAuth()

  if (!isSuperAdmin) return <Navigate to="/dashboard" replace />

  return <Outlet />
}

// Guards: feature must be enabled for the current user
export function FeatureGuard({ feature }: { feature: FeatureKey }) {
  const { features } = useAuth()

  if (!features[feature]) return <Navigate to="/dashboard" replace />

  return <Outlet />
}
