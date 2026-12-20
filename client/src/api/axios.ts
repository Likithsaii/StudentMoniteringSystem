import axios, { type InternalAxiosRequestConfig } from 'axios'
import type { ApiFailure, ApiSuccess } from '../types'

export const ACCESS_TOKEN_KEY = 'accessToken'

const baseURL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api/v1'

/** withCredentials lets the browser send the httpOnly refresh cookie to the API. */
export const api = import axios from 'axios'

const api = axios.create({
  baseURL: 'https://studentmoniteringsystem.onrender.com/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
})

export default api

// Refresh uses a bare client. Going through `api` would run the 401 interceptor on the
// refresh call itself and could loop forever.
const refreshClient = axios.create({ baseURL, withCredentials: true, timeout: 15_000 })

let onAuthFailure: (() => void) | null = null

/** AuthContext registers here so a failed refresh logs the user out of React state too. */
export const setAuthFailureHandler = (handler: (() => void) | null): void => {
  onAuthFailure = handler
}

// ─── Request: attach the access token ────────────────────────────────────────

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY)
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  return config
})

// ─── Response: on 401, refresh once and retry the original request ───────────

// If several requests get a 401 at once they all wait on one refresh call.
let refreshInFlight: Promise<string> | null = null

const refreshAccessToken = (): Promise<string> => {
  refreshInFlight ??= refreshClient
    .post<ApiSuccess<{ accessToken: string }>>('/auth/refresh')
    .then((res) => {
      const token = res.data.data.accessToken
      localStorage.setItem(ACCESS_TOKEN_KEY, token)
      return token
    })
    .finally(() => {
      refreshInFlight = null
    })
  return refreshInFlight
}

// A 401 from these means "wrong credentials" or "no session", not "token expired".
const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout']

type RetryableConfig = InternalAxiosRequestConfig & { _retried?: boolean }

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(error)

    const original = error.config as RetryableConfig | undefined
    const isAuthCall = AUTH_PATHS.some((p) => original?.url?.includes(p))

    if (error.response?.status !== 401 || !original || original._retried || isAuthCall) {
      return Promise.reject(error)
    }

    original._retried = true // retry once only
    try {
      const token = await refreshAccessToken()
      original.headers.set('Authorization', `Bearer ${token}`)
      return api(original)
    } catch {
      localStorage.removeItem(ACCESS_TOKEN_KEY)
      onAuthFailure?.()
      return Promise.reject(error) // surface the original 401
    }
  }
)

/** Turns any thrown value into a message that is safe to show in the UI. */
export const getErrorMessage = (err: unknown): string => {
  if (axios.isAxiosError<ApiFailure>(err)) {
    if (err.response?.data?.error) return err.response.data.error
    if (!err.response) return 'Cannot reach the server. Check your connection and try again.'
    return err.message
  }
  return err instanceof Error ? err.message : 'Something went wrong'
}

export default api
