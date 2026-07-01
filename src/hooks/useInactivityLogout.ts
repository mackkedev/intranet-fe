import { useState, useEffect, useRef, useCallback } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'

const INACTIVITY_LIMIT = 30 * 60 * 1000   // 30 * 60 * 1000 for test and production (30 min)
const WARNING_BEFORE   = 2 * 60 * 1000   //  2 * 60 * 1000 for test and production (2 min)
const RESET_DEBOUNCE   = 3 * 1000        // throttle activity resets to once every 3 s
export const WARNING_SECONDS = WARNING_BEFORE / 1000

const ACTIVITY_EVENTS = [
  'mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart',
] as const

export interface InactivityState {
  showWarning: boolean
  secondsLeft: number
  dismiss:     () => void
}

export function useInactivityLogout(): InactivityState {
  const [showWarning, setShowWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(WARNING_SECONDS)

  const logoutTimerRef   = useRef<number>(0)
  const warningTimerRef  = useRef<number>(0)
  const debounceTimerRef = useRef<number>(0)
  const countdownRef     = useRef<number>(0)

  const clearTimers = useCallback(() => {
    clearTimeout(logoutTimerRef.current)
    clearTimeout(warningTimerRef.current)
    clearTimeout(debounceTimerRef.current)
    clearInterval(countdownRef.current)
  }, [])

  const doLogout = useCallback(async () => {
    clearTimers()
    await signOut(auth)
    window.location.href = '/login'
  }, [clearTimers])

  const resetTimers = useCallback(() => {
    clearTimers()
    setShowWarning(false)

    warningTimerRef.current = window.setTimeout(() => {
      setShowWarning(true)
      setSecondsLeft(WARNING_SECONDS)
      countdownRef.current = window.setInterval(() => {
        setSecondsLeft(s => (s > 0 ? s - 1 : 0))
      }, 1000)
    }, INACTIVITY_LIMIT - WARNING_BEFORE)

    logoutTimerRef.current = window.setTimeout(doLogout, INACTIVITY_LIMIT)
  }, [clearTimers, doLogout])

  const handleActivity = useCallback(() => {
    clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = window.setTimeout(resetTimers, RESET_DEBOUNCE)
  }, [resetTimers])

  useEffect(() => {
    resetTimers()
    ACTIVITY_EVENTS.forEach(ev =>
      window.addEventListener(ev, handleActivity, { passive: true })
    )
    return () => {
      clearTimers()
      ACTIVITY_EVENTS.forEach(ev =>
        window.removeEventListener(ev, handleActivity)
      )
    }
  }, [resetTimers, handleActivity, clearTimers])

  return { showWarning, secondsLeft, dismiss: resetTimers }
}
