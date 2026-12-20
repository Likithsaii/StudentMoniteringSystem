import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import api, { ACCESS_TOKEN_KEY, setAuthFailureHandler } from '../api/axios'
import type { ApiSuccess, AuthPayload, User } from '../types'

export interface AuthContextValue {
  user: User | null
  /** True until the first GET /auth/me finishes, so routes do not flash the login page. */
  loading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restore the session on page load. If the access token has expired, the axios interceptor
  // refreshes it with the cookie and retries, so this one call covers both cases.
  useEffect(() => {
    let active = true
    setAuthFailureHandler(() => {
      if (active) setUser(null)
    })

    api
      .get<ApiSuccess<{ user: User }>>('/auth/me')
      .then((res) => {
        if (active) setUser(res.data.data.user)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      setAuthFailureHandler(null)
    }
  }, [])

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    const res = await api.post<ApiSuccess<AuthPayload>>('/auth/login', { email, password })
    const { user: loggedIn, accessToken } = res.data.data
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
    setUser(loggedIn)
    return loggedIn
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    try {
      await api.post('/auth/logout') // clears the refresh cookie
    } catch {
      // Even if the call fails, the user must end up logged out locally
    } finally {
      localStorage.removeItem(ACCESS_TOKEN_KEY)
      setUser(null)
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, isAuthenticated: user !== null, login, logout }),
    [user, loading, login, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
