
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronDown,
  Check,
  Download,
  Eye,
  FileText,
  Flag,
  ListFilter,
  RefreshCw,
  Search,
  Copy,
  X,
} from 'lucide-react'

import { validateVendorRegistration } from './validation'
import useToast from '../../../../../hooks/useToast'
import Select from '../../../../common/Select'
import DocumentPreview from '../../../../common/DocumentPreview'
import { authenticatedFetch } from '../../../../../config/authenticatedFetch'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')
const COUNTRIES_API_URL = 'https://countries.dev'
const reviewDraftStorageKey = 'dmc-aorf-review-drafts'
const minExpiryDate = formatShortDate(new Date())
const maxExpiryDate = new Date(
  Date.now() + 60 * 24 * 60 * 60 * 1000
).toISOString().slice(0, 10)
const requestInputClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm'
const submittedInvitationStatuses = new Set([
  'Under Review',
  'Completed',
  'ERP Pending',
  'ERP Failed',
  'Vendor Created',
])
const reviewListPageSize = 5
const verifiedInvitationStatuses = new Set([
  'ERP Pending',
  'ERP Failed',
  'Vendor Created',
])

const requestDocumentOptions = {
  Domestic: [
    { id: 'pan', name: 'PAN proof', mandatory: true },
    { id: 'gst_cert', name: 'GST registration certificate (REG-06)', conditional: true },
    { id: 'gst_nonreg', name: 'GST non-registration declaration', conditional: true },
    { id: 'cheque', name: 'Cancelled cheque or bank verification letter', mandatory: true },
    { id: 'addr', name: 'Business address proof', mandatory: true },
    { id: 'coi', name: 'Certificate of incorporation', conditional: true },
    { id: 'deed', name: 'Partnership deed', conditional: true },
    { id: 'prop', name: 'Proprietorship proof', conditional: true },
    { id: 'udyam', name: 'Udyam registration certificate', conditional: true },
    { id: 'msme_decl', name: 'MSME status declaration', mandatory: true },
    { id: 'rpd', name: 'Related-party declaration', mandatory: true },
    { id: 'tds', name: 'Lower / nil TDS certificate', conditional: true },
    { id: 'trade', name: 'Trade licence' },
    { id: 'agreement', name: 'Signed vendor agreement' },
    { id: 'fssai', name: 'FSSAI, BIS or other regulatory licences' },
  ],
  Overseas: [
    { id: 'brc', name: 'Business registration certificate', mandatory: true },
    { id: 'vat', name: 'VAT registration certificate', conditional: true },
    { id: 'addr', name: 'Registered business address proof', mandatory: true },
    { id: 'bank', name: 'Bank account confirmation letter', mandatory: true },
    { id: 'trc', name: 'Tax Residency Certificate', conditional: true },
    { id: 'form10f', name: 'Tax residency information form (10F)', conditional: true },
    { id: 'nope', name: 'No Permanent Establishment declaration', conditional: true },
    { id: 'rpd', name: 'Related-party declaration', mandatory: true },
    { id: 'export', name: 'Export licence' },
    { id: 'agreement', name: 'Signed supplier agreement' },
  ],
}

function isDocumentRequiredForInvite(invite, documentId) {
  const data = invite.details || {}
  if (invite.selectedDocs.includes(documentId)) return true

  if (invite.template === 'Domestic') {
    if (['pan', 'cheque', 'addr', 'msme_decl', 'rpd'].includes(documentId)) return true
    if (documentId === (data.gstRegistered === 'Yes' ? 'gst_cert' : 'gst_nonreg')) return true
    if (
      ['Private Limited Company', 'Public Limited Company', 'Company', 'LLP'].includes(data.entityType) &&
      documentId === 'coi'
    ) return true
    if (data.entityType === 'Partnership' && documentId === 'deed') return true
    if (data.entityType === 'Proprietorship' && documentId === 'prop') return true
    if (data.msmeRegistered === 'Yes' && documentId === 'udyam') return true
    if (data.lowerTds === 'Yes' && documentId === 'tds') return true
  } else {
    if (['brc', 'addr', 'bank', 'rpd'].includes(documentId)) return true
    if (data.vatRegistered === 'Yes' && documentId === 'vat') return true
    if (data.treatyClaim === 'Yes' && ['trc', 'form10f'].includes(documentId)) return true
    if (data.noPermanentEstablishment === 'Yes' && documentId === 'nope') return true
    if (['Goods', 'Both'].includes(data.supplyType) && documentId === 'export') return true
  }

  return false
}

async function readApiResponse(response) {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new Error('The backend returned a non-JSON response. Check that the API URL is correct.')
  }
  return response.json()
}

// Format Date
function formatDate(date) {
  if (!date) return '-'

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return '-'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(parsedDate)
}

function formatShortDate(date) {
  if (!date) return '—'

  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return '—'

  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsedDate)
}

function getDefaultExpiryDate() {
  const date = new Date()
  date.setDate(date.getDate() + 14)

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))

  return `${values.year}-${values.month}-${values.day}`
}

function normalizeLocationValue(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(state|province|region|territory) of\s+/i, '')
    .trim()
    .toLowerCase()
}

function AddressConsistencyAlert({ details }) {
  const countryName = String(details.country || '').trim()
  const postalCode = String(details.postalCode || '').trim()
  const registeredAddress = String(details.registeredAddress || '').trim()
  const city = String(details.city || '').trim()
  const stateRegion = String(details.stateRegion || '').trim()
  const phoneCountryCode = String(details.countryCode || '').replace(/\D/g, '')
  const lookupKey = [
    countryName,
    postalCode,
    registeredAddress,
    city,
    stateRegion,
    phoneCountryCode,
  ].join('|')
  const [verification, setVerification] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    const verifyAddress = async () => {
      if (!countryName || !postalCode) {
        setVerification({
          key: lookupKey,
          status: 'warning',
          message: 'Country or postal code is missing, so the address could not be verified.',
        })
        return
      }

      setVerification({
        key: lookupKey,
        status: 'loading',
        message: 'Checking the submitted address against the postal code…',
      })

      try {
        const countriesResponse = await fetch(
          `${COUNTRIES_API_URL}/countries?fields=name,alpha2Code,callingCodes&limit=300`,
          { signal: controller.signal }
        )
        if (controller.signal.aborted) return
        if (!countriesResponse.ok) {
          throw new Error('Country information could not be loaded.')
        }
        const countryList = await countriesResponse.json()
        if (!Array.isArray(countryList)) {
          throw new Error('Country information was returned in an invalid format.')
        }
        const country = countryList.find(
          (item) => normalizeLocationValue(item.name) === normalizeLocationValue(countryName)
        )
        if (!country?.alpha2Code) {
          throw new Error(`Could not match "${countryName}" to a supported country.`)
        }

        const postalResponse = await fetch(
          `${COUNTRIES_API_URL}/postal/${country.alpha2Code}/${encodeURIComponent(postalCode)}`,
          { signal: controller.signal }
        )
        if (controller.signal.aborted) return
        if (postalResponse.status === 404) {
          setVerification({
            key: lookupKey,
            status: 'warning',
            message: `Postal code ${postalCode} was not found for ${countryName}. Verify the submitted address before approval.`,
          })
          return
        }
        if (!postalResponse.ok) {
          throw new Error('Postal-code verification is currently unavailable.')
        }
        const places = await postalResponse.json()
        if (!Array.isArray(places) || places.length === 0) {
          setVerification({
            key: lookupKey,
            status: 'warning',
            message: `No location was found for postal code ${postalCode} in ${countryName}. Verify the submitted address before approval.`,
          })
          return
        }
        if (controller.signal.aborted) return

        const expectedCities = places
          .map((place) => String(place.placeName || '').trim())
          .filter(Boolean)
        const expectedRegions = places
          .map((place) => String(place.admin1?.name || '').trim())
          .filter(Boolean)
        const expectedLocations = [...new Set(
          places
            .map((place) => [place.placeName, place.admin1?.name].filter(Boolean).join(', '))
            .filter(Boolean)
        )]
        const warnings = []

        if (!registeredAddress) {
          warnings.push('Registered address is missing.')
        }
        if (!city) {
          warnings.push('City is missing.')
        } else if (!expectedCities.some(
          (expectedCity) => normalizeLocationValue(expectedCity) === normalizeLocationValue(city)
        )) {
          warnings.push(`Submitted city "${city}" does not match the postal-code location.`)
        }

        if (!stateRegion) {
          warnings.push('State / region is missing.')
        } else if (!expectedRegions.some(
          (expectedRegion) => normalizeLocationValue(expectedRegion) === normalizeLocationValue(stateRegion)
        )) {
          warnings.push(`Submitted state / region "${stateRegion}" does not match the postal-code location.`)
        }
        if (
          city &&
          stateRegion &&
          expectedCities.some(
            (expectedCity) => normalizeLocationValue(expectedCity) === normalizeLocationValue(city)
          ) &&
          expectedRegions.some(
            (expectedRegion) => normalizeLocationValue(expectedRegion) === normalizeLocationValue(stateRegion)
          ) &&
          !places.some((place) =>
            normalizeLocationValue(place.placeName) === normalizeLocationValue(city) &&
            normalizeLocationValue(place.admin1?.name) === normalizeLocationValue(stateRegion)
          )
        ) {
          warnings.push('Submitted city and state / region do not appear together for this postal code.')
        }

        const countryCallingCodes = Array.isArray(country.callingCodes)
          ? country.callingCodes.map((code) => String(code).replace(/\D/g, ''))
          : []
        if (
          phoneCountryCode &&
          countryCallingCodes.length > 0 &&
          !countryCallingCodes.includes(phoneCountryCode)
        ) {
          warnings.push(
            `Phone country code +${phoneCountryCode} differs from ${countryName}'s calling code; confirm the contact number is based elsewhere.`
          )
        }

        const locationSummary = expectedLocations.slice(0, 3).join(' / ')
        setVerification({
          key: lookupKey,
          status: warnings.length ? 'warning' : 'success',
          message: warnings.length
            ? `${warnings.join(' ')} Postal-code lookup indicates: ${locationSummary || 'location details unavailable'}.`
            : `Postal code matches the submitted city and state / region: ${locationSummary}.`,
        })
      } catch (error) {
        if (!controller.signal.aborted) {
          setVerification({
            key: lookupKey,
            status: 'error',
            message: `Address consistency could not be checked: ${error.message || 'postal lookup failed.'}`,
          })
        }
      }
    }

    verifyAddress()
    return () => controller.abort()
  }, [countryName, lookupKey, postalCode, registeredAddress, city, stateRegion, phoneCountryCode])

  const result = verification?.key === lookupKey
    ? verification
    : { status: 'loading', message: 'Checking the submitted address against the postal code…' }
  const isSuccess = result.status === 'success'
  const isLoading = result.status === 'loading'

  return (
    <div
      className={`mb-4 rounded-xl border p-3 text-sm ${
        isSuccess
          ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
          : isLoading
            ? 'border-border bg-muted/40 text-muted-foreground'
            : 'border-amber-300 bg-amber-50 text-amber-950'
      }`}
      role={isSuccess || isLoading ? 'status' : 'alert'}
    >
      <strong className="block text-xs font-bold uppercase tracking-wide">
        Address &amp; contact consistency
      </strong>
      <p className="mt-1">{result.message}</p>
    </div>
  )
}

