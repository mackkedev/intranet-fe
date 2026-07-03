import axios, { type AxiosError } from 'axios'
import { getIdToken } from './firebase'
import { writeLogoutLog } from './logoutLog'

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
    // Token unavailable — abort the request instead of sending it unauthenticated.
    // A silent 401 from the server would otherwise trigger an unexpected redirect to /login.
    writeLogoutLog('API: getIdToken() misslyckades — request avbruten (Firebase-token ej tillgänglig)')
    return Promise.reject(new Error('Firebase token not available'))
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
        writeLogoutLog(`API: 401 SESSION_EXPIRED på ${err.config?.url} — skickar auth:session-expired`)
        window.dispatchEvent(new CustomEvent('auth:session-expired'))
        return Promise.reject(err)
      }

      writeLogoutLog(`API: 401 (kod: ${code ?? 'okänd'}) på ${err.config?.url} — omdirigerar till /login`)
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
