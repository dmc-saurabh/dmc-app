
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, UserPlus } from 'lucide-react'
import Logo from '../../components/common/Logo'
import CopyrightFooter from '../../components/common/CopyrightFooter'

const fieldClass =
  'mt-1 w-full rounded-lg border border-input bg-card px-3 py-2.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20'
const labelClass = 'grid gap-1 text-sm font-medium text-foreground'
const errorClass = 'text-xs font-medium text-red-600'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')

const initialFormData = {
  fullName: '',
  email: '',
  mobile: '',
  companyName: '',
  password: '',
  confirmPassword: '',
}

export default function Signup() {
  const navigate = useNavigate()

  const [formData, setFormData] = useState(initialFormData)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState('details')
  const [otp, setOtp] = useState('')
  const [resendSeconds, setResendSeconds] = useState(0)

  useEffect(() => {
    if (resendSeconds <= 0) return undefined

    const timer = window.setTimeout(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1))
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [resendSeconds])

  // Field validation
  const validateField = (name, value) => {
    const val = value.trim()

    switch (name) {
      case 'fullName':
        if (!val) return 'Full name is required.'
        if (val.length < 3) return 'Name must be at least 3 characters.'
        if (!/^[a-zA-Z\s.'-]+$/.test(val)) {
          return 'Please enter a valid name.'
        }
        return ''

      case 'email':
        if (!val) return 'Email address is required.'
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
          return 'Please enter a valid email address.'
        }
        return ''

      case 'mobile':
        if (!val) return 'Mobile number is required.'
        if (!/^[6-9]\d{9}$/.test(val)) {
          return 'Enter a valid 10-digit Indian mobile number.'
        }
        return ''

      case 'companyName':
        if (!val) return 'Company name is required.'
        if (val.length < 2) return 'Company name is too short.'
        return ''

      case 'password':
        if (!value) return 'Password is required.'
        if (value.length < 8) {
          return 'Password must be at least 8 characters.'
        }
        if (!/[A-Z]/.test(value)) {
          return 'Password must contain an uppercase letter.'
        }
        if (!/[a-z]/.test(value)) {
          return 'Password must contain a lowercase letter.'
        }
        if (!/[0-9]/.test(value)) {
          return 'Password must contain a number.'
        }
        return ''

      case 'confirmPassword':
        if (!value) return 'Please confirm your password.'
        if (value !== formData.password) {
          return 'Password and confirm password do not match.'
        }
        return ''

      default:
        return ''
    }
  }

  // Validate complete form
  const validateForm = () => {
    const newErrors = {}

    Object.entries(formData).forEach(([name, value]) => {
      const message = validateField(name, value)

      if (message) {
        newErrors[name] = message
      }
    })

    setErrors(newErrors)

    return Object.keys(newErrors).length === 0
  }

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target

    const updatedValue =
      name === 'mobile'
        ? value.replace(/\D/g, '').slice(0, 10)
        : value

    setFormData((prev) => ({
      ...prev,
      [name]: updatedValue,
    }))

    setError('')
    setSuccess('')

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: validateField(name, updatedValue),
      }))
    }

    if (name === 'password' && formData.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword:
          updatedValue === formData.confirmPassword
            ? ''
            : 'Password and confirm password do not match.',
      }))
    }
  }

  // Validate on blur
  const handleBlur = (e) => {
    const { name, value } = e.target

    setErrors((prev) => ({
      ...prev,
      [name]: validateField(name, value),
    }))
  }

  const requestSignupOTP = async () => {
    setError('')
    setSuccess('')

    try {
      setLoading(true)

      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim().toLowerCase(),
        mobile: formData.mobile.trim(),
        companyName: formData.companyName.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
      }

      const response = await fetch(`${API_BASE_URL}/auth/signup/request-otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const result = await response.json()

      if (!response.ok) {
        const requestError = new Error(
          result.message || 'Unable to send verification code.'
        )
        requestError.retryAfterSeconds = result.retryAfterSeconds
        throw requestError
      }

      setOtp('')
      setStep('verify')
      setSuccess('An OTP has been sent to your email. Please check your inbox.')
      setResendSeconds(result.retryAfterSeconds || 60)
    } catch (err) {
      setError(
        err.message || 'Unable to send verification code. Please try again.'
      )
      if (err.retryAfterSeconds) {
        setResendSeconds(err.retryAfterSeconds)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!validateForm()) return

    await requestSignupOTP()
  }

  const handleVerifyOTP = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code from your email.')
      return
    }

    try {
      setLoading(true)
      const response = await fetch(
        `${API_BASE_URL}/auth/signup/verify-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: formData.email.trim().toLowerCase(),
            otp,
          }),
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to verify your email.')
      }

      setSuccess(result.message || 'Email verified and account created.')
      setFormData(initialFormData)
      setErrors({})
      setOtp('')

      setTimeout(() => {
        navigate('/login', { replace: true })
      }, 1500)
    } catch (err) {
      setError(
        err.message || 'Unable to verify your email. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleResendOTP = async () => {
    if (resendSeconds > 0 || loading) return
    await requestSignupOTP()
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-[minmax(20rem,0.9fr)_1.1fr]">
      <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-gradient-to-br from-primary-deep to-brand p-10 text-white lg:flex xl:p-14">
        <div className="relative z-10 w-fit rounded-xl bg-white p-3">
          <Logo />
        </div>

        <div className="relative z-10 max-w-xl">
          <span className="text-xs font-semibold tracking-[0.2em] text-white/75">DMC BUSINESS PLATFORM</span>

          <h2 className="mt-5 text-4xl font-bold leading-tight xl:text-5xl">
            Everything your
            <br />
            team needs,
            <br />
            in one place.
          </h2>

          <p className="mt-5 max-w-md text-base leading-relaxed text-white/80">
            Create your account to access the DMC platform and manage your
            profile securely.
          </p>

          <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm">
            <ShieldCheck size={18} aria-hidden="true" />
            <span>Secure account setup</span>
          </div>
        </div>

        <div className="relative z-10 flex flex-col gap-1 text-xs text-white/70">
          <span>© DMC · Proprietary platform</span>
          <span>Intellectual property of DMC</span>
        </div>

        <div className="pointer-events-none absolute -bottom-28 -right-20 size-96 rounded-full border-[40px] border-white/5" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-10 -right-12 size-64 rounded-full border-[28px] border-white/5" aria-hidden="true" />
      </aside>

      <section className="flex flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-9">
          <div className="mb-6 lg:hidden">
            <Logo />
          </div>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft size={17} aria-hidden="true" />
            Back to Login
          </button>

          <div className="mb-7 flex items-center gap-4">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
              <UserPlus size={21} aria-hidden="true" />
            </div>

            <div>
              <span className="text-xs font-semibold tracking-widest text-primary">
                {step === 'details' ? 'GET STARTED' : 'EMAIL VERIFICATION'}
              </span>
              <h1 className="mt-1 text-2xl font-bold">
                {step === 'details' ? 'Create your account' : 'Verify your email'}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {step === 'details'
                  ? 'Enter your details to set up your DMC account.'
                  : `Enter the 6-digit code sent to ${formData.email}.`}
              </p>
            </div>
          </div>

          <form
            className={step === 'details' ? 'grid gap-4 sm:grid-cols-2' : 'grid gap-4'}
            onSubmit={step === 'details' ? handleSubmit : handleVerifyOTP}
            noValidate
          >
            {step === 'details' ? (
              <>
                <label className={labelClass}>
              <span>Full Name</span>

              <input
                type="text"
                name="fullName"
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="name"
                className={`${fieldClass} ${errors.fullName ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
                required
              />

              {errors.fullName && (
                <small className={errorClass}>{errors.fullName}</small>
              )}
                </label>

                <label className={labelClass}>
              <span>Email Address</span>

              <input
                type="email"
                name="email"
                placeholder="you@company.com"
                value={formData.email}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="email"
                className={`${fieldClass} ${errors.email ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
                required
              />

              {errors.email && (
                <small className={errorClass}>{errors.email}</small>
              )}
                </label>

                <label className={labelClass}>
              <span>Mobile Number</span>

              <input
                type="tel"
                name="mobile"
                maxLength={10}
                placeholder="10-digit mobile number"
                value={formData.mobile}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="tel"
                inputMode="numeric"
                className={`${fieldClass} ${errors.mobile ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
                required
              />

              {errors.mobile && (
                <small className={errorClass}>{errors.mobile}</small>
              )}
                </label>

                <label className={labelClass}>
              <span>Company Name</span>

              <input
                type="text"
                name="companyName"
                placeholder="Enter your company name"
                value={formData.companyName}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="organization"
                className={`${fieldClass} ${errors.companyName ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
                required
              />

              {errors.companyName && (
                <small className={errorClass}>{errors.companyName}</small>
              )}
                </label>

                <label className={labelClass}>
              <span>Password</span>

              <input
                type="password"
                name="password"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="new-password"
                className={`${fieldClass} ${errors.password ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
                required
              />

              <small className="text-xs text-muted-foreground">At least 8 characters, uppercase, lowercase and number.</small>

              {errors.password && (
                <small className={errorClass}>{errors.password}</small>
              )}
                </label>

                <label className={`${labelClass} sm:col-span-2`}>
              <span>Confirm Password</span>

              <input
                type="password"
                name="confirmPassword"
                placeholder="Re-enter your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete="new-password"
                className={`${fieldClass} ${errors.confirmPassword ? 'border-red-500 focus:border-red-500 focus:ring-red-100' : ''}`}
                required
              />

              {errors.confirmPassword && (
                <small className={errorClass}>
                  {errors.confirmPassword}
                </small>
              )}
                </label>
              </>
            ) : (
              <>
                <label className={labelClass}>
                  <span>Verification code</span>
                  <input
                    type="text"
                    name="otp"
                    value={otp}
                    onChange={(event) =>
                      setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    className={`${fieldClass} text-center text-xl tracking-[0.5em]`}
                    aria-label="6-digit email verification code"
                    required
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('details')
                      setOtp('')
                      setError('')
                      setSuccess('')
                    }}
                    className="font-medium text-muted-foreground hover:text-foreground"
                  >
                    Edit signup details
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOTP}
                    disabled={loading || resendSeconds > 0}
                    className="font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
                  >
                    {loading
                      ? 'Sending...'
                      : resendSeconds > 0
                        ? `Resend code in ${resendSeconds}s`
                        : 'Resend code'}
                  </button>
                </div>
              </>
            )}

            {error && (
              <p className={`rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 ${step === 'details' ? 'sm:col-span-2' : ''}`} role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className={`rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ${step === 'details' ? 'sm:col-span-2' : ''}`} role="status">
                {success}
              </p>
            )}

            <button
              type="submit"
              className={`inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-60 ${step === 'details' ? 'sm:col-span-2' : ''}`}
              disabled={loading}
            >
              {step === 'details' ? (
                <>
                  <UserPlus size={17} aria-hidden="true" />
                  {loading ? 'Sending verification code...' : 'Send verification code'}
                </>
              ) : (
                <>
                  <ShieldCheck size={17} aria-hidden="true" />
                  {loading ? 'Verifying...' : 'Verify email and create account'}
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('/login')}
            >
              <span className="font-semibold text-primary hover:underline">Log in</span>
            </button>
          </p>

          <div className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-foreground">
            <CopyrightFooter />
          </div>
        </div>

        <p className="mt-6 inline-flex items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck size={15} aria-hidden="true" />
          Your information is protected and kept confidential.
        </p>
      </section>
    </main>
  )
}
