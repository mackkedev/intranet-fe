import axios, { type AxiosError } from 'axios'
import { getIdToken } from './firebase'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '',
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Inject Firebase JWT on every request
api.interceptors.request.use(async (config) => {
  try {
    const token = await getIdToken()
    config.headers.Authorization = `Bearer ${token}`
  } catch {
    // No token — let the request go through, server will 401
  }
  return config
})

// Global error handling
api.interceptors.response.use(
  (res) => res,
  (err: AxiosError<{ code?: string; message?: string; error?: string }>) => {
    if (err.response?.status === 401 && window.location.pathname !== '/login') {
      const code = err.response.data?.code

      if (code === 'SESSION_EXPIRED') {
        // Fire a window event so useSessionExpiry (mounted in ProtectedLayout)
        // sets expired = true and shows SessionExpiredModal immediately.
        // No redirect here — the user clicks "Logga in igen" in the modal.
        window.dispatchEvent(new CustomEvent('auth:session-expired'))
        return Promise.reject(err)
      }

      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

export default api

// ── API error extraction ───────────────────────────────────────

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ message?: string; error?: string }>
    return (
      axiosErr.response?.data?.message ??
      axiosErr.response?.data?.error ??
      'Something went wrong. Please try again.'
    )
  }
  return 'Something went wrong. Please try again.'
}

export function getApiCode(error: unknown): string | null {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { code?: string })?.code ?? null
  }
  return null
}
