import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { Button } from '@/components/ui'
import { WARNING_SECONDS } from '@/hooks/useInactivityLogout'
import { writeLogoutLog } from '@/lib/logoutLog'

interface Props {
  secondsLeft: number
  onDismiss:   () => void
}

function formatCountdown(s: number): string {
  const m   = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}

export function InactivityWarningModal({ secondsLeft, onDismiss }: Props) {
  const pct = (secondsLeft / WARNING_SECONDS) * 100

  const handleLogout = async () => {
    writeLogoutLog('Inaktivitet: Användaren klickade "Logga ut" i varningsmodalen')
    await signOut(auth)
    // Navigation handled by onAuthStateChanged → setEmployee(null) → ProtectedLayout <Navigate>
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(0,0,0,0.6)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: 'easeOut' }}
        className="w-full max-w-sm"
        style={{
          background:    'var(--color-bg-card)',
          border:        '0.5px solid var(--color-border-subtle)',
          borderRadius:  '16px',
          padding:       '24px',
          boxShadow:     '0 8px 32px rgba(0,0,0,0.4)',
        }}
      >
        {/* Title */}
        <p
          className="font-semibold text-text-1 mb-3"
          style={{ fontSize: '15px' }}
        >
          Din session håller på att gå ut
        </p>

        {/* Body */}
        <p className="text-sm text-text-2 mb-5">
          Du loggas ut automatiskt om{' '}
          <span className="font-semibold text-text-1 tabular-nums">
            {formatCountdown(secondsLeft)}
          </span>{' '}
          på grund av inaktivitet.
        </p>

        {/* Progress bar */}
        <div
          className="mb-6"
          style={{
            height:       '4px',
            borderRadius: '99px',
            background:   'var(--color-bg-hover)',
          }}
        >
          <div
            style={{
              height:       '100%',
              borderRadius: '99px',
              background:   'var(--color-purple)',
              width:        `${pct}%`,
              transition:   'width 1s linear',
            }}
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={handleLogout}>
            Logga ut
          </Button>
          <Button autoFocus onClick={onDismiss}>
            Stanna inloggad
          </Button>
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
