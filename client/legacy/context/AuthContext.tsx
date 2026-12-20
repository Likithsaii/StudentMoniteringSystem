import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'
import { authApi } from '../api/auth.api'
import { User } from '../types'

interface AuthContextValue {
  user: User | null
  /** Access token lives in memory — never persisted to avoid XSS leaks */
  accessToken: string | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // On mount: check if a refresh token exists and silently restore session
  useEffect(() => {
    const restoreSession = async () => {
      const storedRefresh = localStorage.getItem('refreshToken')
      if (!storedRefresh) {
        setIsLoading(false)
        return
      }
      try {
        const { data: refreshRes } = await authApi.refresh(storedRefresh)
        const newAccessToken = refreshRes.data!.accessToken
        sessionStorage.setItem('accessToken', newAccessToken)
        localStorage.setItem('refreshToken', refreshRes.data!.refreshToken)
        setAccessToken(newAccessToken)

        const { data: meRes } = await authApi.getMe()
        setUser(meRes.data!)
      } catch {
        localStorage.removeItem('refreshToken')
        sessionStorage.removeItem('accessToken')
      } finally {
        setIsLoading(false)
      }
    }

    restoreSession()
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await authApi.login(email, password)
    const { user: loggedInUser, accessToken: at, refreshToken: rt } = data.data!

    setUser(loggedInUser)
    setAccessToken(at)
    sessionStorage.setItem('accessToken', at)
    localStorage.setItem('refreshToken', rt)
  }, [])

  const logout = useCallback(async () => {
    const rt = localStorage.getItem('refreshToken')
    if (rt) {
      try { await authApi.logout(rt) } catch { /* fire and forget */ }
    }
    setUser(null)
    setAccessToken(null)
    sessionStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isLoading,
        isAuthenticated: !!user,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
