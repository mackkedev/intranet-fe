import { useEffect, useRef, useState } from 'react'
import { auth } from '@/lib/firebase'

// Must match FirebaseTokenFilter.MAX_SESSION_HOURS (backend).
// Currently 1 minute for testing; change to 12 * 60 for production.
const MAX_SESSION_MINUTES = 12 * 60  // 12 hours, must match FirebaseTokenFilter.MAX_SESSION_HOURS
const POLL_INTERVAL_MS    = 20_000  // check every 20 s

export function useSessionExpiry(): boolean {
  const [expired, setExpired]   = useState(false)
  const expiredRef               = useRef(false)

  useEffect(() => {
    async function check() {
      if (expiredRef.current || !auth.currentUser) return
      try {
        const result   = await auth.currentUser.getIdTokenResult()
        const authTime = result.claims['auth_time'] as number | undefined
        if (!authTime) return
        const ageSeconds = Date.now() / 1000 - authTime
        if (ageSeconds > MAX_SESSION_MINUTES * 60) {
          expiredRef.current = true
          setExpired(true)
        }
      } catch {
        // ignore — backend 401 will dispatch the event if a call is made
      }
    }

    // Immediate check, then poll
    check()
    const timer = setInterval(check, POLL_INTERVAL_MS)

    // Also triggered instantly when an API call receives SESSION_EXPIRED
    function onExpired() {
      if (expiredRef.current) return
      expiredRef.current = true
      setExpired(true)
    }
    window.addEventListener('auth:session-expired', onExpired)

    return () => {
      clearInterval(timer)
      window.removeEventListener('auth:session-expired', onExpired)
    }
  }, [])

  return expired
}
