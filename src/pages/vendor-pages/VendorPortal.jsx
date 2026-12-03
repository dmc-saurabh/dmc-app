import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import LogoutConfirmDialog from '../../components/common/LogoutConfirmDialog'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  Clock3,
  ContactRound,
  Files,
  Handshake,
  Landmark,
  LogOut,
  Ship,
  ClipboardCheck,
} from 'lucide-react'
import VendorAorfWizard from './VendorAorfWizard'
import {
  clearVendorSession,
  readVendorSession,
} from '../../config/vendorSession'
import { authenticatedFetch } from '../../config/authenticatedFetch'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')

const sectionTitles = [
  {
    number: 1,
    key: 'business',
    title: 'Business Profile',
    subtitle: 'Legal identity, entity type, vendor classification',
    icon: Building2,
  },
  {
    number: 2,
    key: 'address',
    title: 'Address & Contact Details',
    subtitle: 'Registered addresses and functional contacts',
    icon: ContactRound,
  },
  {
    number: 3,
    key: 'tax',
    title: 'Statutory & Tax Information',
    subtitle: 'PAN, GST, MSME or international tax details',
    icon: Landmark,
  },
  {
    number: 4,
    key: 'banking',
    title: 'Banking Information',
    subtitle: 'Beneficiary, bank accounts and payment details',
    icon: Banknote,
  },
  {
    number: 5,
    key: 'commercial',
    title: 'Commercial & Supply Information',
    subtitle: 'Products, services, payment and delivery terms',
    icon: Handshake,
  },
  {
    number: 6,
    key: 'import',
    title: 'Import & Logistics',
    subtitle: 'Conditional section for overseas goods suppliers',
    icon: Ship,
  },
  {
    number: 7,
    key: 'documents',
    title: 'Document Submission',
    subtitle: 'Dynamic statutory and supporting document checklist',
    icon: Files,
  },
  {
    number: 8,
    key: 'declarations',
    title: 'Declarations & Submission',
    subtitle: 'Corporate governance, consent where applicable and confirmation',
    icon: ClipboardCheck,
  },
]

async function readJson(response) {
  const result = await response.json().catch(() => null)
  if (!result || typeof result !== 'object') {
    throw new Error('The server returned an invalid response.')
  }
  if (!response.ok) {
    const error = new Error(result.message || 'Unable to load vendor requests.')
    error.status = response.status
    throw error
  }
  return result
}

function formatDate(date) {
  if (!date) return '—'
  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsedDate)
}

