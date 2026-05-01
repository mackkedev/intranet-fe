import { Modal, Button } from '@/components/ui'

interface Props {
  employeeName:  string
  amount:        number | null
  billableHours: number | null
  onClose:       () => void
  onConfirm:     () => void
  loading:       boolean
}

export function SubmitConfirmModal({ employeeName, amount, billableHours, onClose, onConfirm, loading }: Props) {
  const amountStr = amount != null
    ? amount.toLocaleString('sv-SE') + ' kr'
    : '— kr'

  return (
    <Modal
      title="Skicka till Fortnox"
      onClose={onClose}
      disableBackdropClose={loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Avbryt</Button>
          <Button variant="primary" onClick={onConfirm} loading={loading}>Skicka</Button>
        </>
      }
    >
      <p className="text-sm text-text-2">
        Skicka tidrapport för <span className="text-text-1 font-medium">{employeeName}</span> till Fortnox?
      </p>
      <p className="text-sm text-text-3 mt-1">
        Fakturabelopp: <span className="text-text-2">{amountStr}</span> för{' '}
        <span className="text-text-2">{billableHours ?? '—'}h</span> timmar.
      </p>
    </Modal>
  )
}
