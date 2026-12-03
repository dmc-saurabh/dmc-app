import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, LockKeyhole } from 'lucide-react'
import { saveVendorSession } from '../../config/vendorSession'
import { authenticatedFetch } from '../../config/authenticatedFetch'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')

async function readJson(response) {
  const result = await response.json().catch(() => null)
  if (!result || typeof result !== 'object') {
    throw new Error('The server returned an invalid response.')
  }
  if (!response.ok) {
    throw new Error(result.message || 'Unable to sign in.')
  }
  return result
}

export default function VendorLogin() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/vendor/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const result = await readJson(response)
      if (!result.accessToken || !result.vendor) {
        throw new Error('The server did not return a vendor session.')
      }

      const session = {
        accessToken: result.accessToken,
        vendor: result.vendor,
      }
      saveVendorSession(session)

      const invitationResponse = await authenticatedFetch(
        `${API_BASE_URL}/vendor/auth/invitations`,
        { headers: { Authorization: `Bearer ${session.accessToken}` } }
      )
      const invitationResult = await readJson(invitationResponse)
      const invitations = Array.isArray(invitationResult.invitations)
        ? invitationResult.invitations
        : []
      const requestedPath = location.state?.from?.pathname

      if (requestedPath?.startsWith('/vendor/')) {
        navigate(requestedPath, { replace: true })
      } else {
        navigate(
          invitations.length === 1
            ? `/vendor/${invitations[0].id}`
            : '/vendor',
          { replace: true, state: { invitations } }
        )
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="aorf-portal grid min-h-screen md:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand p-12 text-primary-foreground md:flex">
        <div className="rounded-xl bg-card/95 p-3">
          <img
            src="/dmc-logo-full.png"
            alt="DMC — Dynamic Mavens Consultancy"
            className="mx-auto max-h-14"
          />
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary-foreground/75">
            Associate onboarding
          </p>
          <h1 className="mt-4 max-w-xl text-4xl font-extrabold leading-tight">
            Complete your vendor registration with confidence.
          </h1>
          <p className="mt-4 max-w-lg text-sm text-primary-foreground/80">
            Review your assigned requests, save your progress, and submit your
            documents securely to DMC.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/70">
          © DMC · Proprietary platform
        </p>
      </section>

      <main className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md md:max-w-sm">
          <div className="mb-8 md:hidden">
            <img
              src="/dmc-logo-full.png"
              alt="DMC — Dynamic Mavens Consultancy"
              className="max-h-12"
            />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Vendor portal
          </p>
          <h2 className="mt-2 text-2xl font-bold text-foreground">
            Sign in
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            Use the email address and password you created from your invitation.
          </p>

          {error && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700" role="alert">
              {error}
            </p>
          )}

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <label className="grid gap-1.5 text-xs font-medium" htmlFor="vendor-login-email">
              Email address
              <input
                id="vendor-login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="aorf-compact-input w-full border border-input bg-card text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium" htmlFor="vendor-login-password">
              Password
              <input
                id="vendor-login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="aorf-compact-input w-full border border-input bg-card text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="aorf-compact-button inline-flex w-full items-center justify-center gap-2 bg-primary font-semibold text-primary-foreground transition hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LockKeyhole size={17} />
              {loading ? 'Signing in...' : 'Sign in to vendor portal'}
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Have an invitation?{' '}
            <a className="font-medium text-primary underline" href="/login">
              Administrator sign-in
            </a>
          </p>
        </div>
      </main>
    </div>
  )
}
