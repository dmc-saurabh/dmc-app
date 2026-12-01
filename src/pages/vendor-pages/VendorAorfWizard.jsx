import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  ContactRound,
  Files,
  Handshake,
  Landmark,
  LockKeyhole,
  Save,
  Ship,
} from 'lucide-react'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')
const MAX_FILE_SIZE = 10 * 1024 * 1024
const inputClass =
  'w-full rounded-2xl border border-input bg-card px-4 py-3 text-base shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted'
const currencyOptions = ['INR', 'USD', 'EUR', 'GBP', 'SGD', 'AED', 'JPY', 'AUD']
const countryOptions = [
  'Australia', 'Austria', 'Bahrain', 'Bangladesh', 'Belgium', 'Brazil', 'Canada',
  'China', 'Denmark', 'Egypt', 'Finland', 'France', 'Germany', 'Hong Kong',
  'Indonesia', 'Ireland', 'Israel', 'Italy', 'Japan', 'Kenya', 'Kuwait',
  'Malaysia', 'Mexico', 'Nepal', 'Netherlands', 'New Zealand', 'Nigeria', 'Norway',
  'Oman', 'Philippines', 'Poland', 'Portugal', 'Qatar', 'Saudi Arabia',
  'Singapore', 'South Africa', 'South Korea', 'Spain', 'Sri Lanka', 'Sweden',
  'Switzerland', 'Thailand', 'Turkey', 'United Arab Emirates', 'United Kingdom',
  'United States', 'Vietnam',
]
const indiaStates = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi',
]
const phoneCodeOptions = [
  '+91 India', '+1 United States / Canada', '+44 United Kingdom', '+49 Germany',
  '+33 France', '+39 Italy', '+34 Spain', '+31 Netherlands', '+32 Belgium',
  '+41 Switzerland', '+46 Sweden', '+353 Ireland', '+971 United Arab Emirates',
  '+966 Saudi Arabia', '+974 Qatar', '+973 Bahrain', '+965 Kuwait', '+968 Oman',
  '+65 Singapore', '+60 Malaysia', '+66 Thailand', '+84 Vietnam', '+62 Indonesia',
  '+63 Philippines', '+86 China', '+852 Hong Kong', '+81 Japan', '+82 South Korea',
  '+61 Australia', '+64 New Zealand', '+27 South Africa', '+254 Kenya', '+20 Egypt',
  '+90 Turkey', '+972 Israel', '+55 Brazil', '+52 Mexico', '+94 Sri Lanka',
  '+880 Bangladesh', '+977 Nepal',
]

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
      { name: 'city', label: 'City', required: true },
      { name: 'stateRegion', label: 'State / region', required: true },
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
      { name: 'dispatchCountry', label: 'Dispatch country', requiredWhen: (data) => ['Goods', 'Both'].includes(data.supplyType), showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
      { name: 'countryOfOrigin', label: 'Country of origin', requiredWhen: (data) => ['Goods', 'Both'].includes(data.supplyType), showWhen: (data) => ['Goods', 'Both'].includes(data.supplyType) },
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

const defaultFormData = (template, email, contactName, companyName) => ({
  legalName: companyName || '',
  primaryContactName: contactName || '',
  country: template === 'Domestic' ? 'India' : '',
  countryCode: template === 'Domestic' ? '+91' : '',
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

function getSteps(template, formData) {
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
        { name: 'residencyCountry', label: 'Country of tax residency', requiredWhen: (data) => data.treatyClaim === 'Yes', showWhen: (data) => data.treatyClaim === 'Yes' },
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
      if (field.type === 'country') {
        return {
          ...field,
          type: 'select',
          options: template === 'Domestic' ? ['India'] : countryOptions,
        }
      }
      if (field.name === 'stateRegion' && formData.country === 'India') {
        return { ...field, type: 'select', options: indiaStates }
      }
      if (field.type === 'phoneCode') {
        return {
          ...field,
          type: 'select',
          options: phoneCodeOptions.map((option) => option.split(' ')[0]),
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

function VendorPortalHeader() {
  return (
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
        <div className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm">
          <LockKeyhole size={15} />
          Secure registration
        </div>
      </div>
    </header>
  )
}

export default function VendorAorfWizard({
  token,
  email,
  registrationToken,
  invitation,
  initialStep = 0,
  onComplete,
}) {
  const template = invitation?.template === 'Overseas' ? 'Overseas' : 'Domestic'
  const [formData, setFormData] = useState(() => defaultFormData(
    template,
    email,
    invitation?.contactName,
    invitation?.companyName
  ))
  const [savedDocuments, setSavedDocuments] = useState({})
  const [corrections, setCorrections] = useState(invitation?.corrections || [])
  const [vendorReviewNotes, setVendorReviewNotes] = useState(invitation?.reviewNotes || '')
  const [selectedFiles, setSelectedFiles] = useState({})
  const [stepIndex, setStepIndex] = useState(initialStep)
  const [showOverview, setShowOverview] = useState(true)
  const [loadingDraft, setLoadingDraft] = useState(true)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(
    invitation?.status === 'Under Review'
  )
  const [lastSavedAt, setLastSavedAt] = useState(null)
  const version = useRef(0)
  const saveInFlight = useRef(null)
  const steps = getSteps(template, formData)
  const requestedDocuments = getRequiredDocuments(
    template,
    invitation?.selectedDocs,
    formData
  )
  const editableStatuses = ['Pending', 'In Process', 'OTP Verified', 'Correction Required']
  const editable = !invitation?.status || editableStatuses.includes(invitation.status)

  useEffect(() => {
    const controller = new AbortController()
    const loadDraft = async () => {
      if (!token || !registrationToken) {
        setError('Vendor registration access is missing. Sign in again to continue.')
        setLoadingDraft(false)
        return
      }

      try {
        const response = await fetch(`${API_BASE_URL}/invitations/${token}/draft`, {
          headers: { Authorization: `Bearer ${registrationToken}` },
          signal: controller.signal,
        })
        const result = await readJson(response)
        setFormData({
          ...defaultFormData(
            template,
            email,
            invitation?.contactName,
            invitation?.companyName
          ),
          ...(result.registrationData || {}),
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
    const draftData = { ...data }
    delete draftData.accountNumberConfirm
    payload.append('registrationData', JSON.stringify(draftData))
    Object.entries(files).forEach(([id, file]) => {
      payload.append(`requestDoc_${id}`, file)
    })

    const request = (async () => {
      const response = await fetch(`${API_BASE_URL}/invitations/${token}/draft`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${registrationToken}` },
        body: payload,
      })
      const result = await readJson(response)
      setSavedDocuments(result.documents || {})
      setLastSavedAt(new Date())
      if (savedVersion === version.current) {
        setSelectedFiles({})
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

  useEffect(() => {
    if (!dirty || loadingDraft || !editable || submitted) return undefined

    const timer = window.setTimeout(() => {
      setSaving(true)
      setError('')
      saveDraft(formData, selectedFiles)
        .catch((requestError) => {
          setError(requestError.message || 'Unable to save your draft.')
        })
        .finally(() => setSaving(false))
    }, 800)

    return () => window.clearTimeout(timer)
  }, [dirty, editable, formData, loadingDraft, saveDraft, selectedFiles, submitted])

  const markDirty = () => {
    version.current += 1
    setDirty(true)
    setError('')
  }

  const handleFieldChange = (event) => {
    const { name, value, type, checked } = event.target
    setFormData((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }))
    setErrors((previous) => ({ ...previous, [name]: '' }))
    markDirty()
  }

  const validateStep = (index, includeDocuments = false) => {
    const nextErrors = {}
    steps[index].fields.forEach((field) => {
      const value = formData[field.name]
      if (
        (field.required || field.requiredWhen?.(formData)) &&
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
    return Object.keys(nextErrors).length === 0
  }

  const saveBeforeContinue = async () => {
    const currentStep = steps[stepIndex]
    if (!validateStep(
      stepIndex,
      currentStep.key === 'documents' || stepIndex === steps.length - 1
    )) return false

    if (dirty || Object.keys(selectedFiles).length > 0) {
      setSaving(true)
      try {
        await saveDraft(formData, selectedFiles)
      } catch (requestError) {
        setError(requestError.message || 'Unable to save your draft.')
        return false
      } finally {
        setSaving(false)
      }
    }
    return true
  }

  const handleContinue = async () => {
    const canContinue = await saveBeforeContinue()
    if (!canContinue) return

    if (stepIndex < steps.length - 1) {
      setStepIndex((current) => current + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const missingField = requiredDataFields(steps, formData).find((field) => {
      const value = formData[field]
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
      formData.accountNumber !== formData.accountNumberConfirm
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
      payload.append('registrationData', JSON.stringify(formData))
      const documentRows = requestedDocuments.map((document) => ({
        label: document.name,
        fileName: selectedFiles[document.id]?.name ||
          savedDocuments[`requestDoc_${document.id}`]?.originalName ||
          savedDocuments[`requestDoc_${document.id}`]?.filename ||
          savedDocuments[`requestDoc_${document.id}`] ||
          '',
      }))
      const registrationPdf = await createRegistrationPdf(steps, formData, documentRows)
      payload.append('registrationPdf', registrationPdf, 'registration.pdf')
      const response = await fetch(`${API_BASE_URL}/invitations/${token}/submit`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${registrationToken}` },
        body: payload,
      })
      const result = await readJson(response)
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

    setSelectedFiles((previous) => ({ ...previous, [documentId]: file }))
    setErrors((previous) => ({ ...previous, [`requestDoc_${documentId}`]: '' }))
    markDirty()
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
  const sectionProgress = steps.map((step) => {
    const requiredFields = step.fields.filter(
      (field) => field.required || field.requiredWhen?.(formData)
    )
    const documentCount = step.key === 'documents' ? requestedDocuments.length : 0
    const completeFields = requiredFields.filter((field) => {
      const value = formData[field.name]
      return field.type === 'checkbox'
        ? value === true
        : Boolean(String(value || '').trim())
    }).length
    const completeDocuments = step.key === 'documents'
      ? requestedDocuments.filter((document) => (
          selectedFiles[document.id] ||
          savedDocuments[`requestDoc_${document.id}`]
        )).length
      : 0
    const total = requiredFields.length + documentCount
    const completed = completeFields + completeDocuments
    return {
      completed,
      total,
      done: total > 0 && completed === total,
    }
  })
  const completedSections = sectionProgress.filter((progress) => progress.done).length
  const progressPercent = steps.length
    ? Math.round((completedSections / steps.length) * 100)
    : 0
  const flaggedSections = new Set(
    corrections
      .filter((correction) => correction.status !== 'addressed')
      .map((correction) => Number(correction.step))
  )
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
    setStepIndex(index)
    setShowOverview(false)
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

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
    return (
      <div className="aorf-portal min-h-screen">
        <VendorPortalHeader />
        <main className="mx-auto max-w-4xl px-4 py-12 sm:px-7">
          <section className="rounded-3xl border border-border bg-card px-6 py-12 text-center shadow-card sm:px-12">
            <div className="mx-auto grid size-16 place-items-center rounded-full bg-emerald-100 text-emerald-700">
              <Check size={30} />
            </div>
            <h1 className="mt-5 text-2xl font-bold">
              {invitation?.status === 'Under Review' || submitted
                ? 'Registration submitted successfully!'
                : `Registration ${invitation?.status || 'is locked'}`}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
              {invitation?.status === 'Under Review' || submitted
                ? 'Your details have been received by DMC and are under review.'
                : 'Editing is locked for this request.'}
              {invitation?.erpCode ? ` Vendor code: ${invitation.erpCode}.` : ''}
            </p>
            <p className="mt-8 text-xs text-muted-foreground">
              {invitation?.reference || 'Associate Registration Request'}
            </p>
          </section>
        </main>
      </div>
    )
  }

  if (!currentStep) {
    return (
      <div className="aorf-portal min-h-screen">
        <VendorPortalHeader />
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
      <VendorPortalHeader />
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-7 sm:py-9">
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

        {(vendorReviewNotes || corrections.length > 0) && (
          <aside className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950">
            <div className="flex items-start gap-3">
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <div>
                <h2 className="font-bold">Reviewer feedback</h2>
                {vendorReviewNotes && <p className="mt-1 whitespace-pre-line">{vendorReviewNotes}</p>}
                {corrections.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {corrections.map((correction, index) => {
                      const sectionIndex = steps.findIndex(
                        (step) => step.sectionNumber === Number(correction.step)
                      )
                      return (
                        <li key={`${correction.fieldKey}-${correction.revision}-${index}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span>
                            <strong>{correction.label || correction.fieldKey}</strong>
                            {correction.comment ? `: ${correction.comment}` : ''}
                          </span>
                          {sectionIndex >= 0 && (
                            <button
                              type="button"
                              onClick={() => openSection(sectionIndex)}
                              className="font-semibold underline underline-offset-2"
                            >
                              Open section {correction.step}
                            </button>
                          )}
                        </li>
                      )
                    })}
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
                return (
                  <button
                    key={step.key}
                    type="button"
                    onClick={() => openSection(index)}
                    className="group flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left shadow-card transition hover:border-primary/60 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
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
          <div className="mx-auto w-full max-w-4xl">
            <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
              <div className="border-b border-border px-5 py-6 sm:px-8">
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
                  <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground">
                    {invitation?.template || template}
                  </span>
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
                    {requestedDocuments.map((document) => {
                      const fieldName = `requestDoc_${document.id}`
                      const fileName = selectedFiles[document.id]?.name ||
                        savedDocuments[fieldName]?.originalName ||
                        savedDocuments[fieldName]?.filename ||
                        savedDocuments[fieldName] ||
                        ''
                      return (
                        <div key={document.id} className="rounded-2xl border border-border p-4 sm:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold">
                                {document.name}<span className="ml-1 text-red-600">*</span>
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                PDF, JPG or PNG · up to 10 MB
                              </p>
                            </div>
                            {fileName && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 size={14} /> Uploaded
                              </span>
                            )}
                          </div>
                          {fileName && (
                            <p className="mt-3 truncate text-sm text-muted-foreground">{fileName}</p>
                          )}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(event) => chooseFile(document.id, event)}
                            className="mt-3 block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-secondary file:px-4 file:py-2.5 file:font-semibold file:text-secondary-foreground hover:file:bg-secondary/80"
                          />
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
                  <div className="grid gap-5">
                    {currentStep.fields.map((field) => {
                      const value = formData[field.name] ?? ''
                      const required = field.required || field.requiredWhen?.(formData)
                      const className = `${inputClass} ${field.type === 'textarea' ? 'min-h-28 resize-y' : ''}`

                      return (
                        <label
                          key={field.name}
                          htmlFor={`vendor-${field.name}`}
                          className="grid content-start gap-2 text-sm font-semibold"
                        >
                          {field.type === 'checkbox' ? (
                            <span className="flex items-start gap-3 rounded-2xl border border-border bg-muted/30 p-4">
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
                            </span>
                          ) : (
                            <>
                              <span>
                                {field.label}
                                {required && <span className="ml-1 text-red-600">*</span>}
                              </span>
                              {field.type === 'select' ? (
                                <select
                                  id={`vendor-${field.name}`}
                                  name={field.name}
                                  value={value}
                                  onChange={handleFieldChange}
                                  className={className}
                                  required={Boolean(required)}
                                >
                                  <option value="">Select an option</option>
                                  {field.options?.map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                  ))}
                                </select>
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
                                  placeholder={field.placeholder || ''}
                                  readOnly={field.readOnly || false}
                                  className={className}
                                  required={Boolean(required)}
                                />
                              )}
                              {errors[field.name] && (
                                <span className="text-xs font-normal text-red-700">{errors[field.name]}</span>
                              )}
                            </>
                          )}
                        </label>
                      )
                    })}
                  </div>
                )}

                {error && (
                  <p className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {error}
                  </p>
                )}

                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                  <button
                    type="button"
                    onClick={() => setShowOverview(true)}
                    className="inline-flex items-center gap-2 rounded-xl px-2 py-2.5 text-sm font-semibold text-muted-foreground transition hover:text-foreground"
                  >
                    <ArrowLeft size={16} /> All sections
                  </button>
                  <div className="flex flex-wrap items-center justify-end gap-2">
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
                      disabled={saving || submitting}
                      onClick={handleManualSave}
                      className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-50"
                    >
                      <Save size={16} /> Save draft
                    </button>
                    <button
                      type="button"
                      disabled={saving || submitting}
                      onClick={handleContinue}
                      className="aorf-primary-button inline-flex items-center gap-2"
                    >
                      {saving || submitting
                        ? 'Please wait…'
                        : stepIndex === steps.length - 1
                          ? 'Submit registration'
                          : 'Continue'}
                      {!saving && !submitting && (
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
        )}
      </main>
      <footer className="pb-6 text-center text-xs text-muted-foreground">
        © Dynamic Mavens Consultancy LLP · Technology in everyday
      </footer>
    </div>
  )
}
