import { Modal, Button } from '@/components/ui'

interface Props {
  onClose:   () => void
  onConfirm: () => void
}

export function ParentalWarningModal({ onClose, onConfirm }: Props) {
  return (
    <Modal
      title="Föräldraledighet – viktigt"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button variant="primary" onClick={onConfirm}>Fortsätt</Button>
        </>
      }
    >
      <p className="text-sm text-text-2">
        Om du har fler än ett barn och vill rapportera föräldraledighet för ett
        annat barn än det första måste du uppdatera detta i Fortnox för att
        koppla rätt barn till utbetalningen.
      </p>
      <p className="text-sm text-text-2 mt-2">
        Rapporterar du för ditt förstfödda barn behöver du inte göra något i Fortnox.
      </p>
    </Modal>
  )
}
