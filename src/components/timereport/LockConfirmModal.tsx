import { Modal, Button } from '@/components/ui'

interface Props {
  onClose:   () => void
  onConfirm: () => void
  loading:   boolean
}

export function LockConfirmModal({ onClose, onConfirm, loading }: Props) {
  return (
    <Modal
      title="Klarmarkera månad"
      onClose={onClose}
      disableBackdropClose={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Avbryt</Button>
          <Button variant="primary" onClick={onConfirm} loading={loading}>Klarmarkera</Button>
        </>
      }
    >
      <p className="text-sm text-text-2">
        Är du säker? Du kan inte ändra din tidrapport efter att du klarmarkerat månaden.
      </p>
    </Modal>
  )
}
