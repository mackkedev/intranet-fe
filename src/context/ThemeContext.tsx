import { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { useUpdateTheme } from '@/hooks/useTheme'
import type { ThemePreference } from '@/types'

type ResolvedTheme = 'light' | 'dark'

interface ThemeContextValue {
  preference:    ThemePreference
  resolvedTheme: ResolvedTheme
  setTheme:      (t: ThemePreference) => void
}

export const ThemeContext = createContext<ThemeContextValue>({
  preference:    'SYSTEM',
  resolvedTheme: 'dark',
  setTheme:      () => {},
})

export const useTheme = () => useContext(ThemeContext)

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { employee } = useAuth()
  const updateTheme  = useUpdateTheme()

  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    const saved = localStorage.getItem('theme-preference')
    return (saved as ThemePreference) || 'SYSTEM'
  })

  // Track system preference changes
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

  useEffect(() => {
    if (preference !== 'SYSTEM') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) =>
      setSystemTheme(e.matches ? 'dark' : 'light')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [preference])

  const resolvedTheme = useMemo<ResolvedTheme>(() => {
    if (preference === 'LIGHT')  return 'light'
    if (preference === 'DARK')   return 'dark'
    return systemTheme
  }, [preference, systemTheme])

  // Apply to DOM
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolvedTheme)
  }, [resolvedTheme])

  // Sync from employee profile
  useEffect(() => {
    if (!employee?.theme) return
    const pref = employee.theme as ThemePreference
    setPreferenceState(pref)
    localStorage.setItem('theme-preference', pref)
  }, [employee?.theme])

  const setTheme = useCallback((newPref: ThemePreference) => {
    setPreferenceState(newPref)
    localStorage.setItem('theme-preference', newPref)
    updateTheme.mutate(newPref)
  }, [updateTheme])

  return (
    <ThemeContext.Provider value={{ preference, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
