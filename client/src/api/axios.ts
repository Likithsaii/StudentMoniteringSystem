
import axios, { type InternalAxiosRequestConfig } from 'axios'
import type { ApiFailure, ApiSuccess } from '../types'

export const ACCESS_TOKEN_KEY = 'accessToken'

// Backend API URL
const baseURL: string =
  import.meta.env.VITE_API_URL ||
  'https://studentmoniteringsystem.onrender.com/api/v1'

// Main API client
const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Separate client for token refresh
// Prevents refresh requests from triggering the main response interceptor.
const refreshClient = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Authentication failure callback
let onAuthFailure: (() => void) | null = null

export const setAuthFailureHandler = (
  handler: (() => void) | null
): void => {
  onAuthFailure = handler
}

// Attach access token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY)

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
})

// Refresh token handling
let refreshInFlight: Promise<string> | null = null

const refreshAccessToken = (): Promise<string> => {
  if (!refreshInFlight) {
    refreshInFlight = refreshClient
      .post<ApiSuccess<{ accessToken: string }>>('/auth/refresh')
      .then((res) => {
        const token = res.data?.data?.accessToken

        if (!token) {
          throw new Error('Access token missing from refresh response')
        }

        localStorage.setItem(ACCESS_TOKEN_KEY, token)

        return token
      })
      .finally(() => {
        refreshInFlight = null
      })
  }

  return refreshInFlight
}

// Authentication endpoints that should not trigger token refresh
const AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/logout',
]

type RetryableConfig = InternalAxiosRequestConfig & {
  _retried?: boolean
}

// Handle expired access tokens
api.interceptors.response.use(
  (response) => response,

  async (error: unknown) => {
    if (!axios.isAxiosError(error)) {
      return Promise.reject(error)
    }

    const original = error.config as RetryableConfig | undefined

    const isAuthCall = AUTH_PATHS.some((path) =>
      original?.url?.includes(path)
    )

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retried ||
      isAuthCall
    ) {
      return Promise.reject(error)
    }

    original._retried = true

    try {
      const token = await refreshAccessToken()

      original.headers.set('Authorization', `Bearer ${token}`)

      return api(original)
    } catch (refreshError) {
      localStorage.removeItem(ACCESS_TOKEN_KEY)

      onAuthFailure?.()

      return Promise.reject(refreshError)
    }
  }
)

// Convert API errors into readable messages
export const getErrorMessage = (err: unknown): string => {
  if (axios.isAxiosError<ApiFailure>(err)) {
    if (err.response?.data?.error) {
      return err.response.data.error
    }

    if (!err.response) {
      return 'Cannot reach the server. Check your connection and try again.'
    }

    return err.message
  }

  return err instanceof Error
    ? err.message
    : 'Something went wrong'
}

export default api
