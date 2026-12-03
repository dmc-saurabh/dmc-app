import { useCallback, useState } from 'react'
import AuthContext from './authContext'
import {
  clearUserSession,
  readUserSession,
  saveUserSession,
} from '../config/authSession'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUserSession)

  const login = useCallback((loggedInUser) => {
    saveUserSession(loggedInUser)
    setUser(loggedInUser)
  }, [])

  const logout = useCallback(() => {
    clearUserSession()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
