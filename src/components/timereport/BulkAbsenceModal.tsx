import { useState } from 'react'
import { Modal, Button } from '@/components/ui'
import { DatePicker } from '@/components/ui/DatePicker'
import { ParentalWarningModal } from './ParentalWarningModal'
import clsx from 'clsx'
import type { DayType } from '@/types'

const ABSENCE_OPTIONS: { value: DayType; label: string; dot: string }[] = [
  { value: 'SICK',       label: 'Sjuk',           dot: 'bg-danger'    },
  { value: 'VAB',        label: 'VAB',            dot: 'bg-warning'   },
  { value: 'PARENTAL',   label: 'Föräldraledig',  dot: 'bg-pink-500'  },
  { value: 'PATERNITY',  label: 'Pappadagar',     dot: 'bg-sky-500'   },
  { value: 'LEAVE',      label: 'Tjänstledig',    dot: 'bg-slate-500' },
  { value: 'PERMISSION', label: 'Permission',     dot: 'bg-orange-500'},
]

interface Props {
  year:    number
  month:   number
  saving:  boolean
  onSave:  (start: string, end: string, dayType: DayType, hours: number) => Promise<void>
  onClose: () => void
}

export function BulkAbsenceModal({ year, month, saving, onSave, onClose }: Props) {
  const [startDate,          setStartDate]          = useState('')
  const [endDate,            setEndDate]            = useState('')
  const [dayType,            setDayType]            = useState<DayType | ''>('')
  const [hours,              setHours]              = useState(8)
  const [showParentalWarn,   setShowParentalWarn]   = useState(false)
  const [pendingSubmit,      setPendingSubmit]      = useState(false)

  const pad       = (n: number) => String(n).padStart(2, '0')
  const monthStart = `${year}-${pad(month)}-01`
  const monthEnd   = `${year}-${pad(month)}-${pad(new Date(year, month, 0).getDate())}`

  const canSave = startDate && endDate && endDate >= startDate && dayType !== ''

  async function submit() {
    if (!canSave) return
    await onSave(startDate, endDate, dayType as DayType, hours)
    onClose()
  }

  function handleSaveClick() {
    if (!canSave) return
    if (dayType === 'PARENTAL') {
      setShowParentalWarn(true)
    } else {
      submit()
    }
  }

  return (
    <>
      {showParentalWarn && (
        <ParentalWarningModal
          onConfirm={() => { setShowParentalWarn(false); setPendingSubmit(true); submit() }}
          onClose={() => { setShowParentalWarn(false); setPendingSubmit(false) }}
        />
      )}

      <Modal
        title="Rapportera frånvaro"
        onClose={onClose}
        disableBackdropClose={saving || pendingSubmit}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving || pendingSubmit}>Avbryt</Button>
            <Button
              variant="primary"
              onClick={handleSaveClick}
              loading={saving || pendingSubmit}
              disabled={!canSave}
            >
              Spara
            </Button>
          </>
        }
      >
        <div className="space-y-5">

          {/* Date range */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-text-2">Från</label>
              <DatePicker
                value={startDate}
                onChange={v => { setStartDate(v); if (endDate && endDate < v) setEndDate('') }}
                min={monthStart}
                max={monthEnd}
                placeholder="Välj startdatum"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-text-2">Till</label>
              <DatePicker
                value={endDate}
                onChange={setEndDate}
                min={startDate || monthStart}
                max={monthEnd}
                placeholder="Välj slutdatum"
              />
            </div>
          </div>

          {/* Absence type */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-text-2">Typ av frånvaro</label>
            <div className="flex flex-wrap gap-2">
              {ABSENCE_OPTIONS.map(opt => {
                const active = dayType === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDayType(opt.value)}
                    className={clsx(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded text-sm border transition-colors',
                      active
                        ? 'bg-purple-bg border-purple/40 text-purple-light font-medium'
                        : 'border-subtle text-text-2 hover:bg-bg-hover hover:text-text-1'
                    )}
                  >
                    <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', opt.dot)} />
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Hours per day */}
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-text-2">Timmar per dag</label>
            <div className="flex items-center rounded-lg border border-subtle bg-bg-input overflow-hidden w-fit">
              <button
                type="button"
                onClick={() => setHours(h => Math.max(0.5, Math.round((h - 0.5) * 2) / 2))}
                className="px-3 py-2 text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-sm leading-none select-none"
              >−</button>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={hours}
                onChange={e => setHours(parseFloat(e.target.value) || 8)}
                className="w-12 text-center bg-transparent text-sm text-text-1 font-mono tabular-nums focus:outline-none
                           [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <button
                type="button"
                onClick={() => setHours(h => Math.round((h + 0.5) * 2) / 2)}
                className="px-3 py-2 text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-sm leading-none select-none"
              >+</button>
            </div>
          </div>

          <p className="text-xs text-text-3">Helger hoppas över automatiskt.</p>
        </div>
      </Modal>
    </>
  )
}
