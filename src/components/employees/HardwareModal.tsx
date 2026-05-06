import { useState } from 'react'
import { Modal, Button } from '@/components/ui'
import { FieldError } from '@/components/ui/FieldError'
import { DatePicker } from '@/components/ui/DatePicker'
import { useToast } from '@/components/ui/Toast'
import { useAddHardware, useUpdateHardware } from '@/hooks/useHardware'
import type { EmployeeHardware, CreateHardwareRequest } from '@/types'

interface HardwareModalProps {
  employeeId: string
  hardware?:  EmployeeHardware
  onClose:    () => void
}

export function HardwareModal({ employeeId, hardware, onClose }: HardwareModalProps) {
  const { showToast } = useToast()
  const addMut    = useAddHardware(employeeId)
  const updateMut = useUpdateHardware(employeeId, hardware?.id ?? '')

  const [type,         setType]         = useState(hardware?.type         ?? '')
  const [name,         setName]         = useState(hardware?.name         ?? '')
  const [serialNumber, setSerialNumber] = useState(hardware?.serialNumber ?? '')
  const [purchaseDate, setPurchaseDate] = useState(hardware?.purchaseDate ?? '')
  const [errors,       setErrors]       = useState<Record<string, string>>({})

  const isEdit = !!hardware
  const mut    = isEdit ? updateMut : addMut
  const isPending = mut.isPending

  function validate(): boolean {
    const e: Record<string, string> = {}
    if (!type.trim())  e.type = 'Typ krävs'
    if (!name.trim())  e.name = 'Namn krävs'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSubmit() {
    if (!validate()) return

    const payload: CreateHardwareRequest = {
      type:         type.trim(),
      name:         name.trim(),
      serialNumber: serialNumber.trim() || null,
      purchaseDate: purchaseDate || null,
    }

    mut.mutate(payload, {
      onSuccess: () => {
        showToast('Hårdvara sparad', 'success')
        onClose()
      },
      onError: () => showToast('Något gick fel', 'error'),
    })
  }

  return (
    <Modal
      title={isEdit ? 'Redigera hårdvara' : 'Lägg till hårdvara'}
      onClose={onClose}
      disableBackdropClose={isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isPending}>Avbryt</Button>
          <Button onClick={handleSubmit} loading={isPending}>Spara</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="field-label">Typ *</label>
          <input
            value={type}
            onChange={e => setType(e.target.value)}
            placeholder="t.ex. MacBook Pro, iPhone, Skärm"
            className="field-input"
          />
          <p className="text-xs text-text-3 mt-1">Fritext — skriv vilken typ av hårdvara det är</p>
          <FieldError message={errors.type} />
        </div>

        <div>
          <label className="field-label">Namn *</label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder='t.ex. MacBook Pro 14" M3 Space Black'
            className="field-input"
          />
          <FieldError message={errors.name} />
        </div>

        <div>
          <label className="field-label">Serienummer</label>
          <input
            value={serialNumber}
            onChange={e => setSerialNumber(e.target.value)}
            placeholder="t.ex. C02XG2JHJG5J"
            className="field-input"
          />
        </div>

        <div>
          <label className="field-label">Inköpsdatum</label>
          <DatePicker
            value={purchaseDate}
            onChange={v => setPurchaseDate(v)}
            placeholder="Välj inköpsdatum"
          />
        </div>
      </div>
    </Modal>
  )
}
