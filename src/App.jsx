
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

// Auth
import Login from './pages/admin-pages/Login'

// Dashboard Layout
import Dashboard from './components/admin/dashboard/pages/Dashboard'

// Dashboard Pages
import CustomerList from './components/admin/dashboard/components/customer/CustomerList'
import VendorRegistration from './components/admin/dashboard/components/vendor/VendorRegistration'
import ConnectorInventory from './components/admin/dashboard/components/ConnectorInventory'

import VendorInvitePage from './pages/vendor-pages/VendorInvitePage'
import VendorLogin from './pages/vendor-pages/VendorLogin'
import VendorPortal from './pages/vendor-pages/VendorPortal'
import Signup from './pages/business-pages/Signup'
import { AuthProvider } from './context/AuthProvider'
import useAuth from './hooks/useAuth'
import { ToastProvider } from './context/ToastProvider'

// Other Pages (Temporary placeholders)
function ConsentPage() {
  return <ModulePlaceholder title="Consent" />
}

function CookieConsentPage() {
  return <ModulePlaceholder title="Cookie Consent" />
}

function EmployeesOnboardingPage() {
  return <ModulePlaceholder title="Employees Onboarding" />
}

function AuditTrailPage() {
  return <ModulePlaceholder title="Audit Trail" />
}

function ModulePlaceholder({ title }) {
  return (
    <section className="rounded-xl border border-border bg-card p-8 shadow-soft">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        This module will be integrated here.
      </p>
    </section>
  )
}

function App() {
  const { user, login, logout } = useAuth()

  return (
      <Routes>

        {/* Home Redirect */}
        <Route
          path="/"
          element={
            <Navigate
              to={user ? '/dashboard' : '/login'}
              replace
            />
          }
        />
        <Route path="/signup" element={<Signup />} />
        {/* Login */}
        <Route
          path="/login"
          element={
            user
              ? <Navigate to="/dashboard" replace />
              : <Login onLogin={login} />
          }
        />

        {/* PUBLIC VENDOR INVITATION ROUTE */}
        <Route
          path="/invite/:token"
          element={<VendorInvitePage />}
        />
        <Route path="/vendor/login" element={<VendorLogin />} />
        <Route path="/vendor" element={<VendorPortal />} />
        <Route path="/vendor/:id" element={<VendorPortal />} />

        {/* Protected Dashboard Layout */}
        <Route
          path="/dashboard"
          element={
            user
              ? <Dashboard user={user} onLogout={logout} />
              : <Navigate to="/login" replace />
          }
        >

          {/* Dashboard Home */}
          <Route index element={null} />

          {/* Customers */}
          <Route
            path="customers"
            element={<CustomerList />}
          />

          {/* Consent */}
          <Route
            path="consent"
            element={<ConsentPage />}
          />

          {/* Cookie Consent */}
          <Route
            path="cookie-consent"
            element={<CookieConsentPage />}
          />

          {/* Employees Onboarding */}
          <Route
            path="employees-onboarding"
            element={<EmployeesOnboardingPage />}
          />

          {/* Vendor Registration */}
          <Route
            path="vendor-registration"
            element={<VendorRegistration />}
          />
          <Route
            path="vendor-registration/:inviteId"
            element={<VendorRegistration />}
          />

          {/* Connectors */}
          <Route
            path="connectors"
            element={<ConnectorInventory />}
          />

          {/* Audit Trail */}
          <Route
            path="audit-trail"
            element={<AuditTrailPage />}
          />

        </Route>

        {/* Invalid URL */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
  )
}

export default function AppWrapper() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
