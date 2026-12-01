export function validateVendorRegistration({
  contactName,
  company,
  email,
  template,
  expiresOn,
  maxExpiryDate,
}) {
  const errors = {}
  const trimmedContactName = contactName.trim()
  const trimmedCompany = company.trim()
  const trimmedEmail = email.trim()

  if (!trimmedContactName) {
    errors.contactName = 'Associate contact name is required.'
  } else if (trimmedContactName.length < 2) {
    errors.contactName = 'Enter at least 2 characters.'
  }

  if (!trimmedCompany) {
    errors.company = 'Company name is required.'
  }

  if (!trimmedEmail) {
    errors.email = 'Vendor email is required.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!['Domestic', 'Overseas'].includes(template)) {
    errors.template = 'Choose a registration template.'
  }

  if (!expiresOn || Number.isNaN(Date.parse(`${expiresOn}T00:00:00`))) {
    errors.expiresOn = 'Choose a valid expiry date.'
  } else if (new Date(`${expiresOn}T23:59:59`) <= new Date()) {
    errors.expiresOn = 'Expiry must be a future date.'
  } else if (maxExpiryDate && expiresOn > maxExpiryDate) {
    errors.expiresOn = 'Expiry must be within 60 days.'
  }

  return errors
}
