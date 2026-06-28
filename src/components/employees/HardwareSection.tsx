import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'
import { Spinner, Button, Modal } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useEmployeeHardware, useDeleteHardware } from '@/hooks/useHardware'
import { HardwareModal } from './HardwareModal'
import type { EmployeeHardware } from '@/types'

interface HardwareSectionProps {
  employeeId: string
  canEdit:    boolean
}

function fmtDate(dateStr: string): string {
  return format(parseISO(dateStr), 'd MMM yyyy', { locale: sv })
}

function HardwareIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-text-3 shrink-0">
      <rect x="2" y="3" width="20" height="14" rx="2" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M8 21h8M12 17v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  )
}

function IconPencil() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11.5 2.5a1.5 1.5 0 0 1 2.121 2.121L5 13.243 2 14l.757-3L11.5 2.5z"/>
    </svg>
  )
}

function IconTrash() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="2 4 14 4"/>
      <path d="M13 4l-.867 9.534A1 1 0 0 1 11.138 14H4.862a1 1 0 0 1-.995-.466L3 4"/>
      <path d="M6.5 4V2.5h3V4"/>
    </svg>
  )
}

function DeleteConfirmModal({
  item,
  employeeId,
  onClose,
}: {
  item:       EmployeeHardware
  employeeId: string
  onClose:    () => void
}) {
  const { showToast } = useToast()
  const deleteMut     = useDeleteHardware(employeeId)

  return (
    <Modal
      title="Ta bort hårdvara?"
      onClose={onClose}
      disableBackdropClose={deleteMut.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleteMut.isPending}>Avbryt</Button>
          <Button
            variant="danger"
            loading={deleteMut.isPending}
            onClick={() =>
              deleteMut.mutate(item.id, {
                onSuccess: () => { showToast(`${item.name} borttagen`, 'success'); onClose() },
                onError:   () => showToast('Något gick fel', 'error'),
              })
            }
          >
            Ta bort
          </Button>
        </>
      }
    >
      <p className="text-sm text-text-2">
        Ta bort <span className="font-medium text-text-1">{item.name}</span>? Detta kan inte ångras.
      </p>
    </Modal>
  )
}

export function HardwareSection({ employeeId, canEdit }: HardwareSectionProps) {
  const { data: hardware = [], isLoading, error } = useEmployeeHardware(employeeId)

  const [addOpen,     setAddOpen]     = useState(false)
  const [editItem,    setEditItem]    = useState<EmployeeHardware | null>(null)
  const [deleteItem,  setDeleteItem]  = useState<EmployeeHardware | null>(null)

  return (
    <>
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <p className="section-label">Hårdvara</p>
          {canEdit && hardware.length > 0 && (
            <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
              + Lägg till
            </Button>
          )}
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex justify-center py-8"><Spinner /></div>
        ) : error ? (
          <p className="text-sm text-danger py-4">Kunde inte ladda hårdvara.</p>
        ) : hardware.length === 0 ? (
          <div className="py-4 text-center space-y-2">
            <p className="text-sm text-text-3">
              {canEdit ? 'Ingen hårdvara registrerad — lägg till den första' : 'Ingen hårdvara registrerad'}
            </p>
            {canEdit && (
              <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
                + Lägg till hårdvara
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {hardware.map(item => (
              <div
                key={item.id}
                className="bg-bg-card border border-subtle rounded-lg flex items-center gap-3"
                style={{ padding: '12px 16px' }}
              >
                {/* Icon + info */}
                <HardwareIcon />
                <div className="flex-1 min-w-0">
                  <p
                    className="text-text-3 uppercase tracking-wider"
                    style={{ fontSize: 11, letterSpacing: '0.06em' }}
                  >
                    {item.type}
                  </p>
                  <p className="text-text-1 font-medium truncate" style={{ fontSize: 13 }}>
                    {item.name}
                  </p>
                </div>

                {/* Meta */}
                <div className="flex items-center gap-4 shrink-0">
                  {item.serialNumber && (
                    <div className="text-right hidden sm:block">
                      <p className="text-text-3" style={{ fontSize: 10 }}>S/N</p>
                      <p className="font-mono text-text-2" style={{ fontSize: 11 }}>
                        {item.serialNumber}
                      </p>
                    </div>
                  )}
                  {item.purchaseDate && (
                    <p className="text-text-3 hidden sm:block" style={{ fontSize: 11 }}>
                      {fmtDate(item.purchaseDate)}
                    </p>
                  )}

                  {canEdit && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setEditItem(item)}
                        className="p-1.5 text-text-3 hover:text-text-1 hover:bg-bg-hover rounded transition-colors"
                        title="Redigera"
                      >
                        <IconPencil />
                      </button>
                      <button
                        onClick={() => setDeleteItem(item)}
                        className="p-1.5 text-text-3 hover:text-danger hover:bg-danger-bg rounded transition-colors"
                        title="Ta bort"
                      >
                        <IconTrash />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {addOpen && (
        <HardwareModal employeeId={employeeId} onClose={() => setAddOpen(false)} />
      )}
      {editItem && (
        <HardwareModal
          employeeId={employeeId}
          hardware={editItem}
          onClose={() => setEditItem(null)}
        />
      )}
      {deleteItem && (
        <DeleteConfirmModal
          item={deleteItem}
          employeeId={employeeId}
          onClose={() => setDeleteItem(null)}
        />
      )}
    </>
  )
}
