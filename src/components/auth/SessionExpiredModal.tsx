import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { signOut } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { Button } from '@/components/ui'

export function SessionExpiredModal() {
  const handleLogin = async () => {
    await signOut(auth)
    window.location.href = '/login'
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
          background:   'var(--color-bg-card)',
          border:       '0.5px solid var(--color-border-subtle)',
          borderRadius: '16px',
          padding:      '24px',
          boxShadow:    '0 8px 32px rgba(0,0,0,0.4)',
        }}
      >
        <p className="font-semibold text-text-1 mb-3" style={{ fontSize: '15px' }}>
          Din session har gått ut
        </p>
        <p className="text-sm text-text-2 mb-6">
          Du har blivit utloggad eftersom din session har gått ut.
          Logga in igen för att fortsätta.
        </p>
        <div className="flex justify-end">
          <Button onClick={handleLogin}>Logga in igen</Button>
        </div>
      </motion.div>
    </div>,
    document.body,
  )
}
