import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock3,
  ContactRound,
  Eye,
  Files,
  Handshake,
  Landmark,
  LockKeyhole,
  LogOut,
  Save,
  Ship,
  Upload,
} from 'lucide-react'
import Select from '../../components/common/Select'
import DocumentPreview from '../../components/common/DocumentPreview'
import LogoutConfirmDialog from '../../components/common/LogoutConfirmDialog'
import { authenticatedFetch } from '../../config/authenticatedFetch'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')
const MAX_FILE_SIZE = 10 * 1024 * 1024
const MAX_CORRECTION_REPLY_LENGTH = 500
const COUNTRIES_API_URL = 'https://countries.dev'
const IFSC_API_URL = 'https://ifsc.razorpay.com'
const normalizeIfsc = (value) => String(value || '').replace(/\s/g, '').toUpperCase()
const inputClass =
  'w-full rounded-2xl border border-input bg-card px-4 py-3 text-base shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted'
const currencyOptions = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY', 'AUD']
const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/
const normalizeLocationName = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/^(state|province|region|territory) of\s+/i, '')
  .trim()
  .toLowerCase()

const documentOptions = {
  Domestic: [
    { id: 'pan', name: 'PAN proof', mandatory: true },
    { id: 'gst_cert', name: 'GST registration certificate (REG-06)' },
    { id: 'gst_nonreg', name: 'GST non-registration declaration' },
    { id: 'cheque', name: 'Cancelled cheque or bank verification letter', mandatory: true },
    { id: 'addr', name: 'Business address proof', mandatory: true },
    { id: 'coi', name: 'Certificate of incorporation' },
    { id: 'deed', name: 'Partnership deed' },
    { id: 'prop', name: 'Proprietorship proof' },
    { id: 'udyam', name: 'Udyam registration certificate' },
    { id: 'msme_decl', name: 'MSME status declaration', mandatory: true },
    { id: 'rpd', name: 'Related-party declaration' },
    { id: 'tds', name: 'Lower / nil TDS certificate' },
    { id: 'trade', name: 'Trade licence' },
    { id: 'agreement', name: 'Signed vendor agreement' },
    { id: 'fssai', name: 'FSSAI, BIS or other regulatory licences' },
  ],
  Overseas: [
    { id: 'brc', name: 'Business registration certificate', mandatory: true },
    { id: 'vat', name: 'VAT registration certificate' },
    { id: 'addr', name: 'Registered business address proof', mandatory: true },
    { id: 'bank', name: 'Bank account confirmation letter', mandatory: true },
    { id: 'trc', name: 'Tax Residency Certificate' },
    { id: 'form10f', name: 'Tax residency information form (10F)' },
    { id: 'nope', name: 'No Permanent Establishment declaration' },
    { id: 'rpd', name: 'Related-party declaration' },
    { id: 'export', name: 'Export licence' },
    { id: 'agreement', name: 'Signed supplier agreement' },
  ],
}

