import { useState } from 'react'
import { useEmployees } from '@/hooks/useEmployees'
import { useCreateInterview } from '@/hooks/useInterviews'
import { DatePicker } from '@/components/ui/DatePicker'
import { TimePicker } from '@/components/ui/TimePicker'
import { Button } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/ui/Avatar'

interface Props {
  clientId:   string
  clientName: string
  onClose:    () => void
}

export function BookInterviewModal({ clientId, clientName, onClose }: Props) {
  const { showToast }       = useToast()
  const { data: employees = [] } = useEmployees()
  const create = useCreateInterview()

  const [empId,           setEmpId]           = useState('')
  const [date,            setDate]            = useState('')
  const [time,            setTime]            = useState('')
  const [location,        setLocation]        = useState('')
  const [position,        setPosition]        = useState('')
  const [interviewerName, setInterviewerName] = useState('')
  const [interviewerRole, setInterviewerRole] = useState('')
  const [confirm,  setConfirm]  = useState(true)
  const [empSearch, setEmpSearch] = useState('')
  const [empOpen,   setEmpOpen]   = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  const activeEmployees = employees.filter(e => e.isActive)
  const filteredEmps = empSearch.trim()
    ? activeEmployees.filter(e => {
        const name = [e.profile?.firstName, e.profile?.lastName].filter(Boolean).join(' ').toLowerCase()
        return name.includes(empSearch.toLowerCase()) || e.email.toLowerCase().includes(empSearch.toLowerCase())
      })
    : activeEmployees

  const selectedEmp = employees.find(e => e.id === empId)
  const selectedName = selectedEmp
    ? [selectedEmp.profile?.firstName, selectedEmp.profile?.lastName].filter(Boolean).join(' ') || selectedEmp.email
    : ''

  function buildScheduledAt(): string | null {
    if (!date || !time) return null
    return new Date(`${date}T${time}:00`).toISOString()
  }

  const scheduledAt = buildScheduledAt()
  const isFuture = scheduledAt ? new Date(scheduledAt) > new Date() : false

  function submit() {
    if (!empId || !date || !time || !location.trim() || !position.trim() || !interviewerName.trim() || !interviewerRole.trim()) {
      setError('Fyll i alla fält.')
      return
    }
    if (!scheduledAt) { setError('Ogiltigt datum eller tid.'); return }
    setError(null)
    create.mutate(
      {
        clientId,
        employeeId: empId,
        scheduledAt,
        location: location.trim(),
        position: position.trim(),
        interviewerName: interviewerName.trim(),
        interviewerRole: interviewerRole.trim(),
        sendConfirmation: confirm && isFuture,
      },
      {
        onSuccess: () => { showToast('Intervju bokad', 'success'); onClose() },
        onError:   () => setError('Kunde inte boka intervjun. Försök igen.'),
      }
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-bg-card border border-subtle rounded-2xl shadow-modal w-full max-w-md p-6 space-y-5">

        <div>
          <h2 className="text-base font-semibold text-text-1">Boka intervju</h2>
          <p className="text-xs text-text-3 mt-0.5">{clientName}</p>
        </div>

        {/* Consultant picker */}
        <div className="space-y-1.5">
          <label className="field-label">Konsult</label>
          <div className="relative">
            <button
              type="button"
              onClick={() => { setEmpOpen(v => !v); setEmpSearch('') }}
              className="w-full flex items-center gap-2 px-3 py-2 bg-bg-input border border-mild rounded text-sm text-left transition-colors hover:border-purple/50"
            >
              {selectedEmp ? (
                <>
                  <Avatar name={selectedName} avatarUrl={selectedEmp.profile?.avatarUrl ?? null} size="sm" />
                  <span className="text-text-1 flex-1">{selectedName}</span>
                </>
              ) : (
                <span className="text-text-3 flex-1">Välj konsult…</span>
              )}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                className={`text-text-3 shrink-0 transition-transform ${empOpen ? 'rotate-180' : ''}`}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            {empOpen && (
              <div className="absolute z-10 mt-1 w-full bg-bg-card border border-mild rounded-lg shadow-modal overflow-hidden">
                <div className="p-2 border-b border-subtle">
                  <input
                    autoFocus
                    value={empSearch}
                    onChange={e => setEmpSearch(e.target.value)}
                    placeholder="Sök konsult…"
                    className="w-full px-2 py-1 text-sm bg-bg-input border border-mild rounded focus:outline-none focus:border-purple/60 text-text-1 placeholder:text-text-3"
                  />
                </div>
                <ul className="max-h-48 overflow-y-auto py-1">
                  {filteredEmps.length === 0 && (
                    <li className="px-3 py-2 text-xs text-text-3">Inga träffar</li>
                  )}
                  {filteredEmps.map(emp => {
                    const name = [emp.profile?.firstName, emp.profile?.lastName].filter(Boolean).join(' ') || emp.email
                    return (
                      <li key={emp.id}>
                        <button
                          type="button"
                          onMouseDown={() => { setEmpId(emp.id); setEmpOpen(false) }}
                          className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                            emp.id === empId ? 'bg-purple-bg text-purple-light' : 'text-text-1 hover:bg-bg-hover'
                          }`}
                        >
                          <Avatar name={name} avatarUrl={emp.profile?.avatarUrl ?? null} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate">{name}</p>
                            {emp.profile?.jobTitle && <p className="text-[11px] text-text-3 truncate">{emp.profile.jobTitle}</p>}
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Date and time */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="field-label">Datum</label>
            <DatePicker value={date} onChange={setDate} placeholder="Välj datum" />
          </div>
          <div className="space-y-1.5">
            <label className="field-label">Tid</label>
            <TimePicker value={time} onChange={setTime} />
          </div>
        </div>

        {/* Location */}
        <div className="space-y-1.5">
          <label className="field-label">Plats</label>
          <input
            type="text"
            value={location}
            onChange={e => setLocation(e.target.value)}
            placeholder="t.ex. Klientens kontor, Teams, Stockholm"
            className="field-input w-full"
          />
        </div>

        {/* Position */}
        <div className="space-y-1.5">
          <label className="field-label">Tjänst</label>
          <input
            type="text"
            value={position}
            onChange={e => setPosition(e.target.value)}
            placeholder="t.ex. Backend-utvecklare"
            className="field-input w-full"
          />
        </div>

        {/* Interviewer contact */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="field-label">Kontaktperson</label>
            <input
              type="text"
              value={interviewerName}
              onChange={e => setInterviewerName(e.target.value)}
              placeholder="Namn"
              className="field-input w-full"
            />
          </div>
          <div className="space-y-1.5">
            <label className="field-label">Roll</label>
            <input
              type="text"
              value={interviewerRole}
              onChange={e => setInterviewerRole(e.target.value)}
              placeholder="t.ex. Teamlead"
              className="field-input w-full"
            />
          </div>
        </div>

        {/* Confirmation email */}
        <label className={`flex items-center gap-2.5 cursor-pointer select-none ${!isFuture && date && time ? 'opacity-40' : ''}`}>
          <input
            type="checkbox"
            checked={confirm && isFuture}
            disabled={!isFuture && !!(date && time)}
            onChange={e => setConfirm(e.target.checked)}
            className="w-4 h-4 accent-purple rounded"
          />
          <span className="text-sm text-text-2">Skicka bekräftelsemejl till konsulten</span>
        </label>
        {date && time && !isFuture && (
          <p className="text-[11px] text-text-3 -mt-3">Datum i det förflutna — bekräftelsemejl skickas ej.</p>
        )}

        {error && <p className="text-xs text-danger">{error}</p>}

        <div className="flex justify-end gap-3 pt-1">
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button onClick={submit} disabled={create.isPending}>
            {create.isPending ? 'Bokar…' : 'Boka intervju'}
          </Button>
        </div>
      </div>
    </div>
  )
}
