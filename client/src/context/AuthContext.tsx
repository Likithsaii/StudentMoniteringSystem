
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import api, {
  ACCESS_TOKEN_KEY,
  setAuthFailureHandler,
} from '../api/axios'

import type {
  ApiSuccess,
  AuthPayload,
  User,
} from '../types'

export interface AuthContextValue {
  user: User | null
  loading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
)

export const AuthProvider = ({
  children,
}: {
  children: ReactNode
}) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restore the existing session when the application loads.
  useEffect(() => {
    let active = true

    setAuthFailureHandler(() => {
      if (active) {
        setUser(null)
      }
    })

    api
      .get<ApiSuccess<{ user: User }>>('/auth/me')
      .then((res) => {
        if (active) {
          setUser(res.data?.data?.user ?? null)
        }
      })
      .catch((error) => {
        console.error('Session restoration failed:', error)

        if (active) {
          setUser(null)
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
      setAuthFailureHandler(null)
    }
  }, [])

  // Login
  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const res = await api.post('/auth/login', {
        email,
        password,
      })

      console.log('LOGIN API RESPONSE:', res.data)

      // Support nested and non-nested response structures.
      const payload = res.data?.data ?? res.data

      const loggedIn = payload?.user
      const accessToken = payload?.accessToken

      if (!loggedIn) {
        throw new Error(
          'Login failed: User information is missing from the server response.'
        )
      }

      if (!accessToken) {
        throw new Error(
          'Login failed: Access token is missing from the server response.'
        )
      }

      // Save access token.
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken)

      // Update authenticated user.
      setUser(loggedIn)

      return loggedIn
    },
    []
  )

  // Logout
  const logout = useCallback(async (): Promise<void> => {
    try {
      await api.post('/auth/logout')
    } catch (error) {
      console.error('Logout API request failed:', error)
    } finally {
      localStorage.removeItem(ACCESS_TOKEN_KEY)
      setUser(null)
    }
  }, [])

  // Authentication context value.
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: user !== null,
      login,
      logout,
    }),
    [user, loading, login, logout]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
