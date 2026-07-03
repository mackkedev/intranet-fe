const KEY = '__logout_log'

export function writeLogoutLog(message: string): void {
  const ts    = new Date().toLocaleString('sv-SE')
  const entry = `${ts} — ${message}`
  console.warn('[LogoutLog]', entry)
  try {
    const prev = sessionStorage.getItem(KEY) ?? ''
    sessionStorage.setItem(KEY, prev ? `${prev}\n${entry}` : entry)
  } catch { /* ignore storage errors */ }
}

/** Call this in the browser console on any page to see what triggered the last logout. */
export function readLogoutLog(): void {
  console.info(sessionStorage.getItem(KEY) ?? '(ingen logg sparad)')
}

// Expose on window so it's callable from DevTools console without imports
if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__readLogoutLog = readLogoutLog
}