const baseSteps = [
  {
    key: 'business',
    title: 'Business Profile',
    subtitle: 'Tell us about your business and the goods or services supplied.',
    fields: [
      { name: 'legalName', label: 'Legal business name', required: true },
      { name: 'tradeName', label: 'Trade name / DBA' },
      {
        name: 'entityType',
        label: 'Legal entity type',
        type: 'select',
        options: ['Private Limited Company', 'Public Limited Company', 'LLP', 'Partnership', 'Proprietorship', 'Trust', 'Other'],
        required: true,
      },
      { name: 'entityOther', label: 'Specify entity type', requiredWhen: (data) => data.entityType === 'Other', showWhen: (data) => data.entityType === 'Other' },
      {
        name: 'supplyType',
        label: 'What do you supply?',
        type: 'select',
        options: ['Goods', 'Services', 'Both'],
        required: true,
      },
      { name: 'registrationNumber', label: 'Business registration number' },
      { name: 'website', label: 'Website' },
      { name: 'supplierCategory', label: 'Supplier category' },
    ],
  },
  {
    key: 'address',
    title: 'Address & Contact Details',
    subtitle: 'Provide registered and billing addresses and your business contacts.',
    fields: [
      { name: 'registeredAddress', label: 'Registered address', type: 'textarea', required: true },
      { name: 'country', label: 'Country', type: 'country', required: true },
      { name: 'stateRegion', label: 'State / region', required: true },
      { name: 'city', label: 'City', required: true },
      { name: 'postalCode', label: 'Postal code', required: true },
      { name: 'billingDiff', label: 'Is the billing address different?', type: 'select', options: ['No', 'Yes'], required: true },
      { name: 'billingAddress', label: 'Billing address', type: 'textarea', requiredWhen: (data) => data.billingDiff === 'Yes', showWhen: (data) => data.billingDiff === 'Yes' },
      { name: 'primaryContactName', label: 'Primary contact name', required: true },
      { name: 'primaryContactEmail', label: 'Primary contact email', type: 'email', required: true, readOnly: true },
      { name: 'countryCode', label: 'Phone country code', type: 'phoneCode', required: true },
      { name: 'primaryContactPhone', label: 'Primary contact phone', type: 'tel', required: true },
      { name: 'accountsContact', label: 'Accounts contact name' },
      { name: 'signatoryName', label: 'Authorized signatory name' },
      { name: 'signatoryDesignation', label: 'Authorized signatory designation' },
    ],
  },
  {
    key: 'tax',
    title: 'Statutory & Tax Information',
    subtitle: 'Complete the tax and statutory fields for your registration template.',
    fields: [],
  },
  {
    key: 'banking',
    title: 'Banking Information',
    subtitle: 'Enter the account details used for supplier payments.',
    fields: [
      { name: 'beneficiaryName', label: 'Account beneficiary name', required: true },
      { name: 'bankName', label: 'Bank name', required: true },
      { name: 'accountNumber', label: 'Bank account number', required: true, template: 'Domestic' },
      { name: 'accountNumberConfirm', label: 'Confirm bank account number', required: true, template: 'Domestic' },
      { name: 'ifsc', label: 'IFSC code', required: true, template: 'Domestic' },
      { name: 'branch', label: 'Bank branch', template: 'Domestic' },
      { name: 'iban', label: 'IBAN', required: true, template: 'Overseas' },
      { name: 'swiftBic', label: 'SWIFT / BIC code', required: true, template: 'Overseas' },
      { name: 'bankAddress', label: 'Bank address', type: 'textarea', required: true, template: 'Overseas' },
      { name: 'bankAddress', label: 'Bank address', type: 'textarea', template: 'Domestic' },
      { name: 'bankCity', label: 'Bank city', template: 'Domestic' },
      { name: 'bankDistrict', label: 'Bank district', template: 'Domestic' },
      { name: 'bankState', label: 'Bank state', template: 'Domestic' },
      { name: 'intermediaryBankDetails', label: 'Intermediary bank details', type: 'textarea', template: 'Overseas' },
      {
        name: 'paymentCurrency',
        label: 'Payment currency',
        type: 'select',
        options: currencyOptions,
        required: true,
      },
    ],
  },
  {
    key: 'commercial',
    title: 'Commercial & Supply Information',
    subtitle: 'Describe your supply and commercial preferences.',
    fields: [
      {
        name: 'preferredBillingCurrency',
        label: 'Preferred billing currency',
        type: 'select',
        options: currencyOptions,
        required: true,
      },
      { name: 'supplyDescription', label: 'Description of goods or services', type: 'textarea', required: true },
      { name: 'paymentTerms', label: 'Payment terms', type: 'select', options: ['As per agreement', '30 days', '45 days', '60 days', 'Other'], required: true },
      { name: 'purchaseContact', label: 'DMC purchase / business contact' },
    ],
  },
  {
    key: 'import',
    title: 'Import & Logistics',
    subtitle: 'Complete logistics details when your registration includes goods.',
    fields: [
      { name: 'dispatchCountry', label: 'Dispatch country', type: 'country', requiredWhen: (data) => ['Goods', 'Both'].includes(data.supplyType), showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
      { name: 'countryOfOrigin', label: 'Country of origin', type: 'country', requiredWhen: (data) => ['Goods', 'Both'].includes(data.supplyType), showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
      { name: 'incoterm', label: 'Incoterm', requiredWhen: (data) => ['Goods', 'Both'].includes(data.supplyType), showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
      { name: 'namedPlace', label: 'Named place / port', showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
      { name: 'hsCodes', label: 'HS codes', type: 'textarea', showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
    ],
  },
  {
    key: 'documents',
    title: 'Document Submission',
    subtitle: 'Upload the requested documents. PDF, JPG and PNG files up to 10 MB are accepted.',
    fields: [],
  },
  {
    key: 'declarations',
    title: 'Declarations & Submission',
    subtitle: 'Review and confirm the declarations before submitting your registration.',
    fields: [
      { name: 'relatedParty', label: 'Is your business related to DMC or its employees?', type: 'select', options: ['No', 'Yes'], required: true },
      { name: 'relatedPartyDetails', label: 'Provide related-party details', type: 'textarea', requiredWhen: (data) => data.relatedParty === 'Yes', showWhen: (data) => data.relatedParty === 'Yes' },
      { name: 'declarantName', label: 'Name of authorized declarant', required: true },
      { name: 'declarantDesignation', label: 'Declarant designation', required: true },
      { name: 'dataConsent', label: 'I consent to DMC processing the information provided.', type: 'checkbox', required: true },
      { name: 'commEmail', label: 'I agree to receive communications by email.', type: 'checkbox' },
      { name: 'commSms', label: 'I agree to receive communications by SMS.', type: 'checkbox' },
      { name: 'commWhatsapp', label: 'I agree to receive communications by WhatsApp.', type: 'checkbox' },
      { name: 'commCall', label: 'I agree to receive communications by phone.', type: 'checkbox' },
      { name: 'tradeTerms', label: 'I have reviewed and accept the applicable trade terms.', type: 'checkbox', required: true },
      { name: 'privacyAccepted', label: 'I have read and accept the privacy notice.', type: 'checkbox', required: true },
      { name: 'accuracyConfirmed', label: 'I confirm the information provided is complete and accurate.', type: 'checkbox', required: true },
    ],
  },
]

const defaultFormData = (email, contactName, companyName) => ({
  legalName: companyName || '',
  primaryContactName: contactName || '',
  country: '',
  countryCode: '',
  primaryContactEmail: email || '',
  billingDiff: 'No',
  relatedParty: 'No',
  gstRegistered: 'No',
  msmeRegistered: 'No',
  lowerTds: 'No',
  vatRegistered: 'No',
  treatyClaim: 'No',
  indianPanApplicable: 'No',
  noPermanentEstablishment: 'No',
  dataConsent: false,
  tradeTerms: false,
  privacyAccepted: false,
  accuracyConfirmed: false,
})

function getSteps(template, formData, countries, regions) {
  const complianceFields = template === 'Domestic'
    ? [
        { name: 'panNumber', label: 'PAN number', required: true },
        { name: 'gstRegistered', label: 'Are you registered for GST?', type: 'select', options: ['No', 'Yes'], required: true },
        { name: 'gstin', label: 'GSTIN', requiredWhen: (data) => data.gstRegistered === 'Yes', showWhen: (data) => data.gstRegistered === 'Yes' },
        { name: 'gstState', label: 'GST state', requiredWhen: (data) => data.gstRegistered === 'Yes', showWhen: (data) => data.gstRegistered === 'Yes' },
        { name: 'msmeRegistered', label: 'Are you registered as an MSME?', type: 'select', options: ['No', 'Yes'], required: true },
        { name: 'udyamNumber', label: 'Udyam registration number', requiredWhen: (data) => data.msmeRegistered === 'Yes', showWhen: (data) => data.msmeRegistered === 'Yes' },
        { name: 'msmeClass', label: 'MSME classification', type: 'select', options: ['Micro', 'Small', 'Medium'], requiredWhen: (data) => data.msmeRegistered === 'Yes', showWhen: (data) => data.msmeRegistered === 'Yes' },
        { name: 'lowerTds', label: 'Do you have a lower / nil TDS certificate?', type: 'select', options: ['No', 'Yes'], required: true },
        { name: 'lowerTdsCertificate', label: 'Lower / nil TDS certificate number', requiredWhen: (data) => data.lowerTds === 'Yes', showWhen: (data) => data.lowerTds === 'Yes' },
      ]
    : [
        { name: 'foreignTin', label: 'Foreign tax identification number', required: true },
        { name: 'vatRegistered', label: 'Are you registered for VAT / GST?', type: 'select', options: ['No', 'Yes'], required: true },
        { name: 'vatId', label: 'VAT / GST registration number', requiredWhen: (data) => data.vatRegistered === 'Yes', showWhen: (data) => data.vatRegistered === 'Yes' },
        { name: 'treatyClaim', label: 'Are you claiming tax treaty relief?', type: 'select', options: ['No', 'Yes'], required: true },
        { name: 'residencyCountry', label: 'Country of tax residency', type: 'country', requiredWhen: (data) => data.treatyClaim === 'Yes', showWhen: (data) => data.treatyClaim === 'Yes' },
        { name: 'trcValidity', label: 'Tax Residency Certificate validity', requiredWhen: (data) => data.treatyClaim === 'Yes', showWhen: (data) => data.treatyClaim === 'Yes' },
        { name: 'indianPanApplicable', label: 'Is an Indian PAN applicable?', type: 'select', options: ['No', 'Yes'], required: true },
        { name: 'indianPan', label: 'Indian PAN', requiredWhen: (data) => data.indianPanApplicable === 'Yes', showWhen: (data) => data.indianPanApplicable === 'Yes' },
        { name: 'noPermanentEstablishment', label: 'Do you confirm no permanent establishment in India?', type: 'select', options: ['No', 'Yes'], required: true },
      ]

  const visibleSteps = baseSteps.filter(
    (step) => template !== 'Domestic' || step.key !== 'import'
  )

  return visibleSteps.map((step) => {
    const index = baseSteps.indexOf(step)
    let fields = index === 2
      ? complianceFields
      : step.fields.filter((field) => !field.template || field.template === template)
    fields = fields.map((field) => {
      if (field.name === 'stateRegion') {
        const regionOptions = [...regions]
        if (
          formData.stateRegion &&
          !regionOptions.some((region) => region.value === formData.stateRegion)
        ) {
          regionOptions.push({
            value: formData.stateRegion,
            label: formData.stateRegion,
          })
        }
        return {
          ...field,
          type: 'select',
          isRegion: true,
          options: regionOptions,
        }
      }
      if (field.type === 'country') {
        return {
          ...field,
          isCountry: true,
          type: 'select',
          options: countries.map((country) => ({
            value: country.name,
            label: country.name,
          })),
        }
      }
      if (field.type === 'phoneCode') {
        return {
          ...field,
          type: 'select',
          options: countries.flatMap((country) =>
            country.callingCodes.map((callingCode) => ({
              value: `+${callingCode.replace(/\D/g, '')}`,
              label: `+${callingCode.replace(/\D/g, '')} · ${country.name}`,
            }))
          ),
        }
      }
      if (field.name === 'paymentCurrency' || field.name === 'preferredBillingCurrency') {
        return { ...field, options: currencyOptions }
      }
      return field
    })
    return {
      ...step,
      sectionNumber: index + 1,
      fields: fields.filter((field) => !field.showWhen || field.showWhen(formData)),
    }
  })
}

function getRequiredDocuments(template, selectedDocs, data) {
  const requiredIds = new Set([
    ...(template === 'Domestic'
      ? ['pan', 'cheque', 'addr', 'msme_decl', 'rpd']
      : ['brc', 'addr', 'bank', 'rpd']),
    ...(selectedDocs || []),
  ])

  if (template === 'Domestic') {
    requiredIds.add(data.gstRegistered === 'Yes' ? 'gst_cert' : 'gst_nonreg')
    if (
      (typeof data.entityType === 'string' && data.entityType.includes('Company')) ||
      data.entityType === 'LLP'
    ) requiredIds.add('coi')
    if (data.entityType === 'Partnership') requiredIds.add('deed')
    if (data.entityType === 'Proprietorship') requiredIds.add('prop')
    if (data.msmeRegistered === 'Yes') requiredIds.add('udyam')
    if (data.lowerTds === 'Yes') requiredIds.add('tds')
  } else {
    if (data.vatRegistered === 'Yes') requiredIds.add('vat')
    if (data.treatyClaim === 'Yes') {
      requiredIds.add('trc')
      requiredIds.add('form10f')
    }
    if (data.noPermanentEstablishment === 'Yes') requiredIds.add('nope')
    if (['Goods', 'Both'].includes(data.supplyType)) requiredIds.add('export')
  }
  if (data.relatedParty === 'Yes') requiredIds.add('rpd')

  const options = documentOptions[template] || []
  return options.filter((document) => requiredIds.has(document.id))
}

async function readJson(response) {
  const result = await response.json().catch(() => null)
  if (!result || typeof result !== 'object') {
    throw new Error('The server returned an invalid response.')
  }
  if (!response.ok) {
    throw new Error(result.message || 'The request could not be completed.')
  }
  return result
}

const requiredDataFields = (steps, data) => steps.flatMap((step) =>
  step.fields
    .filter((field) => field.required || field.requiredWhen?.(data))
    .map((field) => field.name)
)

async function createRegistrationPdf(steps, data, documents) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF()
  const margin = 15
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  let y = margin

  const addLine = (text, bold = false) => {
    const lines = pdf.splitTextToSize(String(text), pageWidth - margin * 2)
    if (y + lines.length * 6 > pageHeight - margin) {
      pdf.addPage()
      y = margin
    }
    pdf.setFont('helvetica', bold ? 'bold' : 'normal')
    pdf.text(lines, margin, y)
    y += lines.length * 6 + 2
  }

  addLine('Associate Registration Request', true)
  addLine(`Generated: ${new Date().toLocaleString()}`)
  steps.forEach((step) => {
    addLine(step.title, true)
    step.fields.forEach((field) => {
      if (field.name === 'accountNumberConfirm') return
      const value = data[field.name]
      if (value !== undefined && value !== '') {
        addLine(`${field.label}: ${typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value}`)
      }
    })
  })
  addLine('Document submissions', true)
  documents.forEach(({ label, fileName }) => addLine(`${label}: ${fileName || 'Not provided'}`))

  return pdf.output('blob')
}

const sectionIcons = {
  business: Building2,
  address: ContactRound,
  tax: Landmark,
  banking: Banknote,
  commercial: Handshake,
  import: Ship,
  documents: Files,
  declarations: ClipboardCheck,
}

function VendorPortalHeader({ onLogout }) {
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)

  return (
    <>
      <header className="aorf-header text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-7">
          <div className="flex items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl bg-white/95 p-1.5">
              <img src="/dmc-logo-mark.png" alt="" className="size-full object-contain" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-wide">DMC</p>
              <p className="text-xs text-white/85">Vendor Registration Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm">
              <LockKeyhole size={15} />
              Secure registration
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={() => setLogoutDialogOpen(true)}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-2 text-xs font-semibold transition hover:bg-white/20 sm:px-4 sm:text-sm"
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            )}
          </div>
        </div>
      </header>
      {onLogout && (
        <LogoutConfirmDialog
          open={logoutDialogOpen}
          accountLabel="vendor registration"
          onCancel={() => setLogoutDialogOpen(false)}
          onConfirm={() => {
            setLogoutDialogOpen(false)
            onLogout()
          }}
        />
      )}
    </>
  )
}

export default function VendorAorfWizard({
  token,
  email,
  registrationToken,
  invitation,
  initialStep = 0,
  onComplete,
  onLogout,
}) {
  const template = invitation?.template === 'Overseas' ? 'Overseas' : 'Domestic'
  const [formData, setFormData] = useState(() => defaultFormData(
    email,
    invitation?.contactName,
    invitation?.companyName
  ))
  const [savedDocuments, setSavedDocuments] = useState({})
  const [corrections, setCorrections] = useState(invitation?.corrections || [])
  const [expandedFeedbackId, setExpandedFeedbackId] = useState('')
  const [replyDrafts, setReplyDrafts] = useState({})
  const [editingReplyId, setEditingReplyId] = useState('')
  const [replySaving, setReplySaving] = useState('')
  const [vendorReviewNotes, setVendorReviewNotes] = useState(invitation?.reviewNotes || '')
  const [selectedFiles, setSelectedFiles] = useState({})
  const [uploadingDocuments, setUploadingDocuments] = useState({})
  const [documentUploadErrors, setDocumentUploadErrors] = useState({})
  const [stepIndex, setStepIndex] = useState(initialStep)
  const [showOverview, setShowOverview] = useState(true)
  const [loadingDraft, setLoadingDraft] = useState(true)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitBlockedOpen, setSubmitBlockedOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [previewDocument, setPreviewDocument] = useState(null)
  const [documentError, setDocumentError] = useState('')
  const [countries, setCountries] = useState([])
  const [countriesLoading, setCountriesLoading] = useState(true)
  const [countriesError, setCountriesError] = useState('')
  const [regions, setRegions] = useState([])
  const [regionsLoading, setRegionsLoading] = useState(false)
  const [regionsError, setRegionsError] = useState('')
  const [postalLookup, setPostalLookup] = useState({ status: 'idle', message: '' })
  const [ifscLookup, setIfscLookup] = useState({ code: '', status: 'idle', message: '' })
  const [submitted, setSubmitted] = useState(
    invitation?.status === 'Under Review'
  )
  const [lastSavedAt, setLastSavedAt] = useState(null)
  const version = useRef(0)
  const saveInFlight = useRef(null)
  const postalLookupRequest = useRef({ id: 0, controller: null })
  const ifscLookupRequest = useRef({ id: 0, controller: null })
  const selectedCountry = countries.find((country) => country.name === formData.country)
  const selectedCountryCode = selectedCountry?.alpha2Code || ''
  const steps = getSteps(template, formData, countries, regions)
  const requestedDocuments = getRequiredDocuments(
    template,
    invitation?.selectedDocs,
    formData
  )
  const editableStatuses = ['Pending', 'In Process', 'OTP Verified', 'Correction Required']
  const editable = !invitation?.status || editableStatuses.includes(invitation.status)

  useEffect(() => () => {
    if (previewDocument?.url?.startsWith('blob:')) {
      URL.revokeObjectURL(previewDocument.url)
    }
  }, [previewDocument])

  useEffect(() => {
    const controller = new AbortController()
    const loadCountries = async () => {
      setCountriesLoading(true)
      setCountriesError('')
      try {
        const response = await fetch(
          `${COUNTRIES_API_URL}/countries?fields=name,alpha2Code,callingCodes&limit=300`,
          { signal: controller.signal }
        )
        if (!response.ok) throw new Error('Unable to load country and calling-code data.')
        const result = await response.json()
        if (!Array.isArray(result)) throw new Error('Country data response was invalid.')

        const validCountries = result.filter((country) =>
          typeof country.name === 'string' &&
          /^[A-Z]{2}$/.test(country.alpha2Code) &&
          Array.isArray(country.callingCodes)
        )
        if (!validCountries.length) throw new Error('No country data was returned.')
        setCountries(validCountries)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setCountriesError(requestError.message || 'Unable to load country data.')
        }
      } finally {
        if (!controller.signal.aborted) setCountriesLoading(false)
      }
    }

    loadCountries()
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const loadRegions = async () => {
      setRegions([])
      setRegionsError('')
      if (!selectedCountryCode) {
        setRegionsLoading(false)
        return
      }

      setRegionsLoading(true)
      try {
        const response = await fetch(
          `${COUNTRIES_API_URL}/places?country=${selectedCountryCode}&class=A&limit=100`,
          { signal: controller.signal }
        )
        if (!response.ok) throw new Error('Unable to load states and regions.')
        const result = await response.json()
        if (!Array.isArray(result)) throw new Error('State and region data response was invalid.')

        const seen = new Set()
        const availableRegions = result
          .filter((place) => place.featureCode === 'ADM1')
          .map((place) => {
            const name = String(place.name || place.asciiName || '')
              .replace(/^(state|province|region|territory) of\s+/i, '')
              .trim()
            return { value: name, label: name }
          })
          .filter((region) => {
            const normalizedName = region.value.toLocaleLowerCase()
            if (!region.value || seen.has(normalizedName)) return false
            seen.add(normalizedName)
            return true
          })
          .sort((first, second) => first.label.localeCompare(second.label))

        if (!availableRegions.length) {
          setRegionsError('No region list is available for this country. You can enter one manually.')
          return
        }
        setRegions(availableRegions)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setRegionsError(
            `${requestError.message || 'Unable to load state and region data.'} You can enter one manually.`
          )
        }
      } finally {
        if (!controller.signal.aborted) setRegionsLoading(false)
      }
    }

    loadRegions()
    return () => controller.abort()
  }, [selectedCountryCode])

  useEffect(() => {
    const controller = new AbortController()
    const loadDraft = async () => {
      if (!token || !registrationToken) {
        setError('Vendor registration access is missing. Sign in again to continue.')
        setLoadingDraft(false)
        return
      }

      try {
        const response = await authenticatedFetch(`${API_BASE_URL}/invitations/${token}/draft`, {
          headers: { Authorization: `Bearer ${registrationToken}` },
          signal: controller.signal,
        })
        const result = await readJson(response)
        const savedRegistrationData = result.registrationData || {}
        setFormData({
          ...defaultFormData(
            email,
            invitation?.contactName,
            invitation?.companyName
          ),
          ...savedRegistrationData,
          accountNumberConfirm: result.invitation?.accountNumberConfirmed
            ? savedRegistrationData.accountNumber || ''
            : '',
        })
        setSavedDocuments(result.documents || {})
        setCorrections(result.corrections || [])
        setVendorReviewNotes(result.invitation?.reviewNotes || '')
        if (
          result.invitation?.updatedAt &&
          Object.keys(result.registrationData || {}).length > 0
        ) {
          setLastSavedAt(new Date(result.invitation.updatedAt))
        }
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(requestError.message || 'Unable to load your saved registration.')
        }
      } finally {
        if (!controller.signal.aborted) setLoadingDraft(false)
      }
    }

    loadDraft()
    return () => controller.abort()
  }, [
    email,
    invitation?.companyName,
    invitation?.contactName,
    registrationToken,
    template,
    token,
  ])

  const saveDraft = useCallback(async (data, files) => {
    if (saveInFlight.current) await saveInFlight.current

    const savedVersion = version.current
    const payload = new FormData()
    payload.append('registrationData', JSON.stringify(data))
    Object.entries(files).forEach(([id, file]) => {
      payload.append(`requestDoc_${id}`, file)
    })

    const request = (async () => {
      const response = await authenticatedFetch(`${API_BASE_URL}/invitations/${token}/draft`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${registrationToken}` },
        body: payload,
      })
      const result = await readJson(response)
      setSavedDocuments(result.documents || {})
      setLastSavedAt(new Date())
      setError(result.cleanupWarning || '')
      setSelectedFiles((current) => {
        const remaining = { ...current }
        Object.entries(files).forEach(([id, file]) => {
          if (remaining[id] === file) delete remaining[id]
        })
        return remaining
      })
      setDocumentUploadErrors((current) => {
        const remaining = { ...current }
        Object.keys(files).forEach((id) => delete remaining[id])
        return remaining
      })
      if (savedVersion === version.current) {
        setDirty(false)
      }
    })()
    saveInFlight.current = request
    try {
      await request
    } finally {
      saveInFlight.current = null
    }
  }, [registrationToken, token])

  const saveCorrectionReply = async (correction) => {
    const correctionId = correction._id || correction.id
    const reply = String(
      replyDrafts[correctionId] ?? correction.vendorReply ?? ''
    ).trim()
    if (!correctionId || !reply) {
      setError('Enter a response before saving.')
      return
    }
    if (reply.length > MAX_CORRECTION_REPLY_LENGTH) {
      setError(`Your response cannot exceed ${MAX_CORRECTION_REPLY_LENGTH} characters.`)
      return
    }

    setReplySaving(String(correctionId))
    setError('')
    try {
      const response = await authenticatedFetch(
        `${API_BASE_URL}/invitations/${token}/corrections/${correctionId}/reply`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${registrationToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ reply }),
        }
      )
      const result = await readJson(response)
      setCorrections((current) => current.map((item) => (
        String(item._id || item.id) === String(correctionId)
          ? {
              ...item,
              vendorReply: result.correction.vendorReply,
              vendorReplyAt: result.correction.vendorReplyAt,
            }
          : item
      )))
      setReplyDrafts((current) => ({ ...current, [correctionId]: reply }))
      setEditingReplyId('')
    } catch (requestError) {
      setError(requestError.message || 'Unable to save your response.')
    } finally {
      setReplySaving('')
    }
  }

  const openDocument = (fieldName, document) => {
    if (!document) {
      setDocumentError('This document is unavailable.')
      return
    }

    setDocumentError('')
    const invitationId = invitation?.id || invitation?._id || token
    const url = new URL(
      `${API_BASE_URL}/invitations/vendor/${encodeURIComponent(invitationId)}/documents/${encodeURIComponent(fieldName)}`,
      window.location.origin
    )
    setPreviewDocument({
      name: document.originalName || document.filename || 'Vendor document',
      fileName: document.originalName || document.filename || 'Vendor document',
      contentType: document.mimeType || '',
      url: url.href,
    })
  }

  const previewSelectedDocument = (file) => {
    setDocumentError('')
    setPreviewDocument({
      name: file.name,
      fileName: file.name,
      contentType: file.type,
      url: URL.createObjectURL(file),
    })
  }

  useEffect(() => {
    const hasUploadingDocuments = Object.values(uploadingDocuments).some(Boolean)
    const hasFailedPendingUpload = Object.keys(selectedFiles).some(
      (id) => Boolean(documentUploadErrors[id])
    )
    if (
      !dirty ||
      loadingDraft ||
      !editable ||
      submitted ||
      hasUploadingDocuments ||
      hasFailedPendingUpload
    ) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      setSaving(true)
      setError('')
      saveDraft(formData, selectedFiles)
        .catch((requestError) => {
          setError(requestError.message || 'Unable to save your draft.')
          setDocumentUploadErrors((current) => {
            const updated = { ...current }
            Object.keys(selectedFiles).forEach((id) => {
              updated[id] = requestError.message || 'Unable to upload this document.'
            })
            return updated
          })
        })
        .finally(() => setSaving(false))
    }, 800)

    return () => window.clearTimeout(timer)
  }, [
    dirty,
    editable,
    formData,
    loadingDraft,
    saveDraft,
    selectedFiles,
    submitted,
    documentUploadErrors,
    uploadingDocuments,
  ])

  const markDirty = () => {
    version.current += 1
    setDirty(true)
    setError('')
  }

  const lookupPostalCode = async () => {
    const postalCode = String(formData.postalCode || '').trim()
    const country = countries.find((item) => item.name === formData.country)
    if (!postalCode || !country) return null
    if (
      ['success', 'applied', 'not-found'].includes(postalLookup.status) &&
      postalLookup.postalCode === postalCode &&
      postalLookup.country === country.name
    ) {
      return null
    }

    postalLookupRequest.current.controller?.abort()
    const requestId = postalLookupRequest.current.id + 1
    const controller = new AbortController()
    postalLookupRequest.current = { id: requestId, controller }
    setPostalLookup({ status: 'loading', message: 'Looking up postal code…' })

    try {
      const response = await fetch(
        `${COUNTRIES_API_URL}/postal/${country.alpha2Code}/${encodeURIComponent(postalCode)}`,
        { signal: controller.signal }
      )
      if (requestId !== postalLookupRequest.current.id) return null
      if (response.status === 404) {
        setPostalLookup({
          status: 'not-found',
          postalCode,
          country: country.name,
          message: `Postal code ${postalCode} was not found for ${country.name}. Please verify it or enter the location manually.`,
        })
        return null
      }
      if (!response.ok) throw new Error('Postal code lookup is unavailable for this location.')
      const places = await response.json()
      if (requestId !== postalLookupRequest.current.id) return null
      if (!Array.isArray(places) || places.length === 0) {
        setPostalLookup({
          status: 'not-found',
          postalCode,
          country: country.name,
          message: `No location was found for postal code ${postalCode}. Please verify it or enter the location manually.`,
        })
        return null
      }
      const place = places[0]
      const city = place.placeName || ''
      const stateRegion = place.admin1?.name || ''
      if (!city && !stateRegion) {
        setPostalLookup({
          status: 'error',
          postalCode,
          country: country.name,
          message: `Postal code ${postalCode} was found, but no city or region details were returned. Enter the location manually.`,
        })
        return null
      }
      setPostalLookup({
        status: 'success',
        postalCode,
        country: country.name,
        city,
        stateRegion,
        message: [city, stateRegion].filter(Boolean).join(', '),
      })
      return null
    } catch (requestError) {
      if (
        requestError.name === 'AbortError' ||
        requestId !== postalLookupRequest.current.id
      ) return null
      setPostalLookup({
        status: 'error',
        postalCode,
        country: country.name,
        message: `We couldn't verify postal code ${postalCode}. ${requestError.message || 'Please verify it or enter the location manually.'}`,
      })
      return null
    } finally {
      if (requestId === postalLookupRequest.current.id) {
        postalLookupRequest.current = { id: requestId, controller: null }
      }
    }
  }

  const applyPostalSuggestion = () => {
    const country = countries.find((item) => item.name === formData.country)
    if (
      postalLookup.status !== 'success' ||
      postalLookup.postalCode !== String(formData.postalCode || '').trim() ||
      postalLookup.country !== country?.name
    ) return

    setFormData((previous) => ({
      ...previous,
      ...(postalLookup.city ? { city: postalLookup.city } : {}),
      ...(postalLookup.stateRegion ? { stateRegion: postalLookup.stateRegion } : {}),
    }))
    setErrors((previous) => ({
      ...previous,
      ...(postalLookup.city ? { city: '' } : {}),
      ...(postalLookup.stateRegion ? { stateRegion: '' } : {}),
    }))
    setPostalLookup({
      ...postalLookup,
      status: 'applied',
      message: `Added ${[postalLookup.city, postalLookup.stateRegion].filter(Boolean).join(', ')} from the postal-code lookup.`,
    })
    markDirty()
  }

  const lookupIfsc = async (value) => {
    const code = normalizeIfsc(value)
    if (!code) return null
    if (ifscLookup.code === code && ifscLookup.status === 'success') {
      return {
        bankName: formData.bankName,
        branch: formData.branch,
        bankAddress: formData.bankAddress,
        bankCity: formData.bankCity,
        bankDistrict: formData.bankDistrict,
        bankState: formData.bankState,
      }
    }
    if (!ifscPattern.test(code)) {
      setIfscLookup({
        code,
        status: 'invalid',
        message: 'Enter a valid 11-character IFSC code.',
      })
      return null
    }

    ifscLookupRequest.current.controller?.abort()
    const requestId = ifscLookupRequest.current.id + 1
    const controller = new AbortController()
    ifscLookupRequest.current = { id: requestId, controller }
    setIfscLookup({ code, status: 'loading', message: 'Verifying IFSC code…' })

    try {
      const response = await fetch(
        `${IFSC_API_URL}/${encodeURIComponent(code)}`,
        { signal: controller.signal }
      )
      const details = await response.json().catch(() => null)
      if (!response.ok || normalizeIfsc(details?.IFSC) !== code) {
        throw new Error('IFSC code was not found. Check the code and try again.')
      }
      if (requestId !== ifscLookupRequest.current.id) return null

      const bankDetails = {
        bankName: details.BANK || formData.bankName || '',
        branch: details.BRANCH || formData.branch || '',
        bankAddress: details.ADDRESS || formData.bankAddress || '',
        bankCity: details.CITY || formData.bankCity || '',
        bankDistrict: details.DISTRICT || formData.bankDistrict || '',
        bankState: details.STATE || formData.bankState || '',
        paymentCurrency: 'INR',
      }
      setFormData((previous) => ({ ...previous, ...bankDetails }))
      version.current += 1
      setDirty(true)
      setIfscLookup({
        code,
        status: 'success',
        message: `Verified · ${details.BANK}${details.BRANCH ? ` · ${details.BRANCH}` : ''}`,
      })
      setErrors((previous) => ({ ...previous, ifsc: '' }))
      return bankDetails
    } catch (requestError) {
      if (
        requestError.name === 'AbortError' ||
        requestId !== ifscLookupRequest.current.id
      ) return null
      setIfscLookup({
        code,
        status: 'error',
        message: requestError.message || 'Unable to verify this IFSC code.',
      })
      return null
    } finally {
      if (requestId === ifscLookupRequest.current.id) {
        ifscLookupRequest.current = { id: requestId, controller: null }
      }
    }
  }

  const handleFieldChange = (event) => {
    const { name, type, checked } = event.target
    const value = name === 'ifsc'
      ? normalizeIfsc(event.target.value)
      : event.target.value
    if (name === 'country') {
      const request = postalLookupRequest.current
      request.controller?.abort()
      postalLookupRequest.current = { id: request.id + 1, controller: null }
      setPostalLookup({ status: 'idle', message: '' })
      const selectedCountry = countries.find((country) => country.name === value)
      const callingCode = selectedCountry?.callingCodes.find((code) => /\d/.test(code))
      setFormData((previous) => ({
        ...previous,
        country: value,
        countryCode: callingCode ? `+${callingCode.replace(/\D/g, '')}` : previous.countryCode,
        city: '',
        stateRegion: '',
        postalCode: '',
      }))
    } else if (name === 'postalCode') {
      const request = postalLookupRequest.current
      request.controller?.abort()
      postalLookupRequest.current = { id: request.id + 1, controller: null }
      setPostalLookup({ status: 'idle', message: '' })
      setFormData((previous) => ({
        ...previous,
        [name]: value,
      }))
    } else if (name === 'city' || name === 'stateRegion') {
      setPostalLookup((current) => current.status === 'applied'
        ? { ...current, status: 'success' }
        : current)
      setFormData((previous) => ({
        ...previous,
        [name]: value,
      }))
    } else if (name === 'accountNumber') {
      setFormData((previous) => ({
        ...previous,
        accountNumber: value,
        accountNumberConfirm: '',
      }))
      setErrors((previous) => ({
        ...previous,
        accountNumberConfirm: '',
      }))
    } else {
      setFormData((previous) => ({
        ...previous,
        [name]: type === 'checkbox' ? checked : value,
      }))
    }
    if (name === 'ifsc') {
      const request = ifscLookupRequest.current
      request.controller?.abort()
      ifscLookupRequest.current = { id: request.id + 1, controller: null }
      setIfscLookup({ code: '', status: 'idle', message: '' })
    }
    setErrors((previous) => ({ ...previous, [name]: '' }))
    markDirty()
  }

  const validateStep = async (index, includeDocuments = false) => {
    const nextErrors = {}
    let validatedData = { ...formData }

    if (steps[index].fields.some((field) => field.name === 'postalCode')) {
      await lookupPostalCode()
    }

    if (steps[index].fields.some((field) => field.name === 'ifsc')) {
      const bankDetails = await lookupIfsc(formData.ifsc)
      if (bankDetails) {
        validatedData = { ...validatedData, ...bankDetails }
      } else {
        nextErrors.ifsc = ifscPattern.test(normalizeIfsc(formData.ifsc))
          ? 'Verify this IFSC code before continuing.'
          : 'Enter a valid 11-character IFSC code.'
      }
    }

    steps[index].fields.forEach((field) => {
      if (field.name === 'ifsc' && nextErrors.ifsc) return
      const value = validatedData[field.name]
      if (
        (field.required || field.requiredWhen?.(validatedData)) &&
        (field.type === 'checkbox' ? value !== true : !String(value || '').trim())
      ) {
        nextErrors[field.name] = 'This field is required.'
      }
      if (
        field.name === 'primaryContactEmail' &&
        value &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
      ) {
        nextErrors[field.name] = 'Enter a valid email address.'
      }
    })

    if (includeDocuments) {
      requestedDocuments.forEach((document) => {
        if (!selectedFiles[document.id] && !savedDocuments[`requestDoc_${document.id}`]) {
          nextErrors[`requestDoc_${document.id}`] = 'Upload this document to continue.'
        }
      })
    }

    setErrors((previous) => ({ ...previous, ...nextErrors }))
    return {
      valid: Object.keys(nextErrors).length === 0,
      data: validatedData,
    }
  }

  const saveBeforeContinue = async () => {
    const currentStep = steps[stepIndex]
    const validation = await validateStep(
      stepIndex,
      currentStep.key === 'documents' || stepIndex === steps.length - 1
    )
    if (!validation.valid) return null
    const dataToSave = validation.data
    const hasAutofill = Object.keys(dataToSave).some(
      (field) => dataToSave[field] !== formData[field]
    )

    if (dirty || hasAutofill || Object.keys(selectedFiles).length > 0) {
      setSaving(true)
      try {
        await saveDraft(dataToSave, selectedFiles)
      } catch (requestError) {
        setError(requestError.message || 'Unable to save your draft.')
        return null
      } finally {
        setSaving(false)
      }
    }
    return dataToSave
  }

  const handleContinue = async () => {
    if (
      stepIndex === steps.length - 1 &&
      sectionChecks.some((section) => section.missingItems.length > 0)
    ) {
      setSubmitBlockedOpen(true)
      setError('')
      return
    }

    const validatedData = await saveBeforeContinue()
    if (!validatedData) return

    if (stepIndex < steps.length - 1) {
      setStepIndex((current) => current + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const missingField = requiredDataFields(steps, validatedData).find((field) => {
      const value = validatedData[field]
      return typeof value === 'boolean' ? !value : !String(value || '').trim()
    })
    if (missingField) {
      const fieldStep = steps.findIndex((step) =>
        step.fields.some((field) => field.name === missingField)
      )
      setStepIndex(Math.max(fieldStep, 0))
      setErrors((previous) => ({
        ...previous,
        [missingField]: 'Complete this required field before submitting.',
      }))
      setError('Complete the required fields before submitting your registration.')
      return
    }

    if (
      template === 'Domestic' &&
      validatedData.accountNumber !== validatedData.accountNumberConfirm
    ) {
      setStepIndex(3)
      setErrors((previous) => ({
        ...previous,
        accountNumberConfirm: 'Account numbers do not match.',
      }))
      setError('Confirm that the bank account numbers match.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const payload = new FormData()
      payload.append('registrationData', JSON.stringify(validatedData))
      const documentRows = requestedDocuments.map((document) => ({
        label: document.name,
        fileName: selectedFiles[document.id]?.name ||
          savedDocuments[`requestDoc_${document.id}`]?.originalName ||
          savedDocuments[`requestDoc_${document.id}`]?.filename ||
          savedDocuments[`requestDoc_${document.id}`] ||
          '',
      }))
      const registrationPdf = await createRegistrationPdf(steps, validatedData, documentRows)
      payload.append('registrationPdf', registrationPdf, 'registration.pdf')
      const response = await authenticatedFetch(`${API_BASE_URL}/invitations/${token}/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrationToken}` },
        body: payload,
      })
      const result = await readJson(response)
      setSavedDocuments(result.data?.documents || {})
      setCorrections((current) => current.map((correction) => ({
        ...correction,
        status: 'addressed',
      })))
      setSubmitted(true)
      onComplete?.(result.senderNotification)
    } catch (requestError) {
      setError(requestError.message || 'Unable to submit your registration.')
    } finally {
      setSubmitting(false)
    }
  }

  const uploadDocumentFile = async (documentId, file) => {
    setSelectedFiles((previous) => ({ ...previous, [documentId]: file }))
    setErrors((previous) => ({ ...previous, [`requestDoc_${documentId}`]: '' }))
    setDocumentUploadErrors((previous) => ({ ...previous, [documentId]: '' }))
    setUploadingDocuments((previous) => ({ ...previous, [documentId]: true }))
    setError('')
    markDirty()

    try {
      await saveDraft(formData, { [documentId]: file })
    } catch (requestError) {
      const message = requestError.message || 'Unable to upload this document.'
      setDocumentUploadErrors((previous) => ({ ...previous, [documentId]: message }))
      setError(message)
    } finally {
      setUploadingDocuments((previous) => ({ ...previous, [documentId]: false }))
    }
  }

  const chooseFile = (documentId, event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const extension = file.name.split('.').pop()?.toLowerCase()
    if (!['pdf', 'jpg', 'jpeg', 'png'].includes(extension)) {
      setErrors((previous) => ({
        ...previous,
        [`requestDoc_${documentId}`]: 'Choose a PDF, JPG or PNG file.',
      }))
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setErrors((previous) => ({
        ...previous,
        [`requestDoc_${documentId}`]: 'Files must be 10 MB or smaller.',
      }))
      return
    }

    uploadDocumentFile(documentId, file)
  }

  const handleManualSave = async () => {
    setSaving(true)
    setError('')
    try {
      await saveDraft(formData, selectedFiles)
    } catch (requestError) {
      setError(requestError.message || 'Unable to save your draft.')
    } finally {
      setSaving(false)
    }
  }

  const currentStep = steps[stepIndex]
  const hasUploadingDocuments = Object.values(uploadingDocuments).some(Boolean)
  const sectionChecks = steps.map((step) => {
    const requiredFields = step.fields.filter(
      (field) => field.required || field.requiredWhen?.(formData)
    )
    const missingFields = requiredFields
      .filter((field) => {
        const value = formData[field.name]
        return field.type === 'checkbox'
          ? value !== true
          : !String(value ?? '').trim()
      })
      .map((field) => field.label)
    const missingDocuments = step.key === 'documents'
      ? requestedDocuments
          .filter((document) => !savedDocuments[`requestDoc_${document.id}`])
          .map((document) => document.name)
      : []
    const missingItems = [...missingFields, ...missingDocuments]
    const total = requiredFields.length +
      (step.key === 'documents' ? requestedDocuments.length : 0)
    const completed = total - missingItems.length
    return {
      step,
      missingItems,
      completed,
      total,
      done: total > 0 && missingItems.length === 0,
    }
  })
  const sectionProgress = sectionChecks
  const incompleteSections = sectionChecks
    .map((section, index) => ({ ...section, index }))
    .filter((section) => section.missingItems.length > 0)
  const canSubmitRegistration = incompleteSections.length === 0
  const completedSections = sectionProgress.filter(
    (progress) => progress.done || progress.total === 0
  ).length
  const progressPercent = steps.length
    ? Math.round((completedSections / steps.length) * 100)
    : 0
  const flaggedSections = new Set(
    corrections
      .filter((correction) => correction.status !== 'addressed')
      .map((correction) => Number(correction.step))
  )
  const getSectionStatusLabel = (index) => {
    const progress = sectionProgress[index]
    const step = steps[index]
    if (flaggedSections.has(step.sectionNumber)) return 'Review requested'
    if (progress.total === 0) return 'Not required'
    if (progress.done) return `Complete · ${progress.completed}/${progress.total}`
    if (progress.completed > 0) return `In progress · ${progress.completed}/${progress.total}`
    return `Not started · 0/${progress.total}`
  }
  const mobileSectionOptions = steps.map((step, index) => ({
    value: String(index),
    label: `Section ${String(step.sectionNumber).padStart(2, '0')} · ${step.title} — ${getSectionStatusLabel(index)}`,
  }))
  const currentCorrections = corrections.filter(
    (correction) => Number(correction.step) === currentStep?.sectionNumber
  )
  const expiryLabel = invitation?.expiresAt
    ? new Date(invitation.expiresAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Not specified'
  const openSection = (index) => {
    setSubmitBlockedOpen(false)
    setExpandedFeedbackId('')
    setStepIndex(index)
    setShowOverview(false)
    setError('')
    window.requestAnimationFrame(() => {
      document
        .getElementById('vendor-registration-current-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
  const returnToOverview = () => {
    setShowOverview(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const renderReviewerCorrection = (correction, index, canReply) => {
    const correctionId = correction._id || correction.id
    const itemKey = String(
      correctionId || `${correction.fieldKey}-${correction.revision}-${index}`
    )
    const expanded = expandedFeedbackId === itemKey
    const sectionIndex = steps.findIndex(
      (step) => step.sectionNumber === Number(correction.step)
    )
    const reply = replyDrafts[itemKey] ?? correction.vendorReply ?? ''
    const editingReply = editingReplyId === itemKey

    return (
      <li key={itemKey} className="min-w-0 overflow-hidden rounded-xl border border-amber-200 bg-white/70">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={`reviewer-feedback-${index}`}
          onClick={() => setExpandedFeedbackId(expanded ? '' : itemKey)}
          className="flex w-full min-w-0 items-center justify-between gap-3 p-3 text-left transition hover:bg-amber-100/70 sm:p-4"
        >
          <span className="min-w-0 flex-1">
            <span className="block break-words text-sm font-semibold">
              {correction.label || correction.fieldKey}
            </span>
            <span className="mt-1 block break-words text-xs text-amber-900/80">
              {correction.category || 'Correction requested'}
              {correction.vendorReply ? ' · Response saved' : ''}
            </span>
          </span>
          <ChevronDown
            size={18}
            className={`shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        {expanded && (
          <div
            id={`reviewer-feedback-${index}`}
            className="min-w-0 space-y-3 border-t border-amber-200 px-3 py-3 sm:px-4"
          >
            {correction.comment && (
              <p className="break-words text-sm leading-6">
                {correction.comment}
              </p>
            )}
            {sectionIndex >= 0 && canReply && (
              <button
                type="button"
                onClick={() => openSection(sectionIndex)}
                className="text-xs font-semibold underline underline-offset-2"
              >
                Open section {correction.step}
              </button>
            )}
            {correction.vendorReply && !editingReply && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-emerald-900">
                    Response saved
                  </p>
                  {canReply && correctionId && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyDrafts((current) => ({
                          ...current,
                          [itemKey]: correction.vendorReply,
                        }))
                        setEditingReplyId(itemKey)
                      }}
                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Edit response
                    </button>
                  )}
                </div>
                <p className="mt-2 break-words text-sm leading-6 text-emerald-950">
                  {correction.vendorReply}
                </p>
              </div>
            )}
            {canReply && correctionId && (!correction.vendorReply || editingReply) && (
              <div className="min-w-0">
                <label
                  className="grid min-w-0 gap-1.5 text-xs font-semibold"
                  htmlFor={`correction-reply-${itemKey}`}
                >
                  Your response
                  <span className="font-normal text-amber-900/80">
                    Up to {MAX_CORRECTION_REPLY_LENGTH} characters
                  </span>
                  <textarea
                    id={`correction-reply-${itemKey}`}
                    value={reply}
                    maxLength={MAX_CORRECTION_REPLY_LENGTH}
                    rows={3}
                    onChange={(event) => {
                      setReplyDrafts((current) => ({
                        ...current,
                        [itemKey]: event.target.value,
                      }))
                    }}
                    className="w-full min-w-0 resize-y rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm font-normal text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    placeholder="Add a brief response to this correction."
                  />
                </label>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-normal text-amber-900/80">
                    {reply.length}/{MAX_CORRECTION_REPLY_LENGTH}
                  </span>
                  <button
                    type="button"
                    onClick={() => saveCorrectionReply(correction)}
                    disabled={
                      replySaving === String(correctionId) ||
                      !reply.trim() ||
                      reply.trim() === String(correction.vendorReply || '').trim()
                    }
                    className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {replySaving === String(correctionId) ? 'Saving response…' : 'Save response'}
                  </button>
                  {correction.vendorReply && editingReply && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyDrafts((current) => ({
                          ...current,
                          [itemKey]: correction.vendorReply,
                        }))
                        setEditingReplyId('')
                      }}
                      className="rounded-lg px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </li>
    )
  }

  useEffect(() => {
    if (!submitBlockedOpen) return undefined

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setSubmitBlockedOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [submitBlockedOpen])

  if (loadingDraft) {
    return (
      <div className="aorf-portal grid min-h-screen place-items-center p-4">
        <div className="rounded-3xl border border-border bg-card p-8 text-sm shadow-card" role="status">
          Loading your saved registration…
        </div>
      </div>
    )
  }

  if (submitted || !editable) {
    const submittedStatuses = new Set([
      'Under Review',
      'Completed',
      'Rejected',
      'ERP Pending',
      'ERP Failed',
      'Vendor Created',
    ])
    const registrationSubmitted = submitted || submittedStatuses.has(invitation?.status)
    const invitationExpired = invitation?.status === 'Expired'
    const readOnlyStep = steps[stepIndex] || steps[0]
    const submittedDocuments = Object.entries(savedDocuments)
      .filter(([, document]) => Boolean(document))

    return (
      <div className="aorf-portal min-h-screen">
        <VendorPortalHeader onLogout={onLogout} />
        <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-7 sm:py-9">
          <section className="rounded-3xl border border-border bg-card p-5 shadow-card sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-primary">
                  {invitation?.reference || 'Associate Registration Request'}
                </p>
                <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                  {registrationSubmitted
                    ? 'Registration submitted successfully'
                    : invitationExpired
                      ? 'Registration expired · view only'
                      : `Registration ${invitation?.status || 'is locked'}`}
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                  {registrationSubmitted
                    ? 'Your submitted details are available to view. Contact DMC if you need help with this request.'
                    : invitationExpired
                      ? 'Your saved registration is available in view-only mode because this invitation has expired. Contact the invitation sender to extend it if changes are needed.'
                      : 'This registration is currently view-only.'}
                  {invitation?.erpCode ? ` Vendor code: ${invitation.erpCode}.` : ''}
                </p>
              </div>
              {invitation?.expiresAt && (
                <div className="shrink-0 rounded-2xl bg-secondary/70 px-4 py-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
                    Invitation expiry
                  </p>
                  <p className="mt-1 font-bold">{expiryLabel}</p>
                </div>
              )}
            </div>
          </section>

          {(vendorReviewNotes || corrections.length > 0) && (
            <aside className="min-w-0 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 sm:p-5">
              <div className="flex min-w-0 items-start gap-2 sm:gap-3">
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold">Reviewer feedback</h2>
                  {vendorReviewNotes && <p className="mt-1 break-words whitespace-pre-line">{vendorReviewNotes}</p>}
                  {corrections.length > 0 && (
                    <ul className="mt-3 grid min-w-0 gap-2">
                      {corrections.map((correction, index) =>
                        renderReviewerCorrection(correction, index, false)
                      )}
                    </ul>
                  )}
                </div>
              </div>
            </aside>
          )}

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="grid gap-4 lg:grid-cols-[minmax(220px,280px)_minmax(0,1fr)] lg:items-start">
            <nav
              aria-label="Registration sections"
              className="flex gap-2 overflow-x-auto pb-2 lg:sticky lg:top-6 lg:block lg:space-y-2 lg:overflow-visible lg:pb-0"
            >
              {steps.map((step, index) => {
                const SectionIcon = sectionIcons[step.key] || Files
                const selected = index === stepIndex

                return (
                  <button
                    key={step.key}
                    type="button"
                    aria-current={selected ? 'step' : undefined}
                    onClick={() => setStepIndex(index)}
                    className={`flex min-w-[210px] flex-1 items-center gap-3 rounded-2xl border p-3 text-left transition lg:min-w-0 lg:w-full ${
                      selected
                        ? 'border-primary bg-primary/5 text-primary shadow-sm'
                        : 'border-border bg-card text-foreground hover:bg-muted/70'
                    }`}
                  >
                    <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                      selected ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'
                    }`}>
                      <SectionIcon size={17} aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{step.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {step.key === 'documents'
                          ? `${submittedDocuments.length} files`
                          : `${step.fields.filter((field) => field.name !== 'accountNumberConfirm').length} details`}
                      </span>
                    </span>
                  </button>
                )
              })}
            </nav>

            {readOnlyStep && (
              <section
                aria-labelledby="read-only-section-title"
                className="min-w-0 rounded-3xl border border-border bg-card p-5 shadow-card sm:p-8"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Registration details
                    </p>
                    <h2 id="read-only-section-title" className="mt-1 text-xl font-bold sm:text-2xl">
                      {readOnlyStep.title}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">{readOnlyStep.subtitle}</p>
                  </div>
                  <span className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-semibold text-muted-foreground">
                    View only
                  </span>
                </div>

                {readOnlyStep.key === 'documents' ? (
                  <div className="mt-5 space-y-3">
                    {submittedDocuments.map(([fieldName, document]) => (
                      <div
                        key={fieldName}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary/70 text-primary">
                            <Files size={18} aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block break-words text-sm font-semibold">
                              {document.originalName || document.filename || fieldName}
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              Submitted document
                            </span>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openDocument(fieldName, document)}
                          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
                        >
                          <Eye size={15} aria-hidden="true" />
                          View document
                        </button>
                      </div>
                    ))}
                    {submittedDocuments.length === 0 && (
                      <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
                        No documents are available for this registration.
                      </p>
                    )}
                  </div>
                ) : (
                  <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                    {readOnlyStep.fields
                      .filter((field) => field.name !== 'accountNumberConfirm')
                      .map((field) => {
                        const value = formData[field.name]
                        const displayValue = value === undefined || value === null || value === ''
                          ? 'Not provided'
                          : typeof value === 'boolean'
                            ? value ? 'Yes' : 'No'
                            : Array.isArray(value)
                              ? value.join(', ')
                              : typeof value === 'object'
                                ? Object.values(value).filter(Boolean).join(', ')
                                : String(value)

                        return (
                          <div key={field.name} className="min-w-0 rounded-2xl border border-border bg-muted/30 p-4">
                            <dt className="text-xs font-semibold text-muted-foreground">{field.label}</dt>
                            <dd className="mt-1 break-words text-sm font-medium text-foreground">
                              {displayValue}
                            </dd>
                          </div>
                        )
                      })}
                  </dl>
                )}
              </section>
            )}
          </div>
        </main>
        {previewDocument && (
          <DocumentPreview
            document={previewDocument}
            accessToken={registrationToken}
            onClose={() => setPreviewDocument(null)}
          />
        )}
      </div>
    )
  }

  if (!currentStep) {
    return (
      <div className="aorf-portal min-h-screen">
        <VendorPortalHeader onLogout={onLogout} />
        <main className="mx-auto max-w-4xl px-4 py-12 sm:px-7">
          <p className="rounded-2xl border border-red-200 bg-card p-6 text-sm text-red-700" role="alert">
            Unable to open this registration section. Refresh the invitation to continue.
          </p>
        </main>
      </div>
    )
  }

  return (
    <div className="aorf-portal min-h-screen">
      <VendorPortalHeader onLogout={onLogout} />
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-7 sm:py-9">
        {showOverview && (
          <div className="mb-6 rounded-3xl border border-border bg-card p-6 shadow-card sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <p className="text-sm font-semibold text-primary">
                {invitation?.reference || 'Associate Registration Request'}
              </p>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                Welcome, {invitation?.contactName || formData.primaryContactName || 'there'}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                Complete your supplier profile for {invitation?.companyName || formData.legalName || 'your business'}.
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                Invitation sent by <strong className="text-foreground">{invitation?.senderName || 'DMC'}</strong>
                {invitation?.senderCompanyName ? ` · ${invitation.senderCompanyName}` : ''}
                {invitation?.email ? ` · ${invitation.email}` : ''}
              </p>
            </div>
            <div className="min-w-52 rounded-2xl bg-secondary/70 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
                Registration status
              </p>
              <p className="mt-1 font-bold">{invitation?.status || 'In Process'}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Valid until {expiryLabel}
              </p>
            </div>
          </div>
          <div className="mt-6">
            <div className="flex items-center justify-between gap-3 text-xs font-semibold">
              <span>Registration progress</span>
              <span>{completedSections} of {steps.length} sections complete · {progressPercent}%</span>
            </div>
            <div
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label="Registration progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progressPercent}
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          </div>
        )}

        {showOverview && (vendorReviewNotes || corrections.length > 0) && (
          <aside className="mb-6 min-w-0 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 sm:p-5">
            <div className="flex min-w-0 items-start gap-2 sm:gap-3">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <h2 className="font-bold">Reviewer feedback</h2>
                {vendorReviewNotes && <p className="mt-1 break-words whitespace-pre-line">{vendorReviewNotes}</p>}
                {corrections.length > 0 && (
                  <ul className="mt-3 grid min-w-0 gap-2">
                    {corrections.map((correction, index) =>
                      renderReviewerCorrection(correction, index, editable)
                    )}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        )}

        {error && (
          <p className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        {showOverview ? (
          <section aria-labelledby="registration-sections-title">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-primary">Your registration</p>
                <h2 id="registration-sections-title" className="mt-1 text-2xl font-bold">
                  Registration sections
                </h2>
              </div>
              <p className="text-sm text-muted-foreground">
                Choose a section to start or continue
              </p>
            </div>
            <div className="mx-auto grid max-w-4xl gap-3">
              {steps.map((step, index) => {
                const Icon = sectionIcons[step.key] || Files
                const progress = sectionProgress[index]
                const flagged = flaggedSections.has(step.sectionNumber)
                const incomplete = progress.total > 0 && !progress.done
                return (
                  <button
                    key={step.key}
                    type="button"
                    onClick={() => openSection(index)}
                    className={`group flex w-full items-center gap-4 rounded-2xl border p-4 text-left shadow-card transition hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5 ${
                      incomplete
                        ? ' bg-amber-50/70 hover:border-amber-400'
                        : 'border-border bg-card hover:border-primary/60'
                    }`}
                  >
                    <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
                      incomplete
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-secondary text-secondary-foreground'
                    }`}>
                      <Icon size={21} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Section {String(step.sectionNumber).padStart(2, '0')}
                        </span>
                        <h3 className="text-sm font-bold group-hover:text-primary-deep sm:text-base">
                          {step.title}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                        {step.subtitle}
                      </p>
                    </div>
                    <div className="shrink-0 items-center gap-2 text-[10px] font-semibold sm:flex sm:text-xs">
                      {flagged ? (
                        <span className="inline-flex items-center gap-1.5 text-amber-700">
                          <AlertCircle size={14} /> <span className="hidden sm:inline">Review requested</span>
                        </span>
                      ) : progress.done ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700">
                          <CheckCircle2 size={14} /> <span className="hidden sm:inline">Complete</span>
                        </span>
                      ) : progress.total === 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Clock3 size={14} /> <span className="hidden sm:inline">Not required</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Clock3 size={14} /> <span className="hidden sm:inline">{progress.completed}/{progress.total || 0} required items</span>
                        </span>
                      )}
                    </div>
                    <ArrowRight size={17} className="shrink-0 text-primary transition group-hover:translate-x-1" />
                  </button>
                )
              })}
            </div>
          </section>
        ) : (
          <div className="mx-auto w-full max-w-7xl lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-6">
            <aside className="sticky top-6 hidden lg:block">
              <div className="max-h-[calc(100vh-3rem)] overflow-y-auto rounded-2xl border border-border bg-card p-4 shadow-card">
                <div className="mb-4">
                  <h2 className="text-sm font-bold">Registration sections</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {completedSections} of {steps.length} complete
                  </p>
                  <div
                    className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                    role="progressbar"
                    aria-label="Section completion"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercent}
                  >
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
                <nav aria-label="Registration sections" className="space-y-1.5">
                  {steps.map((step, index) => {
                    const Icon = sectionIcons[step.key] || Files
                    const progress = sectionProgress[index]
                    const flagged = flaggedSections.has(step.sectionNumber)
                    const incomplete = progress.total > 0 && !progress.done
                    const active = index === stepIndex
                    const statusLabel = getSectionStatusLabel(index)

                    return (
                      <button
                        key={step.key}
                        type="button"
                        aria-current={active ? 'step' : undefined}
                        onClick={() => openSection(index)}
                        className={`flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition ${
                          active
                            ? 'bg-primary/10 text-primary ring-1 ring-primary/20'
                            : incomplete
                              ? 'bg-amber-50 text-amber-950 hover:bg-amber-100'
                            : 'text-foreground hover:bg-muted'
                        }`}
                      >
                        <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                          flagged
                            ? 'bg-amber-100 text-amber-700'
                            : incomplete
                              ? 'bg-amber-100 text-amber-800'
                            : progress.done
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-secondary text-secondary-foreground'
                        }`}>
                          {flagged ? (
                            <AlertCircle size={16} aria-hidden="true" />
                          ) : progress.done ? (
                            <CheckCircle2 size={16} aria-hidden="true" />
                          ) : (
                            <Icon size={16} aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold leading-5">
                            {step.title}
                          </span>
                          <span className={`mt-0.5 block text-[11px] leading-4 ${
                            flagged
                              ? 'text-amber-700'
                              : progress.done
                                ? 'text-emerald-700'
                                : 'text-muted-foreground'
                          }`}>
                            {statusLabel}
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </nav>
              </div>
            </aside>

            <div className="min-w-0">
              <section
                id="vendor-registration-current-section"
                className="scroll-mt-6 overflow-visible rounded-3xl border border-border bg-card shadow-card"
              >
                <div className="border-b border-border px-5 py-6 sm:px-8">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={returnToOverview}
                      className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <ArrowLeft size={16} /> All sections
                    </button>
                    <span className="ml-auto hidden rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground lg:inline-flex">
                      {invitation?.template || template}
                    </span>
                    <div className="w-full lg:hidden">
                      <label
                        htmlFor="vendor-mobile-section-picker"
                        className="mb-1.5 block text-xs font-semibold text-muted-foreground"
                      >
                        Jump to section
                      </label>
                      <Select
                        id="vendor-mobile-section-picker"
                        name="section"
                        value={String(stepIndex)}
                        options={mobileSectionOptions}
                        onChange={(value) => openSection(Number(value))}
                        placeholder="Choose a section"
                        className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm shadow-sm"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
                      {(() => {
                        const Icon = sectionIcons[currentStep.key] || Files
                        return <Icon size={26} />
                      })()}
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-primary">
                        Section {String(currentStep.sectionNumber).padStart(2, '0')} of {String(baseSteps.length).padStart(2, '0')}
                      </p>
                      <h2 className="mt-1 text-xl font-bold sm:text-2xl">{currentStep.title}</h2>
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                        {currentStep.subtitle}
                      </p>
                    </div>
                  </div>
                  </div>
                </div>

                <div className="mx-auto max-w-3xl px-5 py-6 sm:px-8 sm:py-8">
                <p className="mb-5 text-xs text-muted-foreground" role="status">
                  {saving ? (
                    <span className="inline-flex items-center gap-2"><Save size={14} className="animate-pulse" /> Saving draft…</span>
                  ) : lastSavedAt ? (
                    <span className="inline-flex items-center gap-2"><CheckCircle2 size={14} /> Saved {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  ) : (
                    <span className="inline-flex items-center gap-2"><Clock3 size={14} /> Draft saves automatically</span>
                  )}
                </p>
                {vendorReviewNotes && (
                  <aside className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                    <h3 className="font-bold">Reviewer note</h3>
                    <p className="mt-1 whitespace-pre-line">{vendorReviewNotes}</p>
                  </aside>
                )}
                {currentCorrections.length > 0 && (
                  <aside className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={18} className="mt-0.5 shrink-0" />
                      <div>
                        <h3 className="font-bold">Changes requested for this section</h3>
                        <ul className="mt-2 space-y-2">
                          {currentCorrections.map((correction, index) => (
                            <li key={`${correction.fieldKey}-${correction.revision}-${index}`}>
                              <strong>{correction.label || correction.fieldKey}</strong>
                              {correction.comment ? ` — ${correction.comment}` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </aside>
                )}

                {currentStep.key === 'documents' ? (
                  <div className="space-y-3">
                    {documentError && (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                        {documentError}
                      </p>
                    )}
                    {requestedDocuments.map((document) => {
                      const fieldName = `requestDoc_${document.id}`
                      const selectedFile = selectedFiles[document.id]
                      const savedDocument = savedDocuments[fieldName]
                      const isUploading = Boolean(uploadingDocuments[document.id])
                      const uploadError = documentUploadErrors[document.id]
                      const fileName = selectedFiles[document.id]?.name ||
                        savedDocument?.originalName ||
                        savedDocument?.filename ||
                        savedDocument ||
                        ''
                      return (
                        <div key={document.id} className="rounded-2xl border border-border p-4 sm:p-5">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold">
                                {document.name}<span className="ml-1 text-red-600">*</span>
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                PDF, JPG or PNG · up to 10 MB
                              </p>
                              {fileName && (
                                <p className="mt-2 truncate text-sm text-muted-foreground">
                                  {fileName}
                                </p>
                              )}
                              {isUploading ? (
                                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary" role="status">
                                  <Clock3 size={14} className="animate-spin" /> Uploading to cloud…
                                </p>
                              ) : uploadError ? (
                                <p className="mt-2 text-xs font-semibold text-red-700" role="alert">
                                  Upload failed: {uploadError}
                                </p>
                              ) : selectedFile ? (
                                <p className="mt-2 text-xs font-semibold text-amber-700" role="status">
                                  Pending upload
                                </p>
                              ) : savedDocument ? (
                                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700" role="status">
                                  <CheckCircle2 size={14} /> Uploaded
                                </p>
                              ) : null}
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {(selectedFile || savedDocument) && (
                                <button
                                  type="button"
                                  onClick={() => (
                                    selectedFile
                                      ? previewSelectedDocument(selectedFile)
                                      : openDocument(fieldName, savedDocument)
                                  )}
                                  className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold text-foreground transition hover:bg-muted"
                                >
                                  <Eye size={16} />
                                  View
                                </button>
                              )}
                              {uploadError && selectedFile && (
                                <button
                                  type="button"
                                  disabled={isUploading}
                                  onClick={() => uploadDocumentFile(document.id, selectedFile)}
                                  className="rounded-xl border border-red-200 px-3 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                                >
                                  Retry upload
                                </button>
                              )}
                              <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-secondary px-3 py-2.5 text-sm font-semibold text-secondary-foreground transition hover:bg-secondary/80 ${
                                !editable || isUploading ? 'pointer-events-none opacity-50' : ''
                              }`}>
                                <Upload size={16} />
                                {fileName ? 'Replace file' : 'Choose file'}
                                <input
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png"
                                  disabled={!editable || isUploading}
                                  onChange={(event) => chooseFile(document.id, event)}
                                  className="sr-only"
                                />
                              </label>
                            </div>
                          </div>
                          {errors[fieldName] && (
                            <p className="mt-2 text-xs text-red-700">{errors[fieldName]}</p>
                          )}
                        </div>
                      )
                    })}
                    {requestedDocuments.length === 0 && (
                      <p className="rounded-2xl bg-muted p-5 text-sm text-muted-foreground">
                        No documents are required for this registration.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-5 md:grid-cols-2">
                    {currentStep.fields.map((field) => {
                      const value = formData[field.name] ?? ''
                      const required = field.required || field.requiredWhen?.(formData)
                      const className = `${inputClass} ${field.type === 'textarea' ? 'min-h-28 resize-y' : ''}`
                      const fullWidth = ['textarea', 'checkbox'].includes(field.type) ||
                        ['billingDiff', 'entityOther'].includes(field.name)
                      const postalSuggestion = [postalLookup.city, postalLookup.stateRegion]
                        .filter(Boolean)
                        .join(', ')
                      const enteredLocation = [formData.city, formData.stateRegion]
                        .filter(Boolean)
                        .join(', ')
                      const postalSuggestionDiffers = Boolean(
                        (postalLookup.city && normalizeLocationName(postalLookup.city) !== normalizeLocationName(formData.city)) ||
                        (postalLookup.stateRegion && normalizeLocationName(postalLookup.stateRegion) !== normalizeLocationName(formData.stateRegion))
                      )
                      const postalLocationMismatch = Boolean(
                        (postalLookup.city && formData.city && normalizeLocationName(postalLookup.city) !== normalizeLocationName(formData.city)) ||
                        (postalLookup.stateRegion && formData.stateRegion && normalizeLocationName(postalLookup.stateRegion) !== normalizeLocationName(formData.stateRegion))
                      )

                      return (
                        <div
                          key={field.name}
                          className={`grid content-start gap-2 text-sm font-semibold ${
                            fullWidth ? 'md:col-span-2' : ''
                          }`}
                        >
                          {field.type === 'checkbox' ? (
                            <label
                              htmlFor={`vendor-${field.name}`}
                              className="flex items-start gap-3 rounded-2xl border border-border bg-muted/30 p-4"
                            >
                              <input
                                id={`vendor-${field.name}`}
                                name={field.name}
                                type="checkbox"
                                checked={Boolean(value)}
                                onChange={handleFieldChange}
                                className="mt-0.5 size-4 accent-primary"
                              />
                              <span>
                                {field.label}
                                {required && <span className="ml-1 text-red-600">*</span>}
                                {errors[field.name] && (
                                  <span className="mt-1 block text-xs font-normal text-red-700">{errors[field.name]}</span>
                                )}
                              </span>
                            </label>
                          ) : (
                            <>
                              <span
                                id={`vendor-${field.name}-label`}
                                className="text-sm font-semibold"
                              >
                                {field.label}
                                {required && <span className="ml-1 text-red-600">*</span>}
                              </span>
                              {field.type === 'select' ? (
                                <Select
                                  id={`vendor-${field.name}`}
                                  name={field.name}
                                  value={value}
                                  onChange={(nextValue) => handleFieldChange({
                                    target: { name: field.name, value: nextValue, type: 'select-one' },
                                  })}
                                  className={className}
                                  required={Boolean(required)}
                                  options={field.options || []}
                                  placeholder={`Select ${field.label.toLowerCase()}`}
                                  labelledBy={`vendor-${field.name}-label`}
                                  invalid={Boolean(errors[field.name])}
                                  allowCustom={field.isRegion}
                                  disabled={
                                    (field.isCountry && countriesLoading) ||
                                    (field.isRegion && (!formData.country || regionsLoading))
                                  }
                                />
                              ) : field.type === 'textarea' ? (
                                <textarea
                                  id={`vendor-${field.name}`}
                                  name={field.name}
                                  value={value}
                                  onChange={handleFieldChange}
                                  placeholder={field.placeholder || ''}
                                  readOnly={field.readOnly || false}
                                  className={className}
                                  required={Boolean(required)}
                                />
                              ) : (
                                <input
                                  id={`vendor-${field.name}`}
                                  name={field.name}
                                  type={field.type || 'text'}
                                  value={value}
                                  onChange={handleFieldChange}
                                  onBlur={
                                    field.name === 'postalCode'
                                      ? lookupPostalCode
                                      : field.name === 'ifsc'
                                        ? (event) => lookupIfsc(event.currentTarget.value)
                                        : undefined
                                  }
                                  placeholder={field.placeholder || ''}
                                  readOnly={field.readOnly || false}
                                  disabled={['city', 'stateRegion'].includes(field.name) && !formData.country}
                                  maxLength={field.name === 'ifsc' ? 22 : undefined}
                                  autoCapitalize={field.name === 'ifsc' ? 'characters' : undefined}
                                  aria-invalid={Boolean(errors[field.name])}
                                  className={className}
                                  required={Boolean(required)}
                                />
                              )}
                              {field.isCountry && countriesLoading && (
                                <span className="text-xs font-normal text-muted-foreground" role="status">
                                  Loading country and calling-code data…
                                </span>
                              )}
                              {field.isCountry && countriesError && (
                                <span className="text-xs font-normal text-red-700" role="alert">
                                  {countriesError} Refresh the page to try again.
                                </span>
                              )}
                              {field.isRegion && regionsLoading && (
                                <span className="text-xs font-normal text-muted-foreground" role="status">
                                  Loading states and regions…
                                </span>
                              )}
                              {field.isRegion && regionsError && (
                                <span className="text-xs font-normal text-amber-700" role="status">
                                  {regionsError}
                                </span>
                              )}
                              {['city', 'stateRegion'].includes(field.name) && !formData.country && (
                                <span className="text-xs font-normal text-muted-foreground">
                                  Select a country before entering the {field.label.toLowerCase()}.
                                </span>
                              )}
                              {field.name === 'postalCode' && postalLookup.message && (
                                postalLookup.status === 'success' ? (
                                  <div
                                    className={`flex flex-col gap-2 rounded-xl border p-3 text-xs font-normal sm:flex-row sm:items-center sm:justify-between ${
                                      postalLocationMismatch
                                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                                        : 'border-sky-200 bg-sky-50 text-sky-950'
                                    }`}
                                    role="status"
                                  >
                                    <span>
                                      {postalLocationMismatch
                                        ? `This postal code maps to ${postalSuggestion}, but the entered location is ${enteredLocation}. Use the suggested location?`
                                        : postalSuggestionDiffers
                                          ? `This postal code maps to ${postalSuggestion}. Add this location to the address?`
                                          : `Postal code location matches the entered address: ${postalSuggestion}.`}
                                    </span>
                                    {postalSuggestionDiffers && (
                                      <button
                                        type="button"
                                        onClick={applyPostalSuggestion}
                                        className="self-start rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800 sm:self-center"
                                      >
                                        OK
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <p
                                    className={`rounded-xl border px-3 py-2 text-xs font-normal ${
                                      ['error', 'not-found'].includes(postalLookup.status)
                                        ? 'border-amber-300 bg-amber-50 text-amber-950'
                                        : postalLookup.status === 'applied'
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                          : 'border-border bg-muted/40 text-muted-foreground'
                                    }`}
                                    role={['error', 'not-found'].includes(postalLookup.status) ? 'alert' : 'status'}
                                  >
                                    {postalLookup.message}
                                  </p>
                                )
                              )}
                              {field.name === 'ifsc' &&
                                ifscLookup.message &&
                                ifscLookup.message !== errors.ifsc && (
                                <span
                                  className={`text-xs font-normal ${
                                    ifscLookup.status === 'error' || ifscLookup.status === 'invalid'
                                      ? 'text-red-700'
                                      : ifscLookup.status === 'success'
                                        ? 'text-emerald-700'
                                        : 'text-muted-foreground'
                                  }`}
                                  role="status"
                                >
                                  {ifscLookup.message}
                                </span>
                              )}
                              {errors[field.name] && !(
                                field.name === 'ifsc' &&
                                ifscLookup.status === 'success' &&
                                ifscLookup.code === normalizeIfsc(value)
                              ) && (
                                <span className="text-xs font-normal text-red-700">{errors[field.name]}</span>
                              )}
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}

                {error && (
                  <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {error}
                  </p>
                )}

                <div className="mt-8 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center justify-start gap-2">
                    <button
                      type="button"
                      disabled={stepIndex === 0 || saving || submitting}
                      onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
                      className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-50"
                    >
                      <ArrowLeft size={16} /> Back
                    </button>
                    <button
                      type="button"
                      disabled={saving || submitting || hasUploadingDocuments}
                      onClick={handleManualSave}
                      className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-50"
                    >
                      <Save size={16} /> Save draft
                    </button>
                  </div>
                  <div className="ml-auto flex flex-col items-end gap-2">
                    {stepIndex === steps.length - 1 && !canSubmitRegistration && (
                      <p
                        id="submit-registration-requirements"
                        className="max-w-sm text-right text-xs text-amber-800"
                        role="status"
                      >
                        Complete all mandatory fields and documents to enable submission.
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={saving || submitting || hasUploadingDocuments}
                      aria-disabled={
                        stepIndex === steps.length - 1 && !canSubmitRegistration
                      }
                      aria-describedby={
                        stepIndex === steps.length - 1 && !canSubmitRegistration
                          ? 'submit-registration-requirements'
                          : undefined
                      }
                      onClick={handleContinue}
                      className={`aorf-primary-button inline-flex items-center gap-2 ${
                        stepIndex === steps.length - 1 && !canSubmitRegistration
                          ? '!cursor-not-allowed !bg-muted !text-muted-foreground hover:!bg-muted'
                          : ''
                      }`}
                      title={
                        stepIndex === steps.length - 1 && !canSubmitRegistration
                          ? 'Complete all mandatory fields and documents to submit.'
                          : undefined
                      }
                    >
                      {hasUploadingDocuments
                        ? 'Uploading document…'
                        : saving || submitting
                          ? 'Please wait…'
                        : stepIndex === steps.length - 1
                          ? 'Submit registration'
                          : 'Continue'}
                      {!saving && !submitting && !hasUploadingDocuments && (
                        stepIndex === steps.length - 1
                          ? <Check size={16} />
                          : <ArrowRight size={16} />
                      )}
                    </button>
                  </div>
                </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
      <footer className="pb-6 text-center text-xs text-muted-foreground">
        © Dynamic Mavens Consultancy LLP · Technology in everyday
      </footer>
      {previewDocument && (
        <DocumentPreview
          document={previewDocument}
          accessToken={registrationToken}
          onClose={() => setPreviewDocument(null)}
        />
      )}
      {submitBlockedOpen && (
        <div
          className="fixed inset-0 z-[9990] flex items-center justify-center bg-slate-950/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSubmitBlockedOpen(false)
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="submit-blocked-title"
            aria-describedby="submit-blocked-description"
            className="w-full max-w-2xl rounded-2xl border border-border bg-card p-5 text-foreground shadow-2xl sm:p-6"
          >
            <h2 id="submit-blocked-title" className="text-lg font-bold">
              Complete the required items first
            </h2>
            <p id="submit-blocked-description" className="mt-2 text-sm text-muted-foreground">
              Registration cannot be submitted until every mandatory field and document is complete.
              The sections below are highlighted until their required items are filled.
            </p>
            <div className="mt-4 max-h-[50vh] space-y-3 overflow-y-auto pr-1">
              {incompleteSections.map((section) => (
                <div
                  key={section.step.key}
                  className="rounded-xl border border-amber-300 bg-amber-50/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-amber-950">
                      Section {String(section.step.sectionNumber).padStart(2, '0')} · {section.step.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => openSection(section.index)}
                      className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                    >
                      Go to section
                    </button>
                  </div>
                  <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-amber-950">
                    {section.missingItems.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSubmitBlockedOpen(false)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
