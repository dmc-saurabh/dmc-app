const USER_SESSION_KEY = 'dmc-user-session'

export const readUserSession = () => {
  const storedUser = window.localStorage.getItem(USER_SESSION_KEY)
  if (!storedUser) return null

  try {
    const user = JSON.parse(storedUser)
    if (
      user &&
      typeof user.id === 'string' &&
      typeof user.email === 'string' &&
      typeof user.role === 'string' &&
      typeof user.accessToken === 'string' &&
      user.accessToken.length > 0
    ) {
      return user
    }

    window.localStorage.removeItem(USER_SESSION_KEY)
    return null
  } catch (error) {
    console.error('Unable to restore the saved user session:', error)
    window.localStorage.removeItem(USER_SESSION_KEY)
    return null
  }
}

export const saveUserSession = (user) => {
  window.localStorage.setItem(USER_SESSION_KEY, JSON.stringify(user))
}

export const clearUserSession = () => {
  window.localStorage.removeItem(USER_SESSION_KEY)
}
