const VENDOR_SESSION_KEY = 'dmc-vendor-session'
const VENDOR_INVITATION_SESSION_PREFIX = 'dmc-vendor-invitation-session:'

export const readVendorSession = () => {
  const storedSession = window.localStorage.getItem(VENDOR_SESSION_KEY)
  if (!storedSession) return null

  try {
    const session = JSON.parse(storedSession)
    if (
      session &&
      typeof session.accessToken === 'string' &&
      session.accessToken.length > 0 &&
      session.vendor &&
      typeof session.vendor.email === 'string'
    ) {
      return session
    }

    window.localStorage.removeItem(VENDOR_SESSION_KEY)
    return null
  } catch (error) {
    console.error('Unable to restore the saved vendor session:', error)
    window.localStorage.removeItem(VENDOR_SESSION_KEY)
    return null
  }
}

export const saveVendorSession = (session) => {
  window.localStorage.setItem(VENDOR_SESSION_KEY, JSON.stringify(session))
}

export const clearVendorSession = () => {
  window.localStorage.removeItem(VENDOR_SESSION_KEY)
}

export const readVendorInvitationSession = (invitationToken) => {
  if (!invitationToken) return ''
  return window.sessionStorage.getItem(
    `${VENDOR_INVITATION_SESSION_PREFIX}${invitationToken}`
  ) || ''
}

export const saveVendorInvitationSession = (invitationToken, accessToken) => {
  if (!invitationToken || !accessToken) {
    throw new Error('An invitation and access token are required.')
  }
  window.sessionStorage.setItem(
    `${VENDOR_INVITATION_SESSION_PREFIX}${invitationToken}`,
    accessToken
  )
}

export const clearVendorInvitationSession = (invitationToken) => {
  if (!invitationToken) return
  window.sessionStorage.removeItem(
    `${VENDOR_INVITATION_SESSION_PREFIX}${invitationToken}`
  )
}
