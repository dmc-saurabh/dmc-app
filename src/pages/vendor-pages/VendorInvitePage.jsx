import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import VendorAorfWizard from './VendorAorfWizard'
import {
  clearVendorInvitationSession,
  readVendorInvitationSession,
  saveVendorInvitationSession,
} from '../../config/vendorSession'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'

async function requestJson(url, options) {
  const response = await fetch(url, options)
  let result
  try {
    result = await response.json()
  } catch {
    throw new Error('The server returned an invalid response. Please try again later.')
  }
  if (!response.ok) {
    throw new Error(result.message || 'The request could not be completed.')
  }
  return result
}

export default function VendorInvitePage() {
  const { token } = useParams()
  const [invitation, setInvitation] = useState(null)
  const [vendorSession, setVendorSession] = useState(() => ({
    invitationToken: token,
    accessToken: readVendorInvitationSession(token),
  }))
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [email, setEmail] = useState('')
  const vendorToken = vendorSession.invitationToken === token
    ? vendorSession.accessToken
    : ''

  const setVendorToken = (accessToken) => {
    saveVendorInvitationSession(token, accessToken)
    setVendorSession({ invitationToken: token, accessToken })
  }

  const logoutVendor = () => {
    clearVendorInvitationSession(token)
    setVendorSession({ invitationToken: token, accessToken: '' })
    setOtpSent(false)
    setOtp('')
    setError('')
    setSuccess('You have signed out. Verify your email to access this registration again.')
  }

  useEffect(() => {
    const controller = new AbortController()
    const loadInvitation = async () => {
      try {
        setLoading(true)
        setError('')
        const result = await requestJson(
          `${API_BASE_URL}/invitations/${token}`,
          { signal: controller.signal }
        )
        setInvitation(result.invitation || result.data || result)
        setEmail((result.invitation || result.data || result).email || '')
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load invitation.')
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadInvitation()
    return () => controller.abort()
  }, [token])

  useEffect(() => {
    if (
      !invitation?.expiresAt ||
      !['Pending', 'In Process', 'OTP Verified', 'Correction Required']
        .includes(invitation.status)
    ) return undefined

    const expiresAt = Date.parse(invitation.expiresAt)
    if (!Number.isFinite(expiresAt)) return undefined

    let timeout
    const markExpiredWhenDue = () => {
      const remaining = expiresAt - Date.now()
      if (remaining <= 0) {
        setInvitation((current) => current
          ? { ...current, status: 'Expired' }
          : current)
        return
      }
      timeout = window.setTimeout(
        markExpiredWhenDue,
        Math.min(remaining, 2_147_000_000)
      )
    }

    timeout = window.setTimeout(
      markExpiredWhenDue,
      Math.min(Math.max(expiresAt - Date.now(), 0), 2_147_000_000)
    )
    return () => window.clearTimeout(timeout)
  }, [invitation?.expiresAt, invitation?.status])

  const sendOtp = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    try {
      setBusy(true)
      const result = await requestJson(
        `${API_BASE_URL}/invitations/${token}/request-otp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        }
      )
      setOtp('')
      setOtpSent(true)
      setSuccess(result.message || 'Verification code sent. Check your email.')
    } catch (requestError) {
      setError(requestError.message || 'Unable to send verification code.')
    } finally {
      setBusy(false)
    }
  }

  const verifyOtp = async (event) => {
    event.preventDefault()
    setError('')
    setSuccess('')
    try {
      setBusy(true)
      const result = await requestJson(
        `${API_BASE_URL}/invitations/${token}/verify-otp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp }),
        }
      )
      if (result.invitationStatus) {
        setInvitation((current) => ({
          ...current,
          status: result.invitationStatus,
          expiresAt: result.expiresAt || current?.expiresAt,
        }))
      }
      if (result.accessToken) {
        setVendorToken(result.accessToken)
        setOtpSent(false)
        setSuccess(result.invitationStatus === 'Expired'
          ? 'Email verified. Your saved registration is available in view-only mode.'
          : 'Email verified. Your registration is ready to continue.')
        return
      }
      if (!result.registrationToken) {
        throw new Error('Verification succeeded but registration access was not returned.')
      }
      setVendorToken(result.registrationToken)
      setOtpSent(false)
      setSuccess(result.invitationStatus === 'Expired'
        ? 'Email verified. Your saved registration is available in view-only mode.'
        : 'Email verified. Your registration is ready to continue.')
    } catch (requestError) {
      setError(requestError.message || 'Unable to verify the code.')
    } finally {
      setBusy(false)
    }
  }

  if (vendorToken && invitation) {
    return (
      <VendorAorfWizard
        token={token}
        email={email}
        registrationToken={vendorToken}
        invitation={{ ...invitation, email }}
        onLogout={logoutVendor}
      />
    )
  }

  if (loading) {
    return (
      <div className="aorf-portal grid min-h-screen place-items-center p-4">
        <div className="rounded-3xl border border-border bg-card p-8 text-sm shadow-card" role="status">
          Loading invitation...
        </div>
      </div>
    )
  }

  if (!invitation) {
    return (
      <main className="aorf-portal grid min-h-screen place-items-center p-4">
        <section className="w-full max-w-xl rounded-3xl border border-red-200 bg-card p-8 shadow-card">
          <h1 className="text-xl font-semibold">Vendor registration</h1>
          <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>
        </section>
      </main>
    )
  }

  return (
    <div className="aorf-portal flex min-h-screen items-center justify-center px-4 py-6">
      <main className="w-full max-w-lg">
        <section className="rounded-3xl border border-border bg-card px-6 py-8 shadow-card md:px-8 md:py-7">
          <div className="text-center">
            <img
              src="/dmc-logo-mark.png"
              alt="Dynamic Mavens Consultancy logo"
              className="mx-auto size-24 object-contain md:size-20"
            />
            <h1 className="mt-5 text-2xl font-bold">
              Associate Registration
            </h1>
            <p className="mt-2 text-base text-muted-foreground">
              {invitation.senderCompanyName || 'Dynamic Mavens Consultancy'} · {invitation.reference || 'AORF'}
            </p>
          </div>

          {otpSent ? (
            <form className="mt-7 space-y-4" onSubmit={verifyOtp}>
              <p className="text-sm text-muted-foreground">
                Enter the 6-digit code sent to <strong>{email}</strong>.
              </p>
              <label className="grid gap-1.5 text-sm font-medium" htmlFor="invite-otp">
                Verification code
                <input
                  id="invite-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
                  required
                  className="aorf-input aorf-compact-input text-center text-lg tracking-[0.5em]"
                />
              </label>
              <button
                type="submit"
                disabled={busy || otp.length !== 6}
                className="aorf-primary-button aorf-compact-button w-full"
              >
                {busy ? 'Verifying...' : 'Verify & continue'}
              </button>
              <button
                type="button"
                className="w-full rounded-lg border border-border px-3 py-2.5 text-xs font-semibold hover:bg-muted"
                onClick={() => {
                  setOtpSent(false)
                  setOtp('')
                  setError('')
                  setSuccess('')
                }}
              >
                Use a different email
              </button>
            </form>
          ) : (
            <form className="mt-7 space-y-3" onSubmit={sendOtp}>
              <label className="grid gap-1.5 text-sm font-medium" htmlFor="invite-email">
                Enter the email address this invitation was sent to
                <input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@company.com"
                  required
                  className="aorf-input aorf-compact-input"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="aorf-primary-button aorf-compact-button w-full"
              >
                {busy ? 'Sending code...' : 'Send verification code'}
              </button>
            </form>
          )}

          {(error || success) && (
            <div className="mt-4">
              {error && <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700" role="alert">{error}</p>}
              {success && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800" role="status">{success}</p>}
            </div>
          )}
        </section>
        <footer className="mt-5 text-center text-xs text-muted-foreground">
          © Dynamic Mavens Consultancy LLP · Technology in everyday
        </footer>
      </main>
    </div>
  )
}
