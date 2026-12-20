import api from './axios'
import { ApiResponse, LoginResponse, User } from '../types'

export interface RegisterPayload {
  email: string
  password: string
  firstName: string
  lastName: string
  role: string
  phone?: string
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<ApiResponse<LoginResponse>>('/auth/login', { email, password }),

  register: (payload: RegisterPayload) =>
    api.post<ApiResponse<LoginResponse>>('/auth/register', payload),

  refresh: (refreshToken: string) =>
    api.post<ApiResponse<{ accessToken: string; refreshToken: string }>>(
      '/auth/refresh',
      { refreshToken }
    ),

  logout: (refreshToken: string) =>
    api.post<ApiResponse<null>>('/auth/logout', { refreshToken }),

  getMe: () => api.get<ApiResponse<User>>('/auth/me'),
}