function getInvitationToken(invitationLink) {
  if (typeof invitationLink !== 'string') return ''
  const match = invitationLink.match(/\/invite\/([^/?#]+)/)
  return match?.[1] || ''
}

function StatusBadge({ status }) {
  const completed = ['Under Review', 'Completed', 'Vendor Created'].includes(status)
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
      completed
        ? 'bg-emerald-100 text-emerald-800'
        : status === 'Correction Required' || status === 'Expired'
          ? 'bg-amber-100 text-amber-900'
          : 'bg-primary/10 text-primary'
    }`}>
      {completed ? <Check size={13} /> : <Clock3 size={13} />}
      {status || 'In Process'}
    </span>
  )
}

export default function VendorPortal() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [session, setSession] = useState(readVendorSession)
  const [invitations, setInvitations] = useState(location.state?.invitations || [])
  const [loading, setLoading] = useState(Boolean(session))
  const [error, setError] = useState('')
  const [showWizard, setShowWizard] = useState(false)
  const [initialStep, setInitialStep] = useState(0)
  const [submissionComplete, setSubmissionComplete] = useState(false)
  const [submissionNotification, setSubmissionNotification] = useState(null)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)

  useEffect(() => {
    if (!session) {
      navigate('/vendor/login', { replace: true, state: { from: location } })
      return undefined
    }

    const controller = new AbortController()
    const loadInvitations = async () => {
      try {
        setLoading(true)
        const response = await authenticatedFetch(`${API_BASE_URL}/vendor/auth/invitations`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          signal: controller.signal,
        })
        const result = await readJson(response)
        if (!Array.isArray(result.invitations)) {
          throw new Error('The server returned an invalid invitation list.')
        }
        setInvitations(result.invitations)
      } catch (requestError) {
        if (requestError.name === 'AbortError') return
        if (
          requestError.status === 401 ||
          requestError.message?.toLowerCase().includes('vendor session')
        ) {
          clearVendorSession()
          setSession(null)
          navigate('/vendor/login', { replace: true, state: { from: location } })
          return
        }
        setError(requestError.message || 'Unable to load your requests.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadInvitations()
    return () => controller.abort()
  }, [location, navigate, session])

  const invitation = useMemo(
    () => invitations.find((item) => String(item.id) === id),
    [id, invitations]
  )

  const handleLogout = () => {
    setLogoutDialogOpen(true)
  }

  const confirmLogout = () => {
    setLogoutDialogOpen(false)
    clearVendorSession()
    setSession(null)
    navigate('/vendor/login', { replace: true })
  }

  const beginStep = (sectionNumber) => {
    const isDomestic = invitation?.template !== 'Overseas'
    const index = sectionNumber - 1 - (isDomestic && sectionNumber > 6 ? 1 : 0)
    setInitialStep(index)
    setShowWizard(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background p-4">
        <p className="rounded-xl border border-border bg-card px-5 py-4 text-sm text-muted-foreground" role="status">
          Loading your AORF requests…
        </p>
      </main>
    )
  }

  const vendor = session?.vendor
  const visibleSections = invitation?.template === 'Domestic'
    ? sectionTitles.filter((section) => section.key !== 'import')
    : sectionTitles

  return (
    <div className="aorf-portal min-h-screen">
      <header className="aorf-header text-primary-foreground shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/vendor" className="flex items-center gap-3">
            <img
              src="/dmc-logo-mark.png"
              alt=""
              className="size-10 rounded-full border border-white/40 bg-white p-1 object-contain"
            />
            <span>
              <strong className="block text-sm leading-tight">Dynamic Mavens Consultancy</strong>
              <span className="block text-xs text-white/80">
                {invitation?.template === 'Overseas'
                  ? 'International Vendor Registration'
                  : 'Vendor Registration'}
              </span>
            </span>
          </Link>
          <div className="flex items-center gap-3">
            {invitation && <StatusBadge status={invitation.status} />}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-3 py-2 text-xs font-medium hover:bg-white/10"
              aria-label={`Sign out ${vendor?.email || 'vendor account'}`}
            >
              <LogOut size={15} /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 sm:py-10">
        {error && (
          <p className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        {submissionComplete && (
          <section className={`mb-5 rounded-xl border p-4 ${
            submissionNotification?.status === 'failed'
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`} role={submissionNotification?.status === 'failed' ? 'alert' : 'status'}>
            <h2 className="font-semibold">Registration submitted successfully!</h2>
            <p className="mt-1 text-sm">Your details have been received by DMC and are under review.</p>
            {submissionNotification?.message && (
              <p className="mt-1 text-sm">{submissionNotification.message}</p>
            )}
          </section>
        )}

        {!id ? (
          <section className="mx-auto max-w-5xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Vendor portal
            </p>
            <h1 className="mt-2 text-2xl font-bold">Your AORF requests</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose a registration request to continue or review its status.
            </p>

            {invitations.length === 0 ? (
              <div className="mt-7 rounded-3xl border border-dashed border-border bg-card p-8 text-center">
                <h2 className="font-semibold">No AORF requests yet</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Requests sent to {vendor?.email} will appear here.
                </p>
              </div>
            ) : (
              <div className="mt-7 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card shadow-card">
                {invitations.map((item) => (
                  <Link
                    key={item.id}
                    to={`/vendor/${item.id}`}
                    className="group flex flex-wrap items-center justify-between gap-4 px-5 py-5 transition hover:bg-muted/50 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                        <Building2 size={20} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold uppercase tracking-wide text-primary">
                          {item.reference || 'Associate registration'}
                        </span>
                        <strong className="mt-1 block truncate text-sm font-semibold text-foreground">
                          {item.companyName}
                        </strong>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {item.template === 'Overseas' ? 'International' : 'Domestic'} · Link valid until {formatDate(item.expiresAt)}
                        </span>
                      </span>
                    </div>
                    <span className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
                      <StatusBadge status={item.status} />
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        {item.accessToken &&
                        ['Pending', 'In Process', 'OTP Verified', 'Correction Required'].includes(item.status)
                          ? 'Continue'
                          : 'View'}
                        <ArrowRight size={15} className="transition group-hover:translate-x-1" />
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        ) : !invitation ? (
          <section className="rounded-2xl border border-border bg-card p-7 text-center">
            <h1 className="text-xl font-semibold">Request not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This request is not assigned to the signed-in vendor account.
            </p>
            <Link to="/vendor" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">
              <ArrowLeft size={16} /> View all requests
            </Link>
          </section>
        ) : (
          <div className="mx-auto max-w-2xl">
            {invitations.length > 1 && (
              <Link to="/vendor" className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground">
                <ArrowLeft size={15} /> All requests
              </Link>
            )}

            <div className="mb-6 text-center">
              <p className="text-xs font-semibold tracking-[0.18em] text-primary">
                {invitation.reference || 'Associate Registration Request'}
              </p>
              <h1 className="mt-2 text-xl font-bold sm:text-2xl">
                Welcome, {invitation.contactName || vendor?.fullName || 'Vendor'}
              </h1>
              <p className="mx-auto mt-2 max-w-2xl text-xs leading-5 text-muted-foreground sm:text-sm">
                Register <strong className="text-foreground">{invitation.companyName}</strong> as an associate of Dynamic Mavens Consultancy.
                Complete the sections below — your progress saves automatically.
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground sm:text-xs">
                <Clock3 size={13} />
                Link valid until {formatDate(invitation.expiresAt)} (IST)
                {invitation.revision > 1 ? ` · Revision ${invitation.revision}` : ''}
              </p>
            </div>

            {invitation.status === 'Correction Required' && (
              <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 sm:text-sm">
                <strong className="block">Corrections requested by DMC</strong>
                <span className="mt-1 block">
                  {invitation.reviewNotes || 'Review the affected sections and resubmit your registration.'}
                </span>
              </div>
            )}

            <section className="mx-auto max-w-xl rounded-3xl border border-border bg-card px-4 shadow-card sm:px-6">
              {visibleSections.map((section) => {
                const Icon = section.icon
                return (
                  <button
                    key={section.key}
                    type="button"
                    disabled={!invitation.accessToken}
                    onClick={() => beginStep(section.number)}
                    className={`group flex w-full items-center gap-3 border-b border-border py-3.5 text-left last:border-0 sm:gap-4 sm:py-4 ${
                      invitation.accessToken ? 'hover:text-primary' : 'cursor-default'
                    }`}
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-xs font-bold text-primary-foreground sm:size-11 sm:text-sm">
                      {String(section.number).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block text-xs font-semibold sm:text-sm">
                        {section.title}
                      </strong>
                      <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground sm:text-xs">
                        {section.subtitle}
                      </span>
                    </span>
                    <Icon
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-muted-foreground transition group-hover:text-primary"
                    />
                    <span className="sr-only">Open section {section.number}</span>
                  </button>
                )
              })}
            </section>

            <div className="relative -mt-4 flex justify-center">
              <span className="grid size-9 place-items-center rounded-full border border-border bg-card text-foreground shadow-sm">
                <ArrowDown size={16} />
              </span>
            </div>

            <div className="mt-4 text-center">
              {invitation.accessToken ? (
                <button
                  type="button"
                  onClick={() => beginStep(1)}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-soft transition hover:bg-primary-deep"
                >
                  {invitation.status === 'Correction Required'
                    ? 'Review and correct registration'
                    : ['Under Review', 'Completed', 'Rejected', 'ERP Pending', 'ERP Failed', 'Vendor Created']
                      .includes(invitation.status)
                      ? 'View submitted registration'
                      : 'Start / continue registration'}
                  <ArrowRight size={15} />
                </button>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {invitation.status === 'Under Review'
                    ? 'Your submission is under review. Editing is locked.'
                    : `Your submission is ${invitation.status?.toLowerCase() || 'locked'}. Editing is locked.`}
                  {invitation.erpCode ? ` Vendor code: ${invitation.erpCode}.` : ''}
                </p>
              )}
            </div>

            {showWizard && invitation.accessToken && (
              <div className="mt-7">
                <button
                  type="button"
                  onClick={() => setShowWizard(false)}
                  className="mb-3 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft size={15} /> Registration overview
                </button>
                <VendorAorfWizard
                  key={invitation.id}
                  token={getInvitationToken(invitation.invitationLink)}
                  email={vendor?.email}
                  registrationToken={invitation.accessToken}
                  invitation={invitation}
                  initialStep={initialStep}
                  onComplete={(notification) => {
                    setSubmissionComplete(true)
                    setSubmissionNotification(notification || null)
                    setShowWizard(false)
                    setInvitations((previous) => previous.map((item) => (
                      item.id === invitation.id
                        ? { ...item, status: 'Under Review' }
                        : item
                    )))
                  }}
                />
              </div>
            )}
          </div>
        )}
      </main>
      <LogoutConfirmDialog
        open={logoutDialogOpen}
        accountLabel="vendor portal"
        onCancel={() => setLogoutDialogOpen(false)}
        onConfirm={confirmLogout}
      />
    </div>
  )
}
