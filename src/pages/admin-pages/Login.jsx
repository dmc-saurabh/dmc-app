
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Smartphone, ShieldCheck } from 'lucide-react'
import Logo from '../../components/common/Logo'
import CopyrightFooter from '../../components/common/CopyrightFooter'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/$/, '')

const inputClass =
  'w-full rounded-lg border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring'

const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-soft transition hover:bg-primary-deep disabled:opacity-50'

const readApiResponse = async (response) => {
  const contentType = response.headers.get('content-type') || ''

  if (!contentType.includes('application/json')) {
    throw new Error(
      'The backend returned a non-JSON response. Restart the backend and confirm the API URL.'
    )
  }

  return response.json()
}

export default function Login({ onLogin }) {
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState('')
  const [verificationEmail, setVerificationEmail] = useState('')
  const [step, setStep] = useState(1)
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [resendSeconds, setResendSeconds] = useState(0)

  useEffect(() => {
    if (resendSeconds <= 0) return undefined

    const timer = window.setTimeout(
      () => setResendSeconds((seconds) => seconds - 1),
      1000
    )

    return () => window.clearTimeout(timer)
  }, [resendSeconds])

  const requestOTP = async () => {
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier }),
      })
      const result = await readApiResponse(response)

      if (!response.ok) {
        const requestError = new Error(
          result.message || 'Unable to send sign-in code.'
        )
        requestError.retryAfterSeconds = result.retryAfterSeconds
        throw requestError
      }

      if (result.deliveryStatus !== 'accepted') {
        throw new Error(
          'The email provider did not confirm the sign-in email request. Please try again or contact support.'
        )
      }

      setVerificationEmail(result.email)
      setOtp('')
      setStep(2)
      setSuccess('Check your inbox and spam folder for the sign-in code.')
      setResendSeconds(result.retryAfterSeconds || 60)
    } catch (requestError) {
      setError(
        requestError.message ||
          'Unable to send sign-in code. Please check your connection and try again.'
      )
      if (requestError.retryAfterSeconds) {
        setResendSeconds(requestError.retryAfterSeconds)
      }
    } finally {
      setLoading(false)
    }
  }

  const sendOtp = async (e) => {
    e.preventDefault()
    await requestOTP()
  }

  const verify = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit sign-in code from your email.')
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: verificationEmail, otp }),
      })
      const result = await readApiResponse(response)

      if (!response.ok) {
        throw new Error(result.message || 'Unable to verify sign-in code.')
      }

      if (typeof result.accessToken !== 'string' || !result.accessToken) {
        throw new Error('The server did not return a sign-in session. Please try again.')
      }

      const account = result.user
      onLogin?.({
        id: account.id,
        name: account.fullName,
        email: account.email,
        role: account.role,
        store: account.companyName,
        accessToken: result.accessToken,
      })
      navigate('/dashboard', { replace: true })
    } catch (verificationError) {
      setError(
        verificationError.message ||
          'Unable to verify sign-in code. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleChange = () => {
    setError('')
    setSuccess('')
    setOtp('')
    setVerificationEmail('')
    setResendSeconds(0)
    setStep(1)
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">

      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-12 md:flex">

        <div className="self-start rounded-xl bg-card/95 p-3">
          <Logo />
        </div>

        <div>
          <h2 className="text-4xl font-extrabold leading-tight text-primary-foreground">
            Know every customer.
            <br />
            Respect every consent.
          </h2>

          <p className="mt-4 max-w-md text-primary-foreground/85">
            Consent management, customer profiling and cookie consent for DMC administrators — encrypted,
            masked and fully traceable.
          </p>
        </div>

        <p className="text-xs text-primary-foreground/75">
          © DMC · Proprietary platform · Intellectual property of DMC
        </p>

        <svg
          className="absolute -right-24 -bottom-24 opacity-15"
          width="420"
          height="420"
          viewBox="0 0 48 48"
        >
          <text
            x="0"
            y="36"
            fontSize="30"
            fontWeight="900"
            className="fill-primary-foreground"
          >
            DMC
          </text>
        </svg>
      </div>

      {/* Form panel */}
      <div className="flex flex-col items-center justify-center p-8">
        <div className="w-full max-w-sm">

          <div className="mb-8 md:hidden">
            <Logo />
          </div>

          <h1 className="text-2xl font-bold">
            Sign in
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Sign in with a one-time code sent to your registered email.
          </p>

          {error && (
            <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="mt-4 rounded-lg bg-secondary p-3 text-sm text-secondary-foreground">
              {success}
            </p>
          )}

          {step === 1 ? (

            /* Email / Mobile Step */
            <form className="mt-8 space-y-4" onSubmit={sendOtp}>

              <label className="block text-sm font-medium">
                Email or mobile

                <input
                  type="text"
                  className={`${inputClass} mt-1`}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Email address or mobile number"
                  autoComplete="username"
                  required
                />
              </label>

              <button
                type="submit"
                className={`${primaryBtn} w-full`}
                disabled={loading}
              >
                <Smartphone className="h-4 w-4" />
                {loading ? 'Sending code...' : 'Send sign-in code'}
              </button>

            </form>

          ) : (

            /* OTP Verification Step */
            <form className="mt-8 space-y-4" onSubmit={verify}>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                className={`${inputClass} text-center text-2xl tracking-[0.5em]`}
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, ''))
                }
                placeholder="••••••"
                autoComplete="one-time-code"
                required
              />

              <button
                type="submit"
                className={`${primaryBtn} w-full`}
                disabled={loading || otp.length !== 6}
              >
                <ShieldCheck className="h-4 w-4" />
                {loading ? 'Verifying...' : 'Verify & sign in'}
              </button>

              <button
                type="button"
                className="w-full text-sm font-medium text-primary disabled:cursor-not-allowed disabled:opacity-50"
                onClick={requestOTP}
                disabled={loading || resendSeconds > 0}
              >
                {resendSeconds > 0
                  ? `Resend code in ${resendSeconds}s`
                  : 'Resend sign-in code'}
              </button>

              <button
                type="button"
                className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border px-4 py-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={handleChange}
                disabled={loading}
              >
                Change email or mobile
              </button>

            </form>
          )}
          <div className="mt-6 text-center text-sm">
            <span className="text-muted-foreground">
              Don't have an account?
            </span>{' '}
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="font-semibold text-primary hover:underline"
            >
              Sign Up
            </button>
          </div>
          <p className="mt-6 text-xs text-muted-foreground">
            Login time, IP address and device are recorded for audit.
          </p>

          <div className="mt-10">
            <CopyrightFooter />
          </div>

        </div>
      </div>
    </div>
  )
}