// Get Document URL
function getDocumentUrl(document) {
  const rawUrl =
    typeof document === 'string'
      ? document
      : document?.url ||
        document?.downloadUrl ||
        document?.fileUrl ||
        document?.path ||
        document?.location ||
        document?.href

  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return ''
  }

  try {
    const apiOrigin = new URL(
      API_BASE_URL,
      window.location.origin
    ).origin

    const url = new URL(rawUrl.trim(), `${apiOrigin}/`)

    if (!['http:', 'https:'].includes(url.protocol)) {
      return ''
    }

    return url.href
  } catch {
    return ''
  }
}

// Get Invitation Documents
function getInvitationDocuments(invitation) {
  const source = invitation.documents || {}

  const labels = {
    registrationPdf: 'Registration PDF',
    gstCertificate: 'GST Certificate',
    panCard: 'PAN Card',
    cancelledCheque: 'Cancelled Cheque',
    requestDoc_pan: 'PAN proof',
    requestDoc_gst_cert: 'GST registration certificate',
    requestDoc_gst_nonreg: 'GST non-registration declaration',
    requestDoc_cheque: 'Cancelled cheque / bank verification',
    requestDoc_addr: 'Business address proof',
    requestDoc_coi: 'Certificate of incorporation',
    requestDoc_deed: 'Partnership deed',
    requestDoc_prop: 'Proprietorship proof',
    requestDoc_udyam: 'Udyam registration certificate',
    requestDoc_msme_decl: 'MSME status declaration',
    requestDoc_rpd: 'Related-party declaration',
    requestDoc_tds: 'Lower / nil TDS certificate',
    requestDoc_trade: 'Trade licence',
    requestDoc_agreement: 'Signed supplier agreement',
    requestDoc_fssai: 'Regulatory licences',
    requestDoc_brc: 'Business registration certificate',
    requestDoc_vat: 'VAT registration certificate',
    requestDoc_bank: 'Bank account confirmation',
    requestDoc_trc: 'Tax Residency Certificate',
    requestDoc_form10f: 'Tax residency information form (10F)',
    requestDoc_nope: 'No Permanent Establishment declaration',
    requestDoc_export: 'Export licence',
  }

  return Object.entries(source)
    .map(([key, document]) => {
      const metadata =
        typeof document === 'object' && document !== null
          ? document
          : {}

      const url = getDocumentUrl(document)

      const fileName =
        metadata.originalName ||
        metadata.filename ||
        metadata.fileName ||
        metadata.name ||
        ''

      return {
        id: key,
        label: labels[key] || key,
        fileName: fileName || labels[key] || key,
        url,
        contentType:
          metadata.mimeType ||
          metadata.mimetype ||
          metadata.type ||
          '',
      }
    })
    .filter((document) => document.url)
}

// Flatten Registration Data
function formatFieldLabel(label) {
  return String(label)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
    .replace(/\bGstin\b/g, 'GSTIN')
    .replace(/\bGst\b/g, 'GST')
    .replace(/\bPan\b/g, 'PAN')
    .replace(/\bIfsc\b/g, 'IFSC')
    .replace(/\bTds\b/g, 'TDS')
    .replace(/\bId\b/g, 'ID')
    .replace(/\bPin\b/g, 'PIN')
}

function flattenRegistrationData(data, prefix = '') {
  if (Array.isArray(data)) {
    if (data.length === 0) {
      return [
        {
          label: formatFieldLabel(prefix || 'Registration data'),
          fieldKey: prefix,
          value: '-',
        },
      ]
    }

    return data.flatMap((value, index) =>
      flattenRegistrationData(
        value,
        `${prefix}[${index + 1}]`
      )
    )
  }

  if (data && typeof data === 'object') {
    const entries = Object.entries(data)

    if (entries.length === 0) {
      return [
        {
          label: formatFieldLabel(prefix || 'Registration data'),
          fieldKey: prefix,
          value: '-',
        },
      ]
    }

    return entries.flatMap(([key, value]) =>
      flattenRegistrationData(
        value,
        prefix ? `${prefix} / ${key}` : key
      )
    )
  }

  return [
    {
      label: formatFieldLabel(prefix || 'Registration data'),
      fieldKey: prefix,
      value:
        data === null || data === undefined || data === ''
          ? '-'
          : String(data),
    },
  ]
}

// Download Registration PDF
async function downloadRegistration(invite) {
  const { jsPDF } = await import('jspdf')

  const pdf = new jsPDF({
    unit: 'mm',
    format: 'a4',
  })

  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()

  const margin = 16
  const contentWidth = pageWidth - margin * 2
  const labelWidth = 56
  const valueWidth = contentWidth - labelWidth

  let y = margin
  let rowIndex = 0

  const addPage = () => {
    pdf.addPage()

    y = margin

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setTextColor(8, 92, 89)

    pdf.text(
      'Vendor registration details',
      margin,
      y
    )

    y += 9
  }

  const addSection = (title) => {
    if (y + 12 > pageHeight - margin) {
      addPage()
    }

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(11)
    pdf.setTextColor(24, 55, 70)

    pdf.text(title, margin, y + 4)

    y += 8
  }

  const addRow = (label, value) => {
    const labelLines = pdf.splitTextToSize(
      String(label),
      labelWidth - 8
    )

    const valueLines = pdf.splitTextToSize(
      String(value ?? '-'),
      valueWidth - 8
    )

    const lineCount = Math.max(
      labelLines.length,
      valueLines.length
    )

    let lineIndex = 0

    while (lineIndex < lineCount) {
      if (pageHeight - margin - y < 10) {
        addPage()
      }

      const availableLines = Math.max(
        1,
        Math.floor((pageHeight - margin - y - 5) / 5)
      )

      const chunkSize = Math.min(
        availableLines,
        lineCount - lineIndex
      )

      const rowHeight = chunkSize * 5 + 5

      pdf.setFillColor(
        rowIndex % 2 === 0 ? 246 : 255,
        250,
        249
      )

      pdf.setDrawColor(220, 232, 231)

      pdf.roundedRect(
        margin,
        y,
        contentWidth,
        rowHeight,
        1.5,
        1.5,
        'FD'
      )

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9)
      pdf.setTextColor(82, 107, 120)

      const labelChunk = labelLines.slice(
        lineIndex,
        lineIndex + chunkSize
      )

      if (labelChunk.length > 0) {
        pdf.text(
          labelChunk,
          margin + 4,
          y + 5
        )
      }

      pdf.setFont('helvetica', 'normal')
      pdf.setTextColor(7, 52, 56)

      const valueChunk = valueLines.slice(
        lineIndex,
        lineIndex + chunkSize
      )

      if (valueChunk.length > 0) {
        pdf.text(
          valueChunk,
          margin + labelWidth + 4,
          y + 5
        )
      }

      y += rowHeight + 2
      lineIndex += chunkSize

      if (lineIndex < lineCount) {
        addPage()
      }
    }

    rowIndex += 1
  }

  // PDF Header
  pdf.setFillColor(230, 246, 243)

  pdf.roundedRect(
    margin,
    y,
    contentWidth,
    28,
    2,
    2,
    'F'
  )

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(17)
  pdf.setTextColor(7, 52, 56)

  pdf.text(
    'Vendor Registration',
    margin + 6,
    y + 9
  )

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(10)
  pdf.setTextColor(49, 84, 89)

  pdf.text(
    String(invite.company || 'Vendor'),
    margin + 6,
    y + 16
  )

  pdf.text(
    String(invite.email || ''),
    margin + 6,
    y + 22
  )

  y += 35

  // Invitation Details
  addSection('Invitation')

  ;[
    ['Invitation ID', invite.id],
    ['Company', invite.company],
    ['Email', invite.email],
    ['Issued', invite.issued],
    ['Expires', invite.expires],
    ['Status', invite.status],
  ].forEach(([label, value]) => {
    addRow(label, value || '-')
  })

  // Registration Details
  addSection('Registration data')

  flattenRegistrationData(invite.details).forEach(
    ({ label, value }) => {
      addRow(label, value)
    }
  )

  // Footer
  const totalPages = pdf.getNumberOfPages()

  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page)

    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(113, 136, 138)

    pdf.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - margin,
      pageHeight - 8,
      {
        align: 'right',
      }
    )
  }

  const fileName = `${invite.company || 'vendor'}-registration`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  pdf.save(
    `${fileName || 'vendor-registration'}.pdf`
  )
}

