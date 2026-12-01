
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  Download,
  Eye,
  ExternalLink,
  FileText,
  Flag,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Copy,
  X,
} from 'lucide-react'

import { validateVendorRegistration } from './validation'
import useToast from '../../../../../hooks/useToast'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')
const reviewDraftStorageKey = 'dmc-aorf-review-drafts'
const minExpiryDate = formatShortDate(new Date())
const maxExpiryDate = new Date(
  Date.now() + 60 * 24 * 60 * 60 * 1000
).toISOString().slice(0, 10)
const requestInputClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm'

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

// Document Preview
function VendorDocumentPreview({ document, accessToken, onClose }) {
  const isImage =
    document.contentType.startsWith('image/') ||
    /\.(jpe?g|png|gif|webp)(?:$|[?#])/i.test(document.url)

  const isPdf =
    document.contentType === 'application/pdf' ||
    /\.pdf(?:$|[?#])/i.test(document.url)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewError, setPreviewError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''

    fetch(document.url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}))
          throw new Error(result.message || 'Unable to load this document.')
        }

        return response.blob()
      })
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob)
        setPreviewUrl(objectUrl)
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.error('Vendor document preview error:', error)
          setPreviewError(error.message || 'Unable to load this document.')
        }
      })

    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [accessToken, document.url])

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <section
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-card shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${document.label}`}
      >
        <header className="flex items-center gap-3 border-b border-border p-4">
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground" aria-hidden="true">
            {isImage ? <ImageIcon size={20} /> : <FileText size={20} />}
          </div>

          <div className="min-w-0 flex-1">
            <span className="block text-[10px] font-semibold tracking-widest text-muted-foreground">DOCUMENT PREVIEW</span>
            <strong>{document.label}</strong>
            <span className="block truncate text-xs text-muted-foreground">
              {document.fileName}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {previewUrl && (
              <a
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={15} aria-hidden="true" />
                Open original
              </a>
            )}

            <button
              type="button"
              className="rounded-lg px-3 py-2 hover:bg-muted"
              onClick={onClose}
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 place-items-center overflow-auto bg-slate-100 p-4">
          {previewError ? (
            <p className="text-sm text-destructive" role="alert">{previewError}</p>
          ) : !previewUrl ? (
            <p className="text-sm text-muted-foreground" role="status">Loading document...</p>
          ) : isImage ? (
            <img
              src={previewUrl}
              alt={document.label}
              className="max-h-[70vh] max-w-full object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={previewUrl}
              title={`Preview of ${document.label}`}
              className="h-[70vh] w-full"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-lg bg-card p-6 text-center text-sm text-muted-foreground">
              <FileText size={38} aria-hidden="true" />
              <strong>Preview not available</strong>
              <span>Open the original file to view this format.</span>
            </div>
          )}
        </div>

        <footer className="flex justify-between border-t border-border p-3 text-xs text-muted-foreground">
          {isPdf ? 'PDF document' : isImage ? 'Image document' : 'Document'}
          <span>View-only preview</span>
        </footer>
      </section>
    </div>
  )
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
  const [template, setTemplate] = useState('Domestic')
  const [selectedDocs, setSelectedDocs] = useState([])
  const [expiresOn, setExpiresOn] = useState(getDefaultExpiryDate)
  const [reviewExpiresOn, setReviewExpiresOn] = useState(getDefaultExpiryDate)

  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [fetchError, setFetchError] = useState('')
  const [downloadError, setDownloadError] = useState('')

  const [viewingDocument, setViewingDocument] = useState(null)
  const [query, setQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('In Process + Under Review')
  const [inviteLinks, setInviteLinks] = useState({})
  const [reviewNotes, setReviewNotes] = useState('')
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

  const [loading, setLoading] = useState(false)
  const [fetchLoading, setFetchLoading] = useState(true)

  const activeInvite = inviteId
    ? invites.find((invite) => invite.id === inviteId)
    : null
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
  const fetchInvitations = useCallback(async (showToast = false) => {
    try {
      setFetchLoading(true)
      setFetchError('')

      const response = await fetch(
        `${API_BASE_URL}/invitations`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )

      const result = await readApiResponse(response)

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
      console.error('Fetch Invitations Error:', error)

      setFetchError(
        error.message || 'Unable to fetch invitations'
      )
    } finally {
      setFetchLoading(false)
    }
  }, [accessToken, inviteId, toast])

  // Initial API Call
  useEffect(() => {
    fetchInvitations()
  }, [fetchInvitations])

  // Close Modal
  const closeDialog = () => {
    setInviteOpen(false)

    setDownloadError('')
    setViewingDocument(null)

    setContactName('')
    setCompany('')
    setEmail('')
    setTemplate('Domestic')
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

    try {
      setLoading(true)

      const response = await fetch(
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
      setTemplate('Domestic')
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

    try {
      const response = await fetch(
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
      toast(result.message || 'Associate request updated.', 'success')
    } catch (error) {
      console.error('Associate request update error:', error)
      setApiError(error.message || 'Unable to update associate request.')
      toast(error.message || 'Unable to update associate request.', 'error')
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

    return matchesStatus && searchText.includes(query.trim().toLowerCase())
  })

  const dialogInvite = activeInvite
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
    const editorOpen = editingCorrectionField?.fieldKey === fieldKey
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
        {editorOpen && (
          <>
            <button
              type="button"
              className="fixed inset-0 z-40 cursor-default bg-transparent"
              onClick={() => setEditingCorrectionField(null)}
              aria-label="Close correction popup"
            />
            <div
              className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] space-y-3 rounded-xl border border-border bg-card p-4 text-left shadow-xl"
              role="dialog"
              aria-label={`Raise correction for ${label}`}
            >
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-sm font-semibold">Raise correction</h4>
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
              <label className="grid gap-1.5 text-xs font-medium">
                Correction type
                <select
                  value={editingCorrectionField.category}
                  onChange={(event) => updateCorrectionEditor({ category: event.target.value })}
                  className="rounded-lg border border-input bg-card px-3 py-2 text-sm"
                >
                  {correctionCategories.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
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
                    onClick={() => removeCorrectionFlag(fieldKey)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </>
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
          </p>
        )}
      </div>
    )
  }
  const renderRequestedDocuments = () => {
    const documents = (requestDocumentOptions[dialogInvite.template] || [])
      .filter((document) => document.mandatory ||
        isDocumentRequiredForInvite(dialogInvite, document.id))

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

            return (
              <li className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-0" key={document.id}>
                <span className="min-w-0">
                  <span className="block font-medium">{document.name}</span>
                  <span className={`block text-xs ${uploaded ? 'text-emerald-700' : 'text-destructive'}`}>
                    {uploaded ? 'Uploaded' : 'Missing'}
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
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">My AORF requests</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite associates, track their registration and ERP creation.
          </p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-primary-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setInviteOpen(true)}
        >
          <span aria-hidden="true" className="text-xl leading-none">+</span>
          Associate Registration Request
        </button>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {filterOptions.map((filter) => (
          <button
            type="button"
            key={filter}
            onClick={() => setActiveFilter(filter)}
            aria-pressed={activeFilter === filter}
            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
              activeFilter === filter
                ? 'border-primary bg-primary text-white'
                : 'border-border bg-card text-foreground hover:bg-muted'
            }`}
          >
            {filter}
            <span className={activeFilter === filter ? 'text-white/80' : 'text-muted-foreground'}>
              {getStatusCount(filter)}
            </span>
          </button>
        ))}
      </div>

      <section className="w-full min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          <Search size={20} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search reference, company, email"
            aria-label="Search reference, company, email"
            className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
            onClick={() => fetchInvitations(true)}
            disabled={fetchLoading}
            aria-label={fetchLoading ? 'Refreshing requests' : 'Refresh requests'}
          >
            <RefreshCw
              className={fetchLoading ? 'animate-spin' : ''}
              size={16}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{fetchLoading ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        <div className="relative min-w-0 max-w-full overflow-x-auto">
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
                      {inviteLinks[invite.id] &&
                        ['In Process', 'Correction Required'].includes(invite.status) && (
                          <a
                            href={inviteLinks[invite.id]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                            aria-label={`View vendor form for ${invite.reference}`}
                            title="Open vendor view and OTP authentication"
                          >
                            <ExternalLink size={15} aria-hidden="true" />
                            Vendor View
                          </a>
                        )}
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
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                        onClick={() => copyInvitationLink(invite)}
                        disabled={!inviteLinks[invite.id]}
                        aria-label="Copy vendor link"
                        title={inviteLinks[invite.id] ? 'Copy vendor link' : 'Link unavailable until requests are refreshed'}
                      >
                        <Copy size={15} aria-hidden="true" />
                        Copy link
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
            <div className={`mb-5 flex items-center gap-3 border-b border-border pb-4 ${
              inviteId ? 'justify-between' : 'pr-10'
            }`}>
              <div className="flex min-w-0 items-center gap-3">
              {inviteId && (
                <button
                  type="button"
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium text-primary hover:bg-muted"
                  onClick={() => navigate('/dashboard/vendor-registration')}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  Requests
                </button>
              )}
              {!dialogInvite && (
                <div className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                  <FileText size={18} aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                {inviteId && (
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                    Review workspace
                  </p>
                )}
                <h2 className="text-lg font-semibold leading-none tracking-tight" id="vendor-dialog-title">
                  {dialogInvite
                    ? inviteId ? dialogInvite.company : `${dialogInvite.reference} · Review request`
                    : 'Associate Registration Request'}
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  {dialogInvite
                    ? inviteId
                      ? `${dialogInvite.reference} · ${dialogInvite.template} · Revision ${dialogInvite.revision} · ${dialogInvite.email}`
                      : 'Review submitted details, documents, and onboarding status.'
                    : 'Send an AORF invitation to a new associate.'}
                </p>
              </div>
              </div>
              {inviteId && dialogInvite && (
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                  statusClass[dialogInvite.status] || 'bg-muted text-muted-foreground'
                }`}>
                  {dialogInvite.status}
                </span>
              )}

              {!inviteId && <button
                type="button"
                className="absolute right-4 top-4 inline-flex size-8 items-center justify-center rounded-sm text-muted-foreground opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none"
                onClick={closeDialog}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>}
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

                {dialogInvite.reviewNotes && (
                  <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                    <strong>Latest review note:</strong> {dialogInvite.reviewNotes}
                  </div>
                )}

                {!inviteId && dialogInvite.corrections.length > 0 && (
                  <section className="mt-4 rounded-lg border border-border p-3">
                    <h3 className="text-sm font-semibold">Correction flags</h3>
                    <ul className="mt-2 space-y-2">
                      {dialogInvite.corrections.map((correction) => (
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
                            <dl className="grid gap-3 sm:grid-cols-2">
                              {sectionFields.map(renderReviewField)}
                            </dl>
                          </section>
                        )
                      })
                    : (
                      <dl className="grid gap-3 sm:grid-cols-2">
                        {reviewFields.map(renderReviewField)}
                      </dl>
                    )
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No registration data was returned by the API.
                  </p>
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
                        <ul className="mt-2 space-y-1">
                          {correctionFlags.map((flag) => (
                            <li key={flag.fieldKey} className="text-xs leading-5">
                              <strong>{flag.label}</strong> · {flag.category}: {flag.comment}
                            </li>
                          ))}
                        </ul>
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
                        Approve for ERP creation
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

                {['In Process', 'Correction Required', 'Expired'].includes(dialogInvite.status) && (
                  <section className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-card">
                    <h3 className="font-semibold">Resend registration link</h3>
                    <p className="text-sm text-muted-foreground">
                      {dialogInvite.status === 'In Process'
                        ? 'Waiting for the associate to complete registration.'
                        : dialogInvite.status === 'Correction Required'
                          ? 'Waiting for the associate to resubmit the requested corrections.'
                          : 'This invitation has expired.'}
                      {' '}Set a new expiry date and email a fresh secure link.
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
                  <h3 className="font-semibold">History</h3>
                  {dialogInvite.history.length ? (
                    <ol className="mt-3 space-y-3 border-l border-border pl-4">
                      {dialogInvite.history.slice().reverse().map((entry, index) => (
                        <li className="relative text-sm" key={`${entry._id || entry.text}-${index}`}>
                          <span className="absolute -left-[1.35rem] top-1 size-2 rounded-full bg-primary" />
                          <p>{entry.text}</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {entry.by} · {formatDate(entry.createdAt)}
                          </p>
                        </li>
                      ))}
                    </ol>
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
                  <VendorDocumentPreview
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

                  <label className="grid gap-1.5 text-sm font-medium leading-none">
                    Invite email ID *
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        setErrors((current) => ({ ...current, email: '' }))
                      }}
                      aria-invalid={Boolean(errors.email)}
                      className={requestInputClass}
                    />
                    {errors.email && <span className="text-xs text-destructive">{errors.email}</span>}
                  </label>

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
                    disabled={loading}
                  >
                    {loading ? 'Sending...' : 'Send invitation'}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
      </div>
  )
}
