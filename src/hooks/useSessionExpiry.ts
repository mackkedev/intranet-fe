import { useEffect, useRef, useState } from 'react'
import { auth } from '@/lib/firebase'
import { writeLogoutLog } from '@/lib/logoutLog'

// Must match FirebaseTokenFilter.MAX_SESSION_HOURS (backend).
const MAX_SESSION_MINUTES = 12 * 60  // 12 hours, must match FirebaseTokenFilter.MAX_SESSION_HOURS
const POLL_INTERVAL_MS    = 20_000   // check every 20 s

function fmtAge(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export function useSessionExpiry(): boolean {
  const [expired, setExpired] = useState(false)
  const expiredRef             = useRef(false)

  useEffect(() => {
    async function check() {
      if (expiredRef.current || !auth.currentUser) return
      try {
        const result   = await auth.currentUser.getIdTokenResult()
        const authTime = result.claims['auth_time'] as number | undefined
        if (!authTime) return

        const ageSeconds  = Date.now() / 1000 - authTime
        const limitSeconds = MAX_SESSION_MINUTES * 60

        console.info(
          `[SessionExpiry] Ålder: ${fmtAge(ageSeconds)} / gräns: ${fmtAge(limitSeconds)}` +
          ` — inloggad sedan ${new Date(authTime * 1000).toLocaleString('sv-SE')}`
        )

        if (ageSeconds > limitSeconds) {
          writeLogoutLog(
            `SessionExpiry: session gick ut — ålder ${fmtAge(ageSeconds)} överstiger` +
            ` gränsen ${fmtAge(limitSeconds)}`
          )
          expiredRef.current = true
          setExpired(true)
        }
      } catch (err) {
        writeLogoutLog(`SessionExpiry: kunde inte hämta token-resultat — ${String(err)}`)
      }
    }

    // Immediate check, then poll
    check()
    const timer = setInterval(check, POLL_INTERVAL_MS)

    // Also triggered instantly when an API call receives SESSION_EXPIRED
    function onExpired() {
      if (expiredRef.current) return
      writeLogoutLog(`SessionExpiry: 401 SESSION_EXPIRED mottagen från API — visar modal`)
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