// Main Component
export default function VendorRegistration() {
  // Dashboard Outlet Context
  const { inviteOpen, setInviteOpen, user } = useOutletContext()
  const navigate = useNavigate()
  const { inviteId } = useParams()
  const toast = useToast()
  const accessToken = user?.accessToken || ''
  const canManageAllInvites = ['admin', 'creater'].includes(user?.role)
  const canReviewInvitation = (invite) => {
    const senderId = invite?.senderRecord?.id ||
      invite?.senderUserId?._id ||
      invite?.senderUserId
    return canManageAllInvites ||
      String(senderId || '') === String(user?.id || user?._id || '')
  }

  // States
  const [invites, setInvites] = useState([])

  const [contactName, setContactName] = useState('')
  const [company, setCompany] = useState('')
  const [email, setEmail] = useState('')
  const [emailLookup, setEmailLookup] = useState({
    status: 'idle',
    invitation: null,
    invitationLink: '',
    message: '',
  })
  const [template, setTemplate] = useState('')
  const [selectedDocs, setSelectedDocs] = useState([])
  const [expiresOn, setExpiresOn] = useState(getDefaultExpiryDate)
  const [reviewExpiresOn, setReviewExpiresOn] = useState(getDefaultExpiryDate)

  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [fetchError, setFetchError] = useState('')
  const [downloadError, setDownloadError] = useState('')

  const [viewingDocument, setViewingDocument] = useState(null)
  const [filterMenuOpen, setFilterMenuOpen] = useState(false)
  const filterDropdownRef = useRef(null)
  const invitationRequestRef = useRef({ id: 0, controller: null })
  const searchInputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [activeFilter, setActiveFilter] = useState('In Process + Under Review')
  const [inviteLinks, setInviteLinks] = useState({})
  const [reviewNotes, setReviewNotes] = useState('')
  const [visibleHistoryCounts, setVisibleHistoryCounts] = useState({})
  const [visibleCorrectionCounts, setVisibleCorrectionCounts] = useState({})
  const [visibleDraftFlagCounts, setVisibleDraftFlagCounts] = useState({})
  const [zohoApprovalState, setZohoApprovalState] = useState(null)
  const zohoApprovalTimer = useRef(null)
  const [correctionFlagState, setCorrectionFlagState] = useState({
    inviteId: null,
    flags: [],
  })
  const [editingCorrectionField, setEditingCorrectionField] = useState(null)
  const [erpCode, setErpCode] = useState('')
  const [reviewChecks, setReviewChecks] = useState({
    bankDetails: false,
    taxIdentifiers: false,
    duplicateCheck: false,
  })

  useEffect(() => () => {
    if (zohoApprovalTimer.current) {
      window.clearTimeout(zohoApprovalTimer.current)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const normalizedEmail = email.trim().toLowerCase()
    if (
      !inviteOpen ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
      return undefined
    }

    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      setEmailLookup({
        status: 'checking',
        invitation: null,
        invitationLink: '',
        message: '',
      })

      try {
        const response = await authenticatedFetch(
          `${API_BASE_URL}/invitations/check-email?email=${encodeURIComponent(normalizedEmail)}`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
            signal: controller.signal,
          }
        )
        const result = await readApiResponse(response)
        if (!response.ok) {
          throw new Error(result.message || 'Unable to check this vendor email.')
        }

        setEmailLookup({
          status: result.exists ? 'existing' : 'available',
          invitation: result.invitation || null,
          invitationLink: result.invitationLink || '',
          message: '',
        })
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('Invitation email check error:', error)
          setEmailLookup({
            status: 'error',
            invitation: null,
            invitationLink: '',
            message: error.message || 'Unable to check this vendor email.',
          })
        }
      }
    }, 350)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [accessToken, email, inviteOpen])

  useEffect(() => {
    if (mobileSearchOpen) searchInputRef.current?.focus()
  }, [mobileSearchOpen])

  useEffect(() => {
    if (!filterMenuOpen) return undefined

    const closeOnOutsideClick = (event) => {
      if (!filterDropdownRef.current?.contains(event.target)) {
        setFilterMenuOpen(false)
      }
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setFilterMenuOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [filterMenuOpen])

  const [loading, setLoading] = useState(false)
  const [fetchLoading, setFetchLoading] = useState(true)

  const activeInvite = inviteId
    ? invites.find((invite) => invite.id === inviteId)
    : null
  const existingInvite = emailLookup.invitation
  const existingInviteMessage = verifiedInvitationStatuses.has(existingInvite?.status)
    ? "This vendor's registration has been submitted and its details have passed verification."
    : submittedInvitationStatuses.has(existingInvite?.status)
      ? 'This vendor has already submitted the registration form. It is awaiting review.'
      : existingInvite?.status === 'Rejected'
        ? 'A previous request for this email was rejected. Open the existing request to review its history.'
        : 'An invitation already exists for this email. Reuse its link, or open the request to resend it or extend the expiry date.'
  const correctionFlags = correctionFlagState.inviteId === activeInvite?.id
    ? correctionFlagState.flags
    : []
  const canResendForCorrection = correctionFlags.length > 0
    ? correctionFlags.every((flag) => flag.comment.trim())
    : Boolean(reviewNotes.trim())
  const setCorrectionFlags = (update) => {
    const currentInviteId = activeInvite?.id || null
    setCorrectionFlagState((current) => {
      const currentFlags = current.inviteId === currentInviteId ? current.flags : []
      return {
        inviteId: currentInviteId,
        flags: typeof update === 'function' ? update(currentFlags) : update,
      }
    })
  }

  useEffect(() => {
    if (!correctionFlagState.inviteId) return

    try {
      const drafts = JSON.parse(
        localStorage.getItem(reviewDraftStorageKey) || '{}'
      )
      if (!drafts || typeof drafts !== 'object' || Array.isArray(drafts)) {
        throw new Error('Saved review flags have an invalid format.')
      }
      if (correctionFlagState.flags.length) {
        drafts[correctionFlagState.inviteId] = correctionFlagState.flags
      } else {
        delete drafts[correctionFlagState.inviteId]
      }
      if (Object.keys(drafts).length) {
        localStorage.setItem(reviewDraftStorageKey, JSON.stringify(drafts))
      } else {
        localStorage.removeItem(reviewDraftStorageKey)
      }
    } catch (error) {
      console.error('Unable to save review flags:', error)
      toast('Review flags could not be saved in this browser.', 'error')
    }
  }, [correctionFlagState, toast])

  // Fetch Invitations API
  const fetchInvitations = useCallback(async (
    showToast = false,
    searchValue = debouncedQuery
  ) => {
    invitationRequestRef.current.controller?.abort()
    const requestId = invitationRequestRef.current.id + 1
    const controller = new AbortController()
    invitationRequestRef.current = { id: requestId, controller }

    try {
      setFetchLoading(true)
      setFetchError('')

      const searchParams = new URLSearchParams()
      if (searchValue) searchParams.set('search', searchValue)
      const searchQuery = searchParams.toString()
      const response = await authenticatedFetch(
        `${API_BASE_URL}/invitations${searchQuery ? `?${searchQuery}` : ''}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          signal: controller.signal,
        }
      )

      const result = await readApiResponse(response)
      if (requestId !== invitationRequestRef.current.id) return

      if (!response.ok) {
        throw new Error(
          result.message || 'Unable to fetch invitations'
        )
      }

      if (!Array.isArray(result.invitations)) {
        throw new Error('Invalid invitation API response')
      }

      const formattedData = result.invitations.map(
        (invitation, index) => ({
          id: invitation._id,
          reference: invitation.reference || `ARF-${String(index + 1).padStart(6, '0')}`,
          contactName: invitation.contactName || '',
          email: invitation.email || '-',
          company: invitation.companyName || '-',
          template: invitation.template || 'Domestic',
          selectedDocs: Array.isArray(invitation.selectedDocs)
            ? invitation.selectedDocs
            : [],
          sender: invitation.sender?.fullName || invitation.senderName || '—',
          senderRecord: invitation.sender || null,
          vendorRecord: invitation.vendor || null,
          reviewer: invitation.reviewerName || '—',
          issued: formatShortDate(invitation.createdAt),
          expires: formatShortDate(invitation.expiresAt),
          status: invitation.status === 'Pending'
            ? 'In Process'
            : invitation.status === 'OTP Verified'
              ? 'In Process'
              : invitation.status === 'Completed'
                ? 'Under Review'
                : invitation.status || 'In Process',
          erpCode: invitation.erpCode || '—',
          reviewNotes: invitation.reviewNotes || '',
          history: invitation.history || [],
          revision: invitation.revision || 1,
          invitationLink: invitation.invitationLink || '',
          details: invitation.registrationData || {},
          steps: invitation.registrationSteps || [],
          corrections: invitation.corrections || [],
          documents: getInvitationDocuments(invitation),
        })
      )

      if (inviteId && formattedData.some((invite) => invite.id === inviteId)) {
        try {
          const drafts = JSON.parse(
            localStorage.getItem(reviewDraftStorageKey) || '{}'
          )
          const flags = drafts &&
            typeof drafts === 'object' &&
            !Array.isArray(drafts) &&
            Array.isArray(drafts[inviteId])
            ? drafts[inviteId].filter((flag) =>
                flag &&
                typeof flag.fieldKey === 'string' &&
                typeof flag.label === 'string' &&
                typeof flag.comment === 'string'
              )
            : []
          setCorrectionFlagState({ inviteId, flags })
        } catch (error) {
          console.error('Unable to load saved review flags:', error)
          setApiError('Saved review flags could not be loaded from this browser.')
          setCorrectionFlagState({ inviteId, flags: [] })
        }
      }

      setInvites(formattedData)
      setInviteLinks((current) => Object.fromEntries([
        ...Object.entries(current).filter(([id]) =>
          formattedData.some((invite) => invite.id === id)
        ),
        ...formattedData
          .filter((invite) => invite.invitationLink)
          .map((invite) => [invite.id, invite.invitationLink]),
      ]))
      if (showToast) toast('Associate requests refreshed.', 'success')
    } catch (error) {
      if (
        error.name === 'AbortError' ||
        requestId !== invitationRequestRef.current.id
      ) return
      console.error('Fetch Invitations Error:', error)

      setFetchError(
        error.message || 'Unable to fetch invitations'
      )
    } finally {
      if (requestId === invitationRequestRef.current.id) {
        invitationRequestRef.current = { id: requestId, controller: null }
        setFetchLoading(false)
      }
    }
  }, [accessToken, debouncedQuery, inviteId, toast])

  // Initial API Call
  useEffect(() => {
    fetchInvitations()
    return () => {
      const request = invitationRequestRef.current
      request.controller?.abort()
      invitationRequestRef.current = {
        id: request.id + 1,
        controller: null,
      }
    }
  }, [fetchInvitations])

  // Close Modal
  const closeDialog = () => {
    setInviteOpen(false)

    setDownloadError('')
    setViewingDocument(null)

    setContactName('')
    setCompany('')
    setEmail('')
    setEmailLookup({
      status: 'idle',
      invitation: null,
      invitationLink: '',
      message: '',
    })
    setTemplate('')
    setSelectedDocs([])
    setExpiresOn(getDefaultExpiryDate())

    setErrors({})
    setApiError('')
    setReviewNotes('')
    setCorrectionFlags([])
    setEditingCorrectionField(null)
    setErpCode('')
    setReviewChecks({
      bankDetails: false,
      taxIdentifiers: false,
      duplicateCheck: false,
    })
  }

  // Create Vendor Invitation API
  const createInvite = async (event) => {
    event.preventDefault()

    setApiError('')

    // Frontend Validation
    const validationErrors = validateVendorRegistration({
      contactName,
      company,
      email,
      template,
      expiresOn,
      maxExpiryDate,
    })

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    if (emailLookup.status === 'checking') {
      setApiError('Please wait while we check whether this email already has an invitation.')
      return
    }

    if (emailLookup.status === 'existing') {
      setApiError('An invitation already exists for this email. Use the existing request below.')
      return
    }

    try {
      setLoading(true)

      const response = await authenticatedFetch(
        `${API_BASE_URL}/invitations`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            contactName: contactName.trim(),
            companyName: company.trim(),
            email: email.trim().toLowerCase(),
            template,
            selectedDocs,
            expiresOn,
          }),
        }
      )

      const result = await readApiResponse(response)

      if (!response.ok) {
        if (
          response.status === 409 &&
          result.code === 'INVITATION_ALREADY_EXISTS'
        ) {
          if (!result.invitation) {
            setApiError(
              result.message ||
                'A vendor invitation already exists for this email.'
            )
          }
          setEmailLookup({
            status: 'existing',
            invitation: result.invitation || null,
            invitationLink: result.invitationLink || '',
            message: '',
          })
          return
        }
        throw new Error(
          result.message || 'Unable to send invitation'
        )
      }

      // Refresh invitation list
      await fetchInvitations()
      if (result.invitation?.id && result.invitationLink) {
        setInviteLinks((current) => ({
          ...current,
          [result.invitation.id]: result.invitationLink,
        }))
      }
      toast(result.message || 'Associate invitation sent successfully.', 'success')

      // Reset Form
      setContactName('')
      setCompany('')
      setEmail('')
      setEmailLookup({
        status: 'idle',
        invitation: null,
        invitationLink: '',
        message: '',
      })
      setTemplate('')
      setSelectedDocs([])
      setExpiresOn(getDefaultExpiryDate())
      setErrors({})

      // Close Modal
      setInviteOpen(false)
    } catch (error) {
      console.error('Invitation API Error:', error)

      setApiError(
        error.message || 'Something went wrong. Please try again.'
      )
      toast(error.message || 'Unable to send the invitation.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const updateReview = async (action) => {
    if (!activeInvite) return

    setApiError('')
    setLoading(true)
    if (action === 'approve') {
      if (zohoApprovalTimer.current) {
        window.clearTimeout(zohoApprovalTimer.current)
      }
      setZohoApprovalState({ status: 'sending' })
    }

    try {
      const response = await authenticatedFetch(
        `${API_BASE_URL}/invitations/${activeInvite.id}/review`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            action,
            notes: reviewNotes,
            erpCode,
            expiresOn: reviewExpiresOn,
            checks: reviewChecks,
            corrections: correctionFlags,
          }),
        }
      )

      const result = await readApiResponse(response)
      if (!response.ok) {
        throw new Error(result.message || 'Unable to update associate request.')
      }

      if (result.invitationLink) {
        setInviteLinks((current) => ({
          ...current,
          [activeInvite.id]: result.invitationLink,
        }))
      }
      if (action === 'correction') setCorrectionFlags([])
      setReviewNotes('')
      setErpCode('')
      setReviewChecks({
        bankDetails: false,
        taxIdentifiers: false,
        duplicateCheck: false,
      })
      await fetchInvitations()
      if (action === 'approve') {
        setZohoApprovalState({ status: 'success' })
        zohoApprovalTimer.current = window.setTimeout(
          () => setZohoApprovalState(null),
          2200
        )
      } else {
        toast(result.message || 'Associate request updated.', 'success')
      }
    } catch (error) {
      console.error('Associate request update error:', error)
      if (action === 'approve') {
        setZohoApprovalState({
          status: 'error',
          message: error.message || 'Unable to share vendor details with Zoho Books.',
        })
      } else {
        setApiError(error.message || 'Unable to update associate request.')
        toast(error.message || 'Unable to update associate request.', 'error')
      }
    } finally {
      setLoading(false)
    }
  }

  const copyInvitationLink = async (invite) => {
    const link = inviteLinks[invite.id]
    if (!link) {
      toast('This link is not available in this browser session.', 'error')
      return
    }

    try {
      await navigator.clipboard.writeText(link)
      toast('Vendor link copied to clipboard.', 'success')
    } catch (error) {
      console.error('Copy invitation link error:', error)
      toast('Unable to copy the invitation link.', 'error')
    }
  }

  const copyExistingInvitationLink = async () => {
    try {
      await navigator.clipboard.writeText(emailLookup.invitationLink)
      toast('Existing vendor link copied to clipboard.', 'success')
    } catch (error) {
      console.error('Copy existing invitation link error:', error)
      toast('Unable to copy the invitation link.', 'error')
    }
  }

  const filterOptions = [
    'In Process + Under Review',
    'All',
    'In Process',
    'Under Review',
    'Correction Required',
    'Expired',
    'Rejected',
    'ERP Pending',
    'ERP Failed',
    'Vendor Created',
  ]
  const statusClass = {
    'In Process': 'bg-secondary text-secondary-foreground',
    'Under Review': 'bg-amber-100 text-amber-900',
    'Correction Required': 'bg-amber-200 text-amber-950',
    Expired: 'bg-muted text-muted-foreground',
    Rejected: 'bg-destructive/10 text-destructive',
    'ERP Pending': 'bg-secondary text-secondary-foreground',
    'ERP Failed': 'bg-destructive/10 text-destructive',
    'Vendor Created': 'bg-emerald-100 text-emerald-800',
  }
  const getStatusCount = (status) => {
    if (status === 'All') return invites.length
    if (status === 'In Process + Under Review') {
      return invites.filter((invite) =>
        ['In Process', 'Under Review'].includes(invite.status)
      ).length
    }
    return invites.filter((invite) => invite.status === status).length
  }
  const visibleInvites = invites.filter((invite) => {
    const matchesStatus = activeFilter === 'All' ||
      (activeFilter === 'In Process + Under Review'
        ? ['In Process', 'Under Review'].includes(invite.status)
        : invite.status === activeFilter)
    const searchText = [
      invite.reference,
      invite.company,
      invite.contactName,
      invite.email,
    ].join(' ').toLowerCase()

    return matchesStatus && searchText.includes(debouncedQuery.toLowerCase())
  })

  const dialogInvite = activeInvite
  const visibleHistoryCount =
    visibleHistoryCounts[dialogInvite?.id] || reviewListPageSize
  const visibleCorrectionCount =
    visibleCorrectionCounts[dialogInvite?.id] || reviewListPageSize
  const visibleDraftFlagCount =
    visibleDraftFlagCounts[dialogInvite?.id] || reviewListPageSize

  const getFieldStep = (fieldKey) => dialogInvite?.steps?.findIndex(
    (step) => Object.prototype.hasOwnProperty.call(step.fields || {}, fieldKey)
  ) + 1
  const reviewFields = dialogInvite?.details
    ? flattenRegistrationData(dialogInvite.details)
    : []
  const legalName = dialogInvite?.details?.legalName
  const beneficiaryName = dialogInvite?.details?.beneficiaryName
  const beneficiaryNameMismatch = Boolean(
    legalName &&
    beneficiaryName &&
    legalName.trim().toLowerCase() !== beneficiaryName.trim().toLowerCase()
  )
  const openCorrectionEditor = ({
    fieldKey,
    label,
    step,
    category = 'Incorrect value',
  }) => {
    const existing = correctionFlags.find((flag) => flag.fieldKey === fieldKey)
    setEditingCorrectionField({
      fieldKey,
      label,
      step,
      category: existing?.category || category,
      comment: existing?.comment || '',
    })
  }
  const updateCorrectionEditor = (updates) => {
    setEditingCorrectionField((current) => current
      ? { ...current, ...updates }
      : current)
  }
  const saveCorrectionFlag = () => {
    if (!editingCorrectionField?.comment.trim()) return

    setCorrectionFlags((current) => {
      const existing = current.some(
        (flag) => flag.fieldKey === editingCorrectionField.fieldKey
      )
      const savedFlag = {
        ...editingCorrectionField,
        comment: editingCorrectionField.comment.trim(),
      }
      return existing
        ? current.map((flag) => flag.fieldKey === savedFlag.fieldKey ? savedFlag : flag)
        : [...current, savedFlag]
    })
    setEditingCorrectionField(null)
  }
  const removeCorrectionFlag = (fieldKey) => {
    setCorrectionFlags((current) => current.filter((flag) => flag.fieldKey !== fieldKey))
    setEditingCorrectionField(null)
  }
  const renderCorrectionControl = ({
    fieldKey,
    label,
    step,
    category = 'Incorrect value',
  }) => {
    if (
      !canReviewInvitation(dialogInvite) ||
      dialogInvite.status !== 'Under Review'
    ) return null

    const flagged = correctionFlags.some((flag) => flag.fieldKey === fieldKey)
    const correctionCategories = [
      'Incorrect value',
      'Missing information',
      'Format / typo',
      'Mismatch with document',
      'Document unclear / unreadable',
      'Wrong or expired document',
      'Other',
    ]

    return (
      <div className="relative">
        <button
          type="button"
          title="Flag for correction"
          aria-label={`${flagged ? 'Edit' : 'Flag'} correction for ${label}`}
          aria-pressed={flagged}
          onClick={() => openCorrectionEditor({ fieldKey, label, step, category })}
          className={`rounded-md p-1 transition disabled:cursor-default ${
            flagged
              ? 'text-amber-600'
              : 'text-muted-foreground/60 hover:text-primary'
          }`}
        >
          <Flag size={14} fill={flagged ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        {editingCorrectionField?.fieldKey === fieldKey && createPortal(
          <div
            className="fixed inset-0 z-[10000] grid place-items-center overflow-y-auto bg-slate-950/55 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setEditingCorrectionField(null)
              }
            }}
          >
            <section
              className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md space-y-3 overflow-y-auto rounded-xl border border-border bg-card p-4 text-left text-foreground shadow-2xl"
              role="dialog"
              aria-modal="true"
              aria-labelledby="correction-editor-title"
              aria-label={`Raise correction for ${editingCorrectionField.label}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h4 id="correction-editor-title" className="text-sm font-semibold">
                  Raise correction · {editingCorrectionField.label}
                </h4>
                <button
                  type="button"
                  onClick={() => setEditingCorrectionField(null)}
                  className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close correction popup"
                  title="Close"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="grid gap-1.5 text-xs font-medium">
                <label htmlFor="correction-category">
                  Correction type
                </label>
                <Select
                  id="correction-category"
                  name="correctionCategory"
                  value={editingCorrectionField.category}
                  onChange={(value) => updateCorrectionEditor({ category: value })}
                  options={correctionCategories}
                  portal
                  className="w-full rounded-lg border border-input bg-card px-3 py-2 text-sm"
                />
              </div>
              <label className="grid gap-1.5 text-xs font-medium">
                Comment visible to vendor
                <textarea
                  rows={3}
                  value={editingCorrectionField.comment}
                  onChange={(event) => updateCorrectionEditor({ comment: event.target.value })}
                  placeholder="What should the vendor fix?"
                  className="w-full resize-y rounded-lg border border-input bg-card px-3 py-2 text-sm font-normal outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={saveCorrectionFlag}
                  disabled={!editingCorrectionField.comment.trim()}
                  className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingCorrectionField(null)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                {flagged && (
                  <button
                    type="button"
                    onClick={() => removeCorrectionFlag(editingCorrectionField.fieldKey)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
                  >
                    Remove
                  </button>
                )}
              </div>
            </section>
          </div>,
          window.document.body
        )}
      </div>
    )
  }
  const renderReviewField = ({ label, value, fieldKey }, index) => {
    const step = getFieldStep(fieldKey)
    const draftFlag = correctionFlags.find((flag) => flag.fieldKey === fieldKey)
    const fieldCorrections = dialogInvite.corrections
      .filter((correction) => correction.fieldKey === fieldKey)
    const currentCorrection = fieldCorrections.find(
      (correction) => correction.revision === dialogInvite.revision
    )
    const previousCorrection = fieldCorrections
      .filter((correction) => correction.revision < dialogInvite.revision)
      .sort((left, right) => right.revision - left.revision)[0]

    return (
      <div className={`rounded-lg p-2 ${draftFlag || currentCorrection ? 'bg-amber-50/80' : previousCorrection ? 'bg-emerald-50/40' : ''}`} key={`${label}-${index}`}>
        <dt className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          {label}
          {step > 0 && renderCorrectionControl({ fieldKey, label, step })}
        </dt>
        <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
        {draftFlag && (
          <p className="mt-1 rounded-md bg-amber-100/70 px-2 py-1 text-xs text-amber-950">
            <strong>{draftFlag.category}:</strong> {draftFlag.comment} <span className="italic text-muted-foreground">(not sent yet)</span>
          </p>
        )}
        {currentCorrection && (
          <p className="mt-1 rounded-md bg-amber-100/70 px-2 py-1 text-xs text-amber-950">
            <strong>{currentCorrection.category}:</strong> {currentCorrection.comment}
          </p>
        )}
        {previousCorrection && (
          <p className="mt-1 rounded-md bg-emerald-100/60 px-2 py-1 text-xs text-emerald-950">
            Last round: <strong>{previousCorrection.category}</strong> — {previousCorrection.comment}
            <br />
            {previousCorrection.status === 'addressed' ? 'Vendor resubmitted this section.' : 'Not changed by vendor.'}
            {previousCorrection.vendorReply && (
              <>
                <br />
                <strong>Vendor response:</strong> {previousCorrection.vendorReply}
              </>
            )}
          </p>
        )}
      </div>
    )
  }
  const renderRequestedDocuments = () => {
    const documents = (requestDocumentOptions[dialogInvite.template] || [])
      .filter((document) => document.mandatory ||
        isDocumentRequiredForInvite(dialogInvite, document.id))
    const awaitingVendorResubmission =
      dialogInvite.status === 'Correction Required'
    const vendorHasNotSubmitted = [
      'Pending',
      'In Process',
      'OTP Verified',
      'Expired',
    ].includes(dialogInvite.status)
    const documentsNotSubmitted = awaitingVendorResubmission || vendorHasNotSubmitted

    return (
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h3 className="font-semibold">{inviteId ? '07 · Documents' : 'Requested documents'}</h3>
        <ul className="mt-3 space-y-1 text-sm">
          {documents.map((document) => {
            const selected = dialogInvite.selectedDocs.includes(document.id)
            const documentKey = `requestDoc_${document.id}`
            const uploadedDocument = dialogInvite.documents.find(
              (item) => item.id === documentKey
            )
            const uploaded = Boolean(uploadedDocument)
            const missingLabel = awaitingVendorResubmission
              ? 'Awaiting vendor resubmission'
              : vendorHasNotSubmitted
                ? 'Not submitted yet'
                : 'Missing'

            return (
              <li className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-0" key={document.id}>
                <span className="min-w-0">
                  <span className="block font-medium">{document.name}</span>
                  <span className={`block text-xs ${
                    uploaded
                      ? 'text-emerald-700'
                      : documentsNotSubmitted
                        ? 'text-muted-foreground'
                        : 'text-destructive'
                  }`}>
                    {uploaded ? 'Uploaded' : missingLabel}
                    {selected && !document.mandatory ? ' · Requested' : ''}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {renderCorrectionControl({
                    fieldKey: `doc:${documentKey}`,
                    label: document.name,
                    step: 7,
                    category: uploaded
                      ? 'Document unclear / unreadable'
                      : 'Missing information',
                  })}
                  {uploadedDocument && (
                    <button
                      type="button"
                      className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted"
                      onClick={() => setViewingDocument(uploadedDocument)}
                    >
                      View
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
      <div className="w-full min-w-0">
      {!inviteId && (
        <>
      <section className="relative flex min-h-screen w-full min-w-0 flex-col overflow-visible rounded-2xl border border-border bg-card shadow-soft">
        <div className="relative @container flex flex-nowrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-muted sm:hidden"
            onClick={() => setMobileSearchOpen((open) => !open)}
            aria-label={mobileSearchOpen ? 'Close search' : 'Open search'}
            aria-expanded={mobileSearchOpen}
          >
            {mobileSearchOpen ? <X size={16} aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
          </button>
          <label className={`${mobileSearchOpen ? 'flex' : 'hidden'} h-9 w-0 min-w-0 max-w-xs flex-1 items-center gap-2 rounded-md border border-input px-3 shadow-sm transition-colors focus-within:ring-2 focus-within:ring-ring sm:w-80 sm:flex-none sm:flex`}>
            <Search size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search reference, company, email"
              aria-label="Search reference, company, email"
              maxLength={100}
              aria-busy={fetchLoading || query.trim() !== debouncedQuery}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div ref={filterDropdownRef} className="relative flex shrink-0 flex-nowrap items-center justify-end gap-1">
            <button
              type="button"
              className={`${mobileSearchOpen ? 'hidden sm:inline-flex' : 'inline-flex'} size-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-white shadow-soft transition hover:bg-primary-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[48rem]:h-11 @min-[48rem]:w-auto @min-[48rem]:px-5`}
              onClick={() => {
                setFilterMenuOpen(false)
                setInviteOpen(true)
              }}
              aria-label="Associate Registration Request"
            >
              <span aria-hidden="true" className="text-xl leading-none">+</span>
              <span className="hidden @min-[48rem]:inline">Associate Registration Request</span>
            </button>
            <div className={`${mobileSearchOpen ? 'hidden sm:block' : 'block'} relative`}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={filterMenuOpen}
                aria-label={`Filter requests: ${activeFilter}`}
                onClick={() => setFilterMenuOpen((open) => !open)}
                className="inline-flex h-11 w-12 shrink-0 items-center justify-center gap-1 rounded-xl border border-border bg-card text-sm font-medium text-foreground shadow-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[60rem]:w-72 @min-[60rem]:justify-between @min-[60rem]:gap-2 @min-[60rem]:px-3"
              >
                <ListFilter size={16} aria-hidden="true" />
                <span className="hidden flex-1 whitespace-nowrap text-left @min-[60rem]:inline">{activeFilter}</span>
                <span className="hidden rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground @min-[60rem]:inline">
                  {getStatusCount(activeFilter)}
                </span>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={`shrink-0 transition-transform ${filterMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {filterMenuOpen && (
                <div
                  role="menu"
                  aria-label="Filter associate registration requests"
                  className="absolute right-[-4.25rem] top-full z-50 mt-2 max-h-80 w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-border bg-card p-1.5 shadow-lg @min-[60rem]:right-0"
                >
                  {filterOptions.map((filter) => (
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={activeFilter === filter}
                      key={filter}
                      onClick={() => {
                        setActiveFilter(filter)
                        setFilterMenuOpen(false)
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                        activeFilter === filter
                          ? 'bg-primary text-white'
                          : 'text-foreground hover:bg-muted'
                      }`}
                    >
                      <span className="whitespace-nowrap">{filter}</span>
                      <span className="inline-flex items-center gap-2">
                        <span className={activeFilter === filter ? 'text-white/80' : 'text-muted-foreground'}>
                          {getStatusCount(filter)}
                        </span>
                        {activeFilter === filter && <Check size={15} aria-hidden="true" />}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className={`${mobileSearchOpen ? 'hidden sm:inline-flex' : 'inline-flex'} size-11 shrink-0 items-center justify-center rounded-lg border border-border p-0 text-sm font-medium hover:bg-muted disabled:opacity-50 @5xl:h-11 @5xl:w-auto @5xl:gap-2 @5xl:px-3 @5xl:py-2`}
              onClick={() => {
                setFilterMenuOpen(false)
                fetchInvitations(true)
              }}
              disabled={fetchLoading}
              aria-label={fetchLoading ? 'Refreshing requests' : 'Refresh requests'}
            >
              <RefreshCw
                className={fetchLoading ? 'animate-spin' : ''}
                size={16}
                aria-hidden="true"
              />
              <span className="hidden @5xl:inline">{fetchLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        <div className="relative min-h-0 min-w-0 max-w-full flex-1 overflow-x-auto">
          <table className="w-full min-w-[1180px] text-left text-sm">
            <thead className="bg-muted/70 text-xs text-muted-foreground">
              <tr>
                {['ARF ref', 'Associate / company', 'Email', 'Template', 'Sender', 'Reviewer', 'Status', 'Sent', 'Expiry', 'ERP code', ''].map((heading, index) => (
                  <th scope="col" className="whitespace-nowrap px-4 py-3 font-semibold" key={`${heading}-${index}`}>
                    {heading || <span className="sr-only">Actions</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {fetchLoading ? (
                <tr><td colSpan={11} className="px-4 py-12 text-center text-muted-foreground">Loading requests...</td></tr>
              ) : fetchError ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-destructive">
                    <p>{fetchError}</p>
                    <button type="button" className="mt-3 rounded-lg border border-border px-3 py-2 text-sm text-foreground hover:bg-muted" onClick={() => fetchInvitations()}>
                      Retry
                    </button>
                  </td>
                </tr>
              ) : visibleInvites.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-muted-foreground">
                    {invites.length === 0 ? 'No associate registration requests yet.' : 'No requests match the selected filter or search.'}
                  </td>
                </tr>
              ) : visibleInvites.map((invite) => (
                <tr className="border-t border-border transition hover:bg-muted/30" key={invite.id}>
                  <td className="whitespace-nowrap px-4 py-4 font-mono text-xs font-semibold">{invite.reference}</td>
                  <td className="px-4 py-4">
                    <strong className="block font-semibold">{invite.company}</strong>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{invite.contactName || 'Associate'}</span>
                  </td>
                  <td className="px-4 py-4">{invite.email}</td>
                  <td className="px-4 py-4">{invite.template}</td>
                  <td className="px-4 py-4">{invite.sender}</td>
                  <td className="px-4 py-4">{invite.reviewer}</td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${statusClass[invite.status] || 'bg-muted text-muted-foreground'}`}>
                      {invite.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4">{invite.issued}</td>
                  <td className="whitespace-nowrap px-4 py-4">{invite.expires}</td>
                  <td className="px-4 py-4">{invite.erpCode}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2">
                      {canReviewInvitation(invite) && (
                        <button
                          type="button"
                          className="inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                          onClick={() => {
                            setDownloadError('')
                            setViewingDocument(null)
                            setReviewNotes('')
                            setErpCode('')
                            setReviewExpiresOn(getDefaultExpiryDate())
                            setReviewChecks({ bankDetails: false, taxIdentifiers: false, duplicateCheck: false })
                            navigate(`/dashboard/vendor-registration/${encodeURIComponent(invite.id)}`)
                          }}
                        >
                          <Eye size={15} aria-hidden="true" />
                          Review
                        </button>
                      )}
                      <button
                        type="button"
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                        onClick={() => copyInvitationLink(invite)}
                        disabled={!inviteLinks[invite.id]}
                        aria-label="Copy vendor link"
                        title={inviteLinks[invite.id] ? 'Copy vendor link' : 'Link unavailable until requests are refreshed'}
                      >
                        <Copy size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}

      {inviteId && fetchLoading && (
        <section className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground shadow-soft">
          Loading vendor details...
        </section>
      )}

      {inviteId && !fetchLoading && fetchError && (
        <section className="rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
          <p className="text-sm text-destructive">{fetchError}</p>
          <button
            type="button"
            className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            onClick={() => fetchInvitations()}
          >
            Retry
          </button>
        </section>
      )}

      {inviteId && !fetchLoading && !fetchError && !dialogInvite && (
        <section className="rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
          <p className="text-sm text-muted-foreground">Vendor registration was not found.</p>
          <button
            type="button"
            className="mt-4 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            onClick={() => navigate('/dashboard/vendor-registration')}
          >
            Back to vendor registrations
          </button>
        </section>
      )}

      {/* Invite form or vendor details */}
      {(inviteOpen || dialogInvite) && (!inviteId || dialogInvite) && (
        <div
          className={inviteId
            ? 'w-full'
            : 'fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/50 p-4'}
          onMouseDown={inviteId ? undefined : (event) => {
            if (event.target === event.currentTarget) {
              closeDialog()
            }
          }}
        >
          <section
            className={inviteId
              ? 'w-full rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-7'
              : `relative my-auto max-h-[90vh] w-full overflow-y-auto rounded-lg border border-border bg-background p-6 font-sans shadow-lg ${
                dialogInvite ? 'max-w-5xl' : 'max-w-2xl'
              }`}
            role={inviteId ? 'region' : 'dialog'}
            aria-modal={inviteId ? undefined : 'true'}
            aria-labelledby="vendor-dialog-title"
          >
            {/* Details Header */}
            <div className={inviteId
              ? 'mb-5 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 border-b border-border pb-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]'
              : 'relative mb-5 flex items-center gap-3 border-b border-border pb-4 pr-10'}>
              {inviteId ? (
                <>
                <button
                  type="button"
                  className="col-start-1 row-start-2 inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium text-primary hover:bg-muted sm:row-start-1"
                  onClick={() => navigate('/dashboard/vendor-registration')}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Requests
                </button>
                <div className="col-span-2 col-start-1 row-start-1 min-w-0 sm:col-span-1 sm:col-start-2">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                    Review workspace
                  </p>
                  <h2
                    className="break-words text-base font-semibold leading-tight tracking-tight sm:text-lg"
                    id="vendor-dialog-title"
                  >
                    {dialogInvite.company}
                  </h2>
                  <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                    <span>{dialogInvite.reference}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dialogInvite.template}</span>
                    <span aria-hidden="true">·</span>
                    <span>Revision {dialogInvite.revision}</span>
                    <span aria-hidden="true">·</span>
                    <span className="min-w-0 break-all">{dialogInvite.email}</span>
                  </div>
                </div>
                <span className={`col-start-2 row-start-2 justify-self-end whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold sm:col-start-3 sm:row-start-1 ${
                  statusClass[dialogInvite.status] || 'bg-muted text-muted-foreground'
                }`}>
                  {dialogInvite.status}
                </span>
                </>
              ) : (
                <>
                  <div className="flex min-w-0 items-center gap-3">
                    {!dialogInvite && (
                      <div className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                        <FileText size={18} aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold leading-none tracking-tight" id="vendor-dialog-title">
                        {dialogInvite
                          ? `${dialogInvite.reference} · Review request`
                          : 'Associate Registration Request'}
                      </h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {dialogInvite
                          ? 'Review submitted details, documents, and onboarding status.'
                          : 'Send an AORF invitation to a new associate.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none"
                    onClick={closeDialog}
                    aria-label="Close dialog"
                  >
                    <X size={18} />
                  </button>
                </>
              )}
            </div>

            {/* API Error */}
            {apiError && (
              <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {apiError}
              </div>
            )}

            {/* View Invitation Details */}
            {dialogInvite ? (
              <>
                <div className={`grid gap-6 ${inviteId ? 'lg:grid-cols-[minmax(0,1fr)_360px]' : ''}`}>
                <div className="min-w-0 space-y-4">
                {/* Invitation Details */}
                {!inviteId && <dl className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">ARF reference</dt>
                    <dd className="mt-1 break-all text-sm font-medium">{dialogInvite.reference}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Company</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.company}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Associate contact</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.contactName || '—'}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Email</dt>
                    <dd className="mt-1 break-all text-sm font-medium">{dialogInvite.email}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Template</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.template}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Sender / Reviewer</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.sender} / {dialogInvite.reviewer}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Linked vendor profile</dt>
                    <dd className="mt-1 break-all text-sm font-medium">
                      {dialogInvite.vendorRecord
                        ? `${dialogInvite.vendorRecord.companyName} · ${dialogInvite.vendorRecord.id}`
                        : 'Created when the vendor submits the registration'}
                    </dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Issued</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.issued}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Expires</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.expires}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">Status</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.status}</dd>
                  </div>

                  <div className="rounded-lg bg-muted p-3">
                    <dt className="text-xs text-muted-foreground">ERP code</dt>
                    <dd className="mt-1 text-sm font-medium">{dialogInvite.erpCode}</dd>
                  </div>
                </dl>}

                {inviteId && beneficiaryNameMismatch && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                    Beneficiary name differs from legal name — verify before approval.
                  </div>
                )}

                {!inviteId && renderRequestedDocuments()}

                {dialogInvite.status === 'Correction Required' ? (
                  <section className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                    <h3 className="font-semibold">Correction request sent · Awaiting vendor resubmission</h3>
                    <p className="mt-1 leading-6">
                      The vendor can update the requested details through the secure link. Their revised registration and documents will be available here after they submit for review.
                    </p>
                    {dialogInvite.reviewNotes && (
                      <div className="mt-3 rounded-lg bg-white/70 p-3">
                        <strong className="block text-xs uppercase tracking-wide">General feedback</strong>
                        <p className="mt-1 whitespace-pre-line">{dialogInvite.reviewNotes}</p>
                      </div>
                    )}
                    {dialogInvite.corrections.filter((correction) =>
                      correction.status === 'open'
                    ).length > 0 && (
                      <div className="mt-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wide">
                          Requested corrections
                        </h4>
                        <ul className="mt-2 space-y-2">
                          {dialogInvite.corrections
                            .filter((correction) => correction.status === 'open')
                            .map((correction) => (
                              <li
                                key={correction._id || `${correction.fieldKey}-${correction.revision}`}
                                className="rounded-lg border border-amber-200 bg-white/70 p-3"
                              >
                                <p className="font-semibold">{correction.label}</p>
                                <p className="mt-0.5 text-xs text-amber-900/80">
                                  Section {correction.step} · {correction.category}
                                </p>
                                <p className="mt-1 whitespace-pre-line">{correction.comment}</p>
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </section>
                ) : dialogInvite.reviewNotes && (
                  <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                    <strong>Latest review note:</strong> {dialogInvite.reviewNotes}
                  </div>
                )}

                {!inviteId && dialogInvite.corrections.length > 0 && (
                  <section className="mt-4 rounded-lg border border-border p-3">
                    <h3 className="text-sm font-semibold">
                      Reviewer feedback ({dialogInvite.corrections.length})
                    </h3>
                    <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
                      {dialogInvite.corrections.slice(0, visibleCorrectionCount).map((correction) => (
                        <li key={correction._id || `${correction.fieldKey}-${correction.revision}`} className="rounded-lg bg-muted p-3 text-sm">
                          <div className="flex flex-wrap justify-between gap-2">
                            <strong>{correction.label}</strong>
                            <span className={correction.status === 'addressed' ? 'text-emerald-700' : 'text-amber-800'}>
                              {correction.status === 'addressed' ? 'Addressed' : 'Open'}
                            </span>
                          </div>
                          <p className="mt-1 text-muted-foreground">
                            Section {correction.step} · {correction.category} · Revision {correction.revision}
                          </p>
                          <p className="mt-1">{correction.comment}</p>
                        </li>
                      ))}
                    </ul>
                    {visibleCorrectionCount < dialogInvite.corrections.length && (
                      <button
                        type="button"
                        className="mt-2 text-xs font-semibold text-primary hover:underline"
                        onClick={() => setVisibleCorrectionCounts((counts) => ({
                          ...counts,
                          [dialogInvite.id]: Math.min(
                            visibleCorrectionCount + reviewListPageSize,
                            dialogInvite.corrections.length
                          ),
                        }))}
                      >
                        Load more feedback
                      </button>
                    )}
                  </section>
                )}

                {/* Registration Data */}
                <h3 className="mb-3 mt-6 text-base font-semibold">
                  Registration data
                </h3>

                {dialogInvite.details &&
                typeof dialogInvite.details === 'object' &&
                Object.keys(dialogInvite.details).length > 0 ? (
                  dialogInvite.steps.length > 0
                    ? dialogInvite.steps.map((section, sectionIndex) => {
                        const sectionFields = reviewFields
                          .filter(({ fieldKey }) => getFieldStep(fieldKey) === sectionIndex + 1)
                        if (sectionFields.length === 0) return null
                        return (
                          <section className="mb-4 rounded-2xl border border-border bg-card p-5 shadow-card" key={section.key || sectionIndex}>
                            <h4 className="mb-3 text-sm font-semibold">
                              {String(sectionIndex + 1).padStart(2, '0')} · {section.title}
                            </h4>
                            {sectionFields.some(({ fieldKey }) =>
                              ['country', 'postalCode', 'city', 'stateRegion'].includes(fieldKey)
                            ) && (
                              <AddressConsistencyAlert details={dialogInvite.details} />
                            )}
                            <dl className="grid gap-3 sm:grid-cols-2">
                              {sectionFields.map(renderReviewField)}
                            </dl>
                          </section>
                        )
                      })
                    : (
                      <>
                        {reviewFields.some(({ fieldKey }) =>
                          ['country', 'postalCode', 'city', 'stateRegion'].includes(fieldKey)
                        ) && (
                          <AddressConsistencyAlert details={dialogInvite.details} />
                        )}
                        <dl className="grid gap-3 sm:grid-cols-2">
                          {reviewFields.map(renderReviewField)}
                        </dl>
                      </>
                    )
                ) : (
                  dialogInvite.status === 'Correction Required' ? (
                    <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                      <p className="font-semibold text-foreground">Updated details are not available yet.</p>
                      <p className="mt-1 leading-6">
                        Registration details and document uploads will appear here after the vendor resubmits the requested corrections for review.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No registration data was returned by the API.
                    </p>
                  )
                )}

                {inviteId && renderRequestedDocuments()}

                {/* Documents */}
                {!inviteId && <h3 className="mb-3 mt-6 text-base font-semibold">
                  Document Submission
                </h3>}

                {!inviteId && (dialogInvite.documents.length > 0 ? (
                  <ul className="space-y-2">
                    {dialogInvite.documents.map((document) => (
                      <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3" key={document.id}>
                        <div className="min-w-0">
                          <strong className="block text-sm">{document.label}</strong>
                          <span className="mt-1 block truncate text-xs text-muted-foreground">{document.fileName}</span>
                        </div>

                        <div className="flex gap-2">
                          {document.id.startsWith('requestDoc_') && renderCorrectionControl({
                            fieldKey: `doc:${document.id}`,
                            label: document.label,
                            step: 7,
                            category: 'Document unclear / unreadable',
                          })}
                          <button
                            type="button"
                            className="rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
                            onClick={() => setViewingDocument(document)}
                          >
                            View Doc
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No documents were uploaded for this registration.
                  </p>
                ))}

                </div>
                <aside className={inviteId
                  ? 'space-y-4 lg:sticky lg:top-6 lg:self-start'
                  : 'space-y-4'}>
                {canReviewInvitation(dialogInvite) && dialogInvite.status === 'Under Review' && (
                  <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
                    <h3 className="font-semibold">Review actions</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add a correction flag and vendor-facing comment to each field or document that needs attention.
                    </p>
                    {correctionFlags.length > 0 && (
                      <div className="mt-4 rounded-xl bg-muted p-3">
                        <h4 className="text-sm font-semibold">Correction flags ({correctionFlags.length})</h4>
                        <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
                          {correctionFlags.slice(0, visibleDraftFlagCount).map((flag) => (
                            <li key={flag.fieldKey} className="text-xs leading-5">
                              <strong>{flag.label}</strong> · {flag.category}: {flag.comment}
                            </li>
                          ))}
                        </ul>
                        {visibleDraftFlagCount < correctionFlags.length && (
                          <button
                            type="button"
                            className="mt-2 text-xs font-semibold text-primary hover:underline"
                            onClick={() => setVisibleDraftFlagCounts((counts) => ({
                              ...counts,
                              [dialogInvite.id]: Math.min(
                                visibleDraftFlagCount + reviewListPageSize,
                                correctionFlags.length
                              ),
                            }))}
                          >
                            Load more flags
                          </button>
                        )}
                      </div>
                    )}
                    <div className="mt-4 grid gap-2">
                      {[
                        ['bankDetails', 'Bank details verified against proof'],
                        ['taxIdentifiers', 'Tax identifiers verified'],
                        ['duplicateCheck', 'No duplicate vendor found'],
                      ].map(([key, label]) => (
                        <label className="flex items-start gap-2 rounded-lg border border-border bg-card p-3 text-sm" key={key}>
                          <input
                            type="checkbox"
                            checked={reviewChecks[key]}
                            onChange={(event) => setReviewChecks((current) => ({ ...current, [key]: event.target.checked }))}
                            className="mt-0.5 accent-primary"
                          />
                          {label}
                        </label>
                      ))}
                    </div>
                    <label className="mt-4 grid gap-1.5 text-sm font-medium">
                      Review note
                      <textarea
                        rows={3}
                        value={reviewNotes}
                        onChange={(event) => setReviewNotes(event.target.value)}
                        placeholder="General message (optional for corrections, required for rejection)"
                        className="resize-y rounded-lg border border-input bg-card px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>
                    <div className="mt-4 grid gap-2">
                      <button
                        type="button"
                        className="rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-primary-deep disabled:opacity-50"
                        onClick={() => updateReview('approve')}
                        disabled={loading || correctionFlags.length > 0}
                      >
                        Approve &amp; create in Zoho Books
                      </button>
                      <button
                        type="button"
                        className="rounded-lg border border-border px-3 py-2.5 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                        onClick={() => updateReview('correction')}
                        disabled={loading || !canResendForCorrection}
                      >
                        {correctionFlags.length
                          ? `Return ${correctionFlags.length} item(s) & resend form`
                          : 'Return with general correction note'}
                      </button>
                      <button
                        type="button"
                        className="rounded-lg border border-destructive/30 px-3 py-2.5 text-sm font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-50"
                        onClick={() => updateReview('reject')}
                        disabled={loading || reviewNotes.trim().length < 3}
                      >
                        Reject
                      </button>
                    </div>
                  </section>
                )}

                {canManageAllInvites && ['ERP Pending', 'ERP Failed'].includes(dialogInvite.status) && (
                  <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
                    <h3 className="font-semibold">ERP tracking</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      ERP creation is tracked manually; no external ERP connection is configured here.
                    </p>
                    {dialogInvite.status === 'ERP Pending' && (
                      <label className="mt-4 grid gap-1.5 text-sm font-medium">
                        ERP failure / validation note
                        <textarea
                          rows={2}
                          value={reviewNotes}
                          onChange={(event) => setReviewNotes(event.target.value)}
                          className="resize-y rounded-lg border border-input bg-card px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                        />
                      </label>
                    )}
                    <label className="mt-4 grid gap-1.5 text-sm font-medium">
                      ERP vendor code
                      <input
                        value={erpCode}
                        onChange={(event) => setErpCode(event.target.value)}
                        className="rounded-lg border border-input bg-card px-3 py-2 outline-none focus:ring-2 focus:ring-ring"
                      />
                    </label>
                    <div className="mt-4 flex flex-wrap justify-end gap-2">
                      {dialogInvite.status === 'ERP Failed' && (
                        <button
                          type="button"
                          className="rounded-lg border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                          onClick={() => updateReview('retry-erp')}
                          disabled={loading}
                        >
                          Retry ERP creation
                        </button>
                      )}
                      {dialogInvite.status === 'ERP Pending' && (
                        <button
                          type="button"
                          className="rounded-lg border border-destructive/30 px-3 py-2 text-sm font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-50"
                          onClick={() => updateReview('erp-failed')}
                          disabled={loading}
                        >
                          Mark ERP failed
                        </button>
                      )}
                      <button
                        type="button"
                        className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-deep disabled:opacity-50"
                        onClick={() => updateReview('created')}
                        disabled={loading}
                      >
                        Mark vendor created
                      </button>
                    </div>
                  </section>
                )}

                {['In Process', 'OTP Verified', 'Correction Required', 'Expired'].includes(dialogInvite.status) && (
                  <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
                    <h3 className="font-semibold">Resend registration link</h3>
                    <p className="text-sm text-muted-foreground">
                      {dialogInvite.status === 'In Process'
                        ? 'Waiting for the associate to complete registration.'
                        : dialogInvite.status === 'OTP Verified'
                          ? 'The associate verified their email but has not completed registration.'
                          : dialogInvite.status === 'Correction Required'
                            ? 'Waiting for the associate to resubmit the requested corrections.'
                            : 'This invitation has expired.'}
                      {' '}Set a new expiry date and email the existing secure link again.
                    </p>
                    <label className="grid gap-1.5 text-sm font-medium">
                      Link expires on
                      <input
                        type="date"
                        value={reviewExpiresOn}
                        min={minExpiryDate}
                        max={maxExpiryDate}
                        onChange={(event) => setReviewExpiresOn(event.target.value)}
                        className="rounded-lg border border-input bg-card px-3 py-2"
                      />
                    </label>
                    <button
                      type="button"
                      className="w-full rounded-lg border border-border px-3 py-2.5 text-sm font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={() => updateReview('extend')}
                      disabled={
                        loading ||
                        !reviewExpiresOn ||
                        reviewExpiresOn < minExpiryDate ||
                        reviewExpiresOn > maxExpiryDate
                      }
                    >
                      Extend & resend
                    </button>
                  </section>
                )}

                <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
                  <h3 className="font-semibold">History ({dialogInvite.history.length})</h3>
                  {dialogInvite.history.length ? (
                    <>
                      <ol className="mt-3 max-h-72 space-y-3 overflow-y-auto border-l border-border pl-7 pr-1">
                        {dialogInvite.history.slice().reverse().slice(0, visibleHistoryCount).map((entry, index) => (
                          <li className="relative text-sm" key={`${entry._id || entry.text}-${index}`}>
                            <span className="absolute -left-[1.35rem] top-1 size-2 rounded-full bg-primary" />
                            <p>{entry.text}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {entry.by} · {formatDate(entry.createdAt)}
                            </p>
                          </li>
                        ))}
                      </ol>
                      {visibleHistoryCount < dialogInvite.history.length && (
                        <button
                          type="button"
                          className="mt-2 text-xs font-semibold text-primary hover:underline"
                          onClick={() => setVisibleHistoryCounts((counts) => ({
                            ...counts,
                            [dialogInvite.id]: Math.min(
                              visibleHistoryCount + reviewListPageSize,
                              dialogInvite.history.length
                            ),
                          }))}
                        >
                          Load more history
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">No activity yet.</p>
                  )}
                </section>

                {/* PDF Download */}
                <div className="flex justify-end border-t border-border pt-4">
                  <button
                    type="button"
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-deep"
                    onClick={async () => {
                      setDownloadError('')

                      try {
                        await downloadRegistration(dialogInvite)
                      } catch (error) {
                        console.error('PDF download error:', error)

                        setDownloadError(
                          'Unable to generate the PDF. Please try again.'
                        )
                      }
                    }}
                  >
                    <Download
                      size={16}
                      aria-hidden="true"
                    />

                    Download PDF
                  </button>
                </div>

                {downloadError && (
                  <p
                    className="mt-3 text-sm text-red-600"
                    role="alert"
                  >
                    {downloadError}
                  </p>
                )}

                {/* Document Preview */}
                {viewingDocument && (
                  <DocumentPreview
                    document={viewingDocument}
                    accessToken={accessToken}
                    onClose={() => setViewingDocument(null)}
                  />
                )}
                </aside>
                </div>
              </>
            ) : (
              /* Associate registration request form */
              <form
                className="space-y-4"
                onSubmit={createInvite}
                noValidate
              >
                {emailLookup.status === 'checking' && (
                  <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground" role="status">
                    Checking for an existing invitation…
                  </p>
                )}
                {emailLookup.status === 'error' && (
                  <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">
                    {emailLookup.message}
                  </p>
                )}
                {emailLookup.status === 'existing' && existingInvite && (
                  <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950" role="status">
                    <p className="text-sm font-semibold">{existingInviteMessage}</p>
                    <p className="text-xs">
                      {existingInvite.companyName || existingInvite.contactName || existingInvite.email}
                      {' · '}Status: {existingInvite.status}
                      {existingInvite.expiresAt
                        ? ` · Expires ${formatDate(existingInvite.expiresAt)}`
                        : ''}
                    </p>
                    {emailLookup.invitationLink ? (
                      <a
                        className="block break-all text-xs font-medium text-primary underline"
                        href={emailLookup.invitationLink}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {emailLookup.invitationLink}
                      </a>
                    ) : (
                      <p className="text-xs text-destructive">
                        The existing vendor link is unavailable. Open the request to review it.
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        className="rounded-md border border-amber-400 px-2.5 py-1.5 text-xs font-semibold hover:bg-amber-100 disabled:opacity-50"
                        onClick={copyExistingInvitationLink}
                        disabled={!emailLookup.invitationLink}
                      >
                        Copy vendor link
                      </button>
                      <button
                        type="button"
                        className="rounded-md bg-amber-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                        onClick={() => {
                          closeDialog()
                          navigate(`/dashboard/vendor-registration/${existingInvite.id}`)
                        }}
                      >
                        Open existing request
                      </button>
                    </div>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1.5 text-sm font-medium leading-none">
                    Associate contact name *
                    <input
                      type="text"
                      autoFocus
                      value={contactName}
                      onChange={(event) => {
                        setContactName(event.target.value)
                        setErrors((current) => ({ ...current, contactName: '' }))
                      }}
                      aria-invalid={Boolean(errors.contactName)}
                      className={requestInputClass}
                    />
                    {errors.contactName && <span className="text-xs text-destructive">{errors.contactName}</span>}
                  </label>

                  <div className="grid content-start gap-1.5 text-sm font-medium leading-none">
                    <label htmlFor="vendor-invitation-email">Invite email ID *</label>
                    <input
                      id="vendor-invitation-email"
                      type="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        setEmailLookup({
                          status: 'idle',
                          invitation: null,
                          invitationLink: '',
                          message: '',
                        })
                        setErrors((current) => ({ ...current, email: '' }))
                      }}
                      aria-invalid={Boolean(errors.email)}
                      className={requestInputClass}
                    />
                    {errors.email && <span className="text-xs text-destructive">{errors.email}</span>}
                  </div>

                  <label className="grid gap-1.5 text-sm font-medium leading-none">
                    Company name *
                    <input
                      type="text"
                      value={company}
                      onChange={(event) => {
                        setCompany(event.target.value)
                        setErrors((current) => ({ ...current, company: '' }))
                      }}
                      aria-invalid={Boolean(errors.company)}
                      className={requestInputClass}
                    />
                    {errors.company && <span className="text-xs text-destructive">{errors.company}</span>}
                  </label>

                  <label className="grid gap-1.5 text-sm font-medium leading-none">
                    Expiry * <span className="text-xs font-normal text-muted-foreground">(end of day, IST)</span>
                    <input
                      type="date"
                      value={expiresOn}
                      min={minExpiryDate}
                      max={maxExpiryDate}
                      onChange={(event) => {
                        setExpiresOn(event.target.value)
                        setErrors((current) => ({ ...current, expiresOn: '' }))
                      }}
                      aria-invalid={Boolean(errors.expiresOn)}
                      className={requestInputClass}
                    />
                    {errors.expiresOn && <span className="text-xs text-destructive">{errors.expiresOn}</span>}
                  </label>
                </div>

                <fieldset>
                  <legend className="mb-2 text-sm font-medium leading-none">Template *</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      ['Domestic', 'Indian supplier · PAN, GST, MSME'],
                      ['Overseas', 'International supplier · TIN, VAT, treaty'],
                    ].map(([value, description]) => (
                      <button
                        type="button"
                        key={value}
                        onClick={() => {
                          if (value !== template) setSelectedDocs([])
                          setTemplate(value)
                          setErrors((current) => ({ ...current, template: '' }))
                        }}
                        aria-pressed={template === value}
                        className={`rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          template === value
                            ? 'border-primary bg-secondary'
                            : 'border-border hover:bg-muted'
                        }`}
                      >
                        <strong className="block text-sm">{value}</strong>
                        <span className="mt-1 block text-xs text-muted-foreground">{description}</span>
                      </button>
                    ))}
                  </div>
                  {template && (
                    <section className="mt-3 rounded-xl border border-border p-3">
                      <h3 className="mb-2 text-sm font-semibold">Document picker</h3>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {requestDocumentOptions[template].map((document) => {
                          const mandatory = Boolean(document.mandatory)
                          const conditional = Boolean(document.conditional)
                          const checked =
                            mandatory || selectedDocs.includes(document.id)

                          return (
                            <label
                              className={`flex items-start gap-2 rounded-lg p-2 text-sm ${
                                conditional ? 'bg-muted' : ''
                              }`}
                              key={document.id}
                            >
                              <input
                                type="checkbox"
                                className="peer sr-only"
                                checked={checked}
                                disabled={mandatory}
                                onChange={(event) => {
                                  setSelectedDocs((current) =>
                                    event.target.checked
                                      ? [...current, document.id]
                                      : current.filter((id) => id !== document.id)
                                  )
                                }}
                              />
                              <span
                                aria-hidden="true"
                                className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border shadow-sm transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 ${
                                  checked
                                    ? 'border-primary bg-primary text-primary-foreground'
                                    : 'border-primary bg-background text-transparent'
                                }`}
                              >
                                {checked && <Check size={10} strokeWidth={3} />}
                              </span>
                              <span>
                                {document.name}
                                <span className="block text-xs text-muted-foreground">
                                  {mandatory
                                    ? 'Mandatory'
                                    : conditional
                                      ? 'Auto-added by vendor answers · tick to always request'
                                      : 'Optional · request-specific'}
                                </span>
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </section>
                  )}
                  {errors.template && <p className="mt-1 text-xs text-destructive">{errors.template}</p>}
                </fieldset>

                {/* Modal Actions */}
                <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end sm:gap-0 sm:space-x-2">
                  <button
                    type="button"
                    className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-muted focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={closeDialog}
                    disabled={loading}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={
                      loading ||
                      emailLookup.status === 'checking' ||
                      emailLookup.status === 'existing'
                    }
                  >
                    {loading ? 'Sending...' : 'Send invitation'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
      {zohoApprovalState && createPortal(
        <div className="fixed inset-0 z-[10000] grid place-items-center bg-slate-950/55 p-4">
          <section
            className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="zoho-approval-title"
            aria-describedby="zoho-approval-description"
          >
            <div className={`mx-auto grid size-12 place-items-center rounded-full ${
              zohoApprovalState.status === 'success'
                ? 'bg-emerald-100 text-emerald-700'
                : zohoApprovalState.status === 'error'
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-primary/10 text-primary'
            }`}>
              {zohoApprovalState.status === 'success'
                ? <Check size={22} aria-hidden="true" />
                : zohoApprovalState.status === 'error'
                  ? <X size={22} aria-hidden="true" />
                  : <RefreshCw size={21} className="animate-spin" aria-hidden="true" />}
            </div>
            <h2 id="zoho-approval-title" className="mt-4 text-center text-lg font-semibold">
              {zohoApprovalState.status === 'success'
                ? 'Shared with Zoho Books'
                : zohoApprovalState.status === 'error'
                  ? 'Could not complete approval'
                  : 'Sending vendor details'}
            </h2>
            <p
              id="zoho-approval-description"
              className={`mt-2 text-center text-sm ${
                zohoApprovalState.status === 'error'
                  ? 'text-destructive'
                  : 'text-muted-foreground'
              }`}
              role={zohoApprovalState.status === 'error' ? 'alert' : 'status'}
            >
              {zohoApprovalState.status === 'success'
                ? 'Vendor details were shared and the request is now awaiting ERP confirmation.'
                : zohoApprovalState.status === 'error'
                  ? zohoApprovalState.message
                  : 'Please wait while Zoho Books receives the approved business profile. Bank details, tax identifiers, and document links are not included.'}
            </p>
            {zohoApprovalState.status === 'error' && (
              <button
                type="button"
                onClick={() => setZohoApprovalState(null)}
                className="mt-5 w-full rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted"
              >
                Close
              </button>
            )}
          </section>
        </div>,
        document.body
      )}
      </div>
  )
}
