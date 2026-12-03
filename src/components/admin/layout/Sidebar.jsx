
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Cookie,
  UserRoundPlus,
  Building2,
  Plug,
  ClipboardList,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

import Logo from '../../common/Logo'
import LogoutConfirmDialog from '../../common/LogoutConfirmDialog'

const menuItems = [
  {
    name: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'Customers',
    path: '/dashboard/customers',
    icon: Users,
  },
  {
    name: 'Consent',
    path: '/dashboard/consent',
    icon: ShieldCheck,
  },
  {
    name: 'Cookie Consent',
    path: '/dashboard/cookie-consent',
    icon: Cookie,
  },
  {
    name: 'Employees Onboarding',
    path: '/dashboard/employees-onboarding',
    icon: UserRoundPlus,
  },
  {
    name: 'Vendor Registration',
    path: '/dashboard/vendor-registration',
    icon: Building2,
  },
  {
    name: 'Connectors',
    path: '/dashboard/connectors',
    icon: Plug,
  },
  {
    name: 'Audit Trail',
    path: '/dashboard/audit-trail',
    icon: ClipboardList,
  },
]

export default function Sidebar({
  activeMenu,
  onMenuChange,
  open,
  onOpenChange,
  collapsed,
  onToggleCollapse,
  user,
  onLogout,
}) {
  const navigate = useNavigate()
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)

  useEffect(() => {
    if (!open) return undefined

    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !logoutDialogOpen) onOpenChange(false)
    }

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [logoutDialogOpen, onOpenChange, open])

  const handleMenuClick = (item) => {
    navigate(item.path)

    if (onMenuChange) {
      onMenuChange(item.name)
    }

    onOpenChange(false)
  }

  const handleLogout = () => {
    setLogoutDialogOpen(true)
  }

  const confirmLogout = () => {
    setLogoutDialogOpen(false)
    onOpenChange(false)
    onLogout()
  }

  return (
    <>
      {/* Mobile Overlay */}
      {open && (
        <button
          type="button"
          className="fixed inset-0 z-30 cursor-default bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => onOpenChange(false)}
          aria-label="Close navigation menu"
        />
      )}

      {/* Sidebar */}
      <aside
        id="admin-sidebar"
        aria-label="Admin navigation"
        className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-[min(18rem,calc(100vw-2.5rem))] flex-col overflow-hidden bg-sidebar px-4 py-5 text-sidebar-foreground shadow-xl transition-[width,transform] duration-500 ease-in-out motion-reduce:transition-none lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:px-4 lg:shadow-none lg:duration-300 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20 lg:overflow-visible' : 'lg:w-72'}`}
      >
        {/* Logo */}
        <div
          className={`relative z-20 flex w-full shrink-0 items-center border-b border-sidebar-border bg-sidebar py-2 ${
            collapsed ? 'justify-center px-1' : 'justify-between px-3'
          }`}
        >
          {!collapsed && (
            <div className="shrink-0">
              <Logo size={40} light />
            </div>
          )}
          <button
            type="button"
            onClick={() => onToggleCollapse()}
            className="hidden size-9 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground transition hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>
        {/* Menu Heading */}
        <p
          className={`mb-3 shrink-0 px-3 text-xs font-semibold tracking-widest text-sidebar-foreground/60 ${
            collapsed ? 'lg:hidden' : ''
          }`}
        >
          ADMIN PANEL
        </p>

        {/* Navigation */}
        <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain pb-4 pr-1">
          {menuItems.map((item) => {
            const Icon = item.icon

            return (
              <button
                type="button"
                key={item.path}
                className={`flex min-h-11 w-full items-center gap-3 mt-1 rounded-lg px-3 py-3 text-left text-sm transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
                  activeMenu === item.name
                    ? 'bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/80'
                  } ${collapsed ? 'lg:justify-center lg:px-2' : ''}`}
                onClick={() => handleMenuClick(item)}
                aria-current={activeMenu === item.name ? 'page' : undefined}
                  aria-label={collapsed ? item.name : undefined}
                  title={collapsed ? item.name : undefined}
              >
                  <Icon size={20} className="shrink-0" />

                  <span className={`min-w-0 break-words ${collapsed ? 'lg:hidden' : ''}`}>
                    {item.name}
                  </span>
              </button>
            )
          })}
        </nav>

        {/* Account Section */}
        <div className="mt-4 shrink-0 border-t border-sidebar-border pt-4">
          <div className={`flex min-w-0 items-center gap-3 rounded-lg border border-sidebar-border bg-sidebar-accent/50 p-3 ${collapsed ? 'lg:hidden' : ''}`}>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sidebar-primary font-semibold text-sidebar-primary-foreground">
              {(user?.name || user?.fullName || user?.email || 'U')
                .charAt(0)
                .toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <strong className="block truncate text-sm text-sidebar-foreground">
                {user?.name || user?.fullName || user?.email || 'Account'}
              </strong>
              <span className="block truncate text-xs capitalize text-sidebar-foreground/70">
                {[user?.role, user?.store || user?.companyName]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/80 transition hover:bg-sidebar hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={19} />
            </button>
          </div>
          {collapsed && (
            <div className="hidden flex-col items-center gap-2 lg:flex">
              <div
                className="flex size-10 items-center justify-center rounded-full bg-sidebar-primary font-semibold text-sidebar-primary-foreground"
                title={user?.name || user?.fullName || user?.email || 'Account'}
              >
                {(user?.name || user?.fullName || user?.email || 'U')
                  .charAt(0)
                  .toUpperCase()}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex size-9 items-center justify-center rounded-lg text-sidebar-foreground/80 transition hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={19} />
              </button>
            </div>
          )}
        </div>
      </aside>
      <LogoutConfirmDialog
        open={logoutDialogOpen}
        accountLabel="admin panel"
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={confirmLogout}
      />
    </>
  )
}
