import { useState, useEffect, useRef, useCallback } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'

const INACTIVITY_LIMIT = 30 * 60 * 1000   // 30 min — warning at 28 min, logout at 30 min
const WARNING_BEFORE   =  2 * 60 * 1000   // show warning this many ms before logout
const RESET_DEBOUNCE   =  3 * 1000        // throttle activity resets to once every 3 s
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
  // Tracks real wall-clock time of last activity so we can catch up when
  // Chrome freezes background-tab timers (Chrome ≥ 88 power saving).
  const lastActivityRef  = useRef<number>(Date.now())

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
    lastActivityRef.current = Date.now()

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

  // Chrome freezes background-tab timers so setTimeout may never fire while
  // the tab is hidden. On tab focus we check elapsed wall-clock time and act
  // immediately if the threshold was passed while the tab was frozen.
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState !== 'visible') return

      const elapsed = Date.now() - lastActivityRef.current

      if (elapsed >= INACTIVITY_LIMIT) {
        // Limit already exceeded — log out immediately, no warning.
        void doLogout()
      } else if (elapsed >= INACTIVITY_LIMIT - WARNING_BEFORE) {
        // In the warning window — show modal with the actual time left.
        const secondsRemaining = Math.max(
          Math.ceil((INACTIVITY_LIMIT - elapsed) / 1000),
          0,
        )
        clearInterval(countdownRef.current)
        setShowWarning(true)
        setSecondsLeft(secondsRemaining)
        countdownRef.current = window.setInterval(() => {
          setSecondsLeft(s => (s > 0 ? s - 1 : 0))
        }, 1000)
      }
      // Otherwise timers are still running normally — do nothing.
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [doLogout])

  return { showWarning, secondsLeft, dismiss: resetTimers }
}
