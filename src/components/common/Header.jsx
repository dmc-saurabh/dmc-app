
import { Menu, X } from 'lucide-react'

export default function Header({ title, action, onMenuClick, sidebarOpen }) {
  return (
    <header className="flex min-h-20 flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-6">

      <div className="min-w-0">
        <h1 className="truncate text-xl font-semibold">{title || 'Dashboard'}</h1>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        {action}
        <button
          type="button"
          className={`relative z-50 inline-flex size-10 items-center justify-center rounded-lg border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden ${
            sidebarOpen
              ? 'border-sidebar-primary bg-sidebar text-sidebar-primary shadow-lg hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
          onClick={onMenuClick}
          aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={sidebarOpen}
          aria-controls="admin-sidebar"
        >
          {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  )
}
