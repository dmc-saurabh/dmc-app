
import { useState } from 'react'

import {
  Users,
  ShieldCheck,
  Cookie,
  CircleX,
} from 'lucide-react'

import {
  Outlet,
  useLocation,
} from 'react-router-dom'

// Common Components
import Header from '../../../common/Header'
import Footer from '../../../common/Footer'
import StatsCards from '../../../common/StatsCards'

// Dashboard Components
import Sidebar from '../../layout/Sidebar'
import ConsentSources from '../components/ConsentSources'
import QuickActions from '../components/QuickActions'

// Dashboard Statistics
const dashboardCards = [
  {
    title: 'Customers',
    value: 25,
    icon: Users,
  },
  {
    title: 'Opted-in customers',
    value: 25,
    icon: ShieldCheck,
  },
  {
    title: 'Cookie consents (web)',
    value: 40,
    icon: Cookie,
  },
  {
    title: 'Consent withdrawals',
    value: 29,
    icon: CircleX,
  },
]

// Sidebar Route Mapping
const menuRoutes = {
  '/dashboard': 'Dashboard',
  '/dashboard/customers': 'Customers',
  '/dashboard/consent': 'Consent',
  '/dashboard/cookie-consent': 'Cookie Consent',
  '/dashboard/employees-onboarding': 'Employees Onboarding',
  '/dashboard/vendor-registration': 'Vendor Registration',
  '/dashboard/connectors': 'Connectors',
  '/dashboard/audit-trail': 'Audit Trail',
}

export default function Dashboard({ user, onLogout }) {
  const location = useLocation()

  const [actionMessage, setActionMessage] = useState('')
  const [inviteOpen, setInviteOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const currentPath = location.pathname

  // Active Menu Based on Current URL
  const activeMenu = menuRoutes[currentPath] ||
    (currentPath.startsWith('/dashboard/vendor-registration/')
      ? 'Vendor Registration'
      : 'Dashboard')

  // Handle Sidebar Menu Change
  const handleMenuChange = () => {
    setActionMessage('')
    setInviteOpen(false)
  }

  // Handle Quick Actions
  const handleQuickAction = (action) => {
    setActionMessage(`${action} selected`)
  }

  return (
    <div className="flex min-h-screen bg-background">

      {/* Sidebar */}
      <Sidebar
        activeMenu={activeMenu}
        onMenuChange={handleMenuChange}
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((isCollapsed) => !isCollapsed)}
        user={user}
        onLogout={onLogout}
      />

      {/* Main Content */}
      <main className="flex min-w-0 flex-1 flex-col">

        {/* Header */}
        <Header
          sidebarOpen={sidebarOpen}
          onMenuClick={() => setSidebarOpen((isOpen) => !isOpen)}
          title={
            activeMenu === 'Connectors'
              ? 'Connected Connectors'
              : activeMenu
          }
          action={
            currentPath === '/dashboard/vendor-registration' ? (
              <div className="hidden max-w-[min(60vw,24rem)] text-right lg:block">
                <h2 className="text-sm font-semibold leading-tight">
                  My AORF requests
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Invite associates, track their registration and ERP creation.
                </p>
              </div>
            ) : null
          }
        />

        {/* Page Content */}
        <div className="flex-1 space-y-6 p-4 sm:p-6 lg:p-8">

          {currentPath === '/dashboard' ? (
            <>
              {/* SRS References */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="mr-1 font-semibold">
                  SRS v0.3 references:
                </span>

                <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">
                  Obj. 2.1 Central consent
                </span>

                <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">
                  Obj. 2.4 Traceability
                </span>

                <span className="rounded-full bg-secondary px-3 py-1 text-secondary-foreground">
                  NFR Monitoring
                </span>
              </div>

              {/* Statistics Cards */}
              <StatsCards cards={dashboardCards} />

              {/* Dashboard Widgets */}
              <div className="grid gap-5 xl:grid-cols-2">
                <ConsentSources />

                <QuickActions
                  onAction={handleQuickAction}
                />
              </div>

              {/* Quick Action Feedback */}
              {actionMessage && (
                <div className="rounded-lg border border-primary/20 bg-secondary px-4 py-3 text-sm text-secondary-foreground">
                  {actionMessage}
                </div>
              )}
            </>
          ) : (
            <Outlet
              context={{
                inviteOpen,
                setInviteOpen,
                user,
              }}
            />
          )}

        </div>

        {/* Footer */}
        <Footer />

      </main>
    </div>
  )
}
