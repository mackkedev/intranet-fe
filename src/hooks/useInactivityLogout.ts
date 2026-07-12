import { useState, useEffect, useRef, useCallback } from 'react'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { writeLogoutLog } from '@/lib/logoutLog'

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

  const warningTimerRef  = useRef<number>(0)
  const debounceTimerRef = useRef<number>(0)
  const countdownRef     = useRef<number>(0)
  const lastActivityRef  = useRef<number>(Date.now())
  // Wall-clock timestamp of when the logout should fire — set in resetTimers,
  // read by the countdown interval so it always shows accurate remaining seconds.
  const logoutAtRef      = useRef<number>(0)

  const clearTimers = useCallback(() => {
    clearTimeout(warningTimerRef.current)
    clearTimeout(debounceTimerRef.current)
    clearInterval(countdownRef.current)
  }, [])

  const doLogout = useCallback(async (reason: string) => {
    writeLogoutLog(`Inaktivitet: ${reason}`)
    clearTimers()
    await signOut(auth)
    // Navigation handled by onAuthStateChanged → setEmployee(null) → ProtectedLayout <Navigate>
  }, [clearTimers])

  // Starts (or restarts) the countdown interval.  Uses Date.now() on every tick
  // so the display always reflects real elapsed time, regardless of how often the
  // interval actually fires (Chrome throttles setInterval in background tabs).
  // Logout is triggered here — when the countdown hits 0 — making it the single
  // source of truth instead of a parallel setTimeout that could fire early.
  const startCountdown = useCallback(() => {
    clearInterval(countdownRef.current)
    countdownRef.current = window.setInterval(() => {
      const remaining = Math.max(Math.ceil((logoutAtRef.current - Date.now()) / 1000), 0)
      setSecondsLeft(remaining)
      if (remaining <= 0) {
        clearInterval(countdownRef.current)
        void doLogout(`Nedräknaren nådde noll (${INACTIVITY_LIMIT / 60000} min inaktivitet)`)
      }
    }, 500)
  }, [doLogout])

  const resetTimers = useCallback(() => {
    clearTimers()
    setShowWarning(false)

    const now = Date.now()
    lastActivityRef.current = now
    logoutAtRef.current     = now + INACTIVITY_LIMIT

    warningTimerRef.current = window.setTimeout(() => {
      console.info(
        `[Inactivity] Varningsmodal visas — ${INACTIVITY_LIMIT / 60000} min inaktivitet` +
        ` (${new Date().toLocaleTimeString('sv-SE')})`
      )
      setShowWarning(true)
      setSecondsLeft(Math.ceil(WARNING_BEFORE / 1000))
      startCountdown()
    }, INACTIVITY_LIMIT - WARNING_BEFORE)
  }, [clearTimers, startCountdown])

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

  // Chrome freezes background-tab timers, so setTimeout may never fire while
  // the tab is hidden. On tab focus we check elapsed wall-clock time and act
  // immediately if the threshold was passed while the tab was frozen.
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState !== 'visible') return

      const elapsed    = Date.now() - lastActivityRef.current
      const elapsedMin = Math.round(elapsed / 60000)
      const limitMin   = INACTIVITY_LIMIT / 60000
      const warningMin = (INACTIVITY_LIMIT - WARNING_BEFORE) / 60000

      console.info(
        `[Inactivity] Flik synlig igen — ${elapsedMin} min sedan senaste aktivitet` +
        ` (gräns: ${limitMin} min, varning vid: ${warningMin} min)`
      )

      if (elapsed >= INACTIVITY_LIMIT) {
        void doLogout(
          `Synlighetsändring: ${elapsedMin} min inaktivitet överstiger gränsen ${limitMin} min`
        )
      } else if (elapsed >= INACTIVITY_LIMIT - WARNING_BEFORE) {
        console.info(
          `[Inactivity] Varningsfönstret — ${Math.ceil((logoutAtRef.current - Date.now()) / 1000)}s kvar`
        )
        setShowWarning(true)
        // logoutAtRef.current is already correct (set in resetTimers).
        // Restart the countdown interval so it runs now that the tab is visible.
        startCountdown()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [doLogout, startCountdown])

  return { showWarning, secondsLeft, dismiss: resetTimers }
}
