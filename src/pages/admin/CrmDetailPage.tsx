import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useClient } from '@/hooks/useClients'
import { usePlacements, useCreateAssignment, useUpdateHourlyRate, useExtendAssignment } from '@/hooks/usePlacements'
import { useEmployees } from '@/hooks/useEmployees'
import { useNotes, useCreateNote } from '@/hooks/useNotes'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/ui/Avatar'
import { Spinner, EmptyState, Button } from '@/components/ui'
import { DatePicker } from '@/components/ui/DatePicker'
import { EditClientModal } from '@/components/crm/EditClientModal'
import { SWEDISH_MONTHS, formatSwedishDate } from '@/lib/dateUtils'
import { InterviewTab } from '@/components/crm/InterviewTab'
import type { ClientDto, AssignmentDto, NoteDto } from '@/types'

// ── Helpers ────────────────────────────────────────────────────

function svDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr + 'T00:00:00')
  return `${d.getDate()} ${SWEDISH_MONTHS[d.getMonth()].toLowerCase()} ${d.getFullYear()}`
}

function svMonthYear(dateStr: string): string {
  const d = new Date(dateStr)
  return `${SWEDISH_MONTHS[d.getMonth()].toLowerCase()} ${d.getFullYear()}`
}

function fmtRate(rate: number | null): string | null {
  if (rate == null) return null
  return rate.toLocaleString('sv-SE') + ' kr/h'
}

// ── Sub-components ─────────────────────────────────────────────

function StatusBadge({ status }: { status: ClientDto['status'] }) {
  if (status === 'ACTIVE')   return <span className="badge-active">Aktiv</span>
  if (status === 'PROSPECT') return <span className="badge-prospect">Prospekt</span>
  return <span className="badge-ended">Inaktiv</span>
}

function EndingBadge({ endDate }: { endDate: string | null }) {
  const days = endDate
    ? Math.ceil((new Date(endDate + 'T00:00:00').getTime() - Date.now()) / 86_400_000)
    : null
  if (days == null) return <span className="badge-ending">Avslutas snart</span>
  return (
    <span className={`text-[11px] font-medium flex items-center gap-1 ${days <= 7 ? 'text-danger' : 'text-warning'}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      Om {days} dagar
    </span>
  )
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <p className="field-label">{label}</p>
      <p className="text-sm text-text-1 mt-0.5 truncate">{value ?? <span className="text-text-3">—</span>}</p>
    </div>
  )
}

function ConsultantRow({ a, dimmed = false, showRate = true, editable = false }: {
  a:         AssignmentDto
  dimmed?:   boolean
  showRate?: boolean
  editable?: boolean
}) {
  const [editingRate,    setEditingRate]    = useState(false)
  const [editingEndDate, setEditingEndDate] = useState(false)
  const [rateDraft,      setRateDraft]      = useState('')
  const [endDateDraft,   setEndDateDraft]   = useState('')
  const inputRef  = useRef<HTMLInputElement>(null)
  const updateRate  = useUpdateHourlyRate()
  const extendAssignment = useExtendAssignment()

  function startEditRate() {
    setRateDraft(String(a.hourlyRate ?? ''))
    setEditingRate(true)
    setTimeout(() => inputRef.current?.select(), 0)
  }

  function saveRate() {
    const val = Number(rateDraft)
    if (!rateDraft || isNaN(val) || val <= 0) { setEditingRate(false); return }
    updateRate.mutate(
      { id: a.id, hourlyRate: val },
      { onSuccess: () => setEditingRate(false) }
    )
  }

  function startEditEndDate() {
    setEndDateDraft(a.endDate ?? '')
    setEditingEndDate(true)
  }

  function saveEndDate() {
    if (!endDateDraft) { setEditingEndDate(false); return }
    extendAssignment.mutate(
      { id: a.id, endDate: endDateDraft },
      { onSuccess: () => setEditingEndDate(false) }
    )
  }

  return (
    <li className={`flex items-start justify-between gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0 ${dimmed ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-2.5 min-w-0">
        <Avatar name={a.fullName} avatarUrl={a.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-1">{a.fullName}</p>
          {a.jobTitle && <p className="text-xs text-text-3">{a.jobTitle}</p>}
          <p className="text-xs text-text-2 mt-0.5">{a.projectName}</p>

          {/* End-date row */}
          <p className="text-xs text-text-3 mt-0.5">
            {svDate(a.startDate)}
            {a.endDate ? ` – ${svDate(a.endDate)}` : ' – pågående'}
            {editable && !editingEndDate && (
              <button
                onClick={startEditEndDate}
                className="ml-1.5 text-text-3 hover:text-purple-light transition-colors"
                title="Ändra slutdatum"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="inline -mt-0.5">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
              </button>
            )}
          </p>

          {/* Inline end-date editor */}
          {editable && editingEndDate && (
            <div className="mt-2 space-y-1.5">
              <DatePicker
                value={endDateDraft}
                onChange={setEndDateDraft}
                min={(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10) })()}
                placeholder="Välj nytt slutdatum"
              />
              <div className="flex items-center gap-3">
                <button
                  onClick={saveEndDate}
                  disabled={!endDateDraft || extendAssignment.isPending}
                  className="text-xs font-medium text-success hover:opacity-70 disabled:opacity-40 transition-opacity"
                >
                  {extendAssignment.isPending ? 'Sparar…' : 'Spara'}
                </button>
                <button
                  onClick={() => setEditingEndDate(false)}
                  className="text-xs text-text-3 hover:text-text-1 transition-colors"
                >
                  Avbryt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        {a.status === 'ACTIVE'      && <span className="badge-active">Aktiv</span>}
        {a.status === 'ENDING_SOON' && <EndingBadge endDate={a.endDate} />}
        {a.status === 'ENDED'       && <span className="badge-ended">Avslutad</span>}
        {showRate && (
          editingRate ? (
            <div className="flex items-center gap-1">
              <input
                ref={inputRef}
                type="text"
                inputMode="numeric"
                value={rateDraft}
                onChange={e => setRateDraft(e.target.value.replace(/\D/g, ''))}
                onKeyDown={e => {
                  if (e.key === 'Enter')  saveRate()
                  if (e.key === 'Escape') setEditingRate(false)
                }}
                className="w-20 text-xs px-1.5 py-0.5 rounded bg-bg-hover border border-subtle text-text-1 tabular-nums focus:outline-none focus:border-purple"
              />
              <button
                onClick={saveRate}
                disabled={updateRate.isPending}
                className="text-success hover:opacity-70 text-xs leading-none"
                aria-label="Spara"
              >✓</button>
              <button
                onClick={() => setEditingRate(false)}
                className="text-text-3 hover:text-text-1 text-xs leading-none"
                aria-label="Avbryt"
              >✕</button>
            </div>
          ) : (
            editable ? (
              <button
                onClick={startEditRate}
                className="text-[11px] font-medium text-purple-light tabular-nums hover:underline"
                title="Klicka för att ändra timpris"
              >
                {a.hourlyRate != null ? fmtRate(a.hourlyRate) : '+ Lägg till timpris'}
              </button>
            ) : a.hourlyRate != null ? (
              <span className="text-[11px] font-medium text-purple-light tabular-nums">
                {fmtRate(a.hourlyRate)}
              </span>
            ) : null
          )
        )}
      </div>
    </li>
  )
}

// ── Note timeline item ─────────────────────────────────────────

function NoteItem({ note }: { note: NoteDto }) {
  return (
    <div className="flex gap-3 py-4 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
      <Avatar name={note.createdByName} avatarUrl={note.createdByAvatarUrl} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="text-sm font-medium text-text-1">{note.createdByName}</span>
          {note.taggedEmployeeName && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple/15 text-purple-light">
              {note.taggedEmployeeName}
            </span>
          )}
          <span className="text-xs text-text-3 ml-auto">{formatSwedishDate(note.createdAt)}</span>
        </div>
        <p className="text-sm text-text-2 whitespace-pre-wrap">{note.content}</p>
      </div>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────

type Tab = 'consultants' | 'notes' | 'interviews'

export function CrmDetailPage() {
  const { id }        = useParams<{ id: string }>()
  const navigate      = useNavigate()
  const { showToast } = useToast()

  const [tab,              setTab]             = useState<Tab>('consultants')
  const [editing,          setEditing]         = useState(false)
  const [addingConsultant, setAddingConsultant] = useState(false)
  const [empId,            setEmpId]           = useState('')
  const [empDropOpen,      setEmpDropOpen]     = useState(false)
  const empDropRef = useRef<HTMLDivElement>(null)
  const [projectName,      setProjectName]     = useState('')
  const [startDate,        setStartDate]       = useState('')
  const [hourlyRate,       setHourlyRate]      = useState('')
  const [formError,        setFormError]       = useState<string | null>(null)

  // Notes state
  const [noteContent,        setNoteContent]       = useState('')
  const [noteTaggedId,       setNoteTaggedId]      = useState('')
  const [noteFilter,         setNoteFilter]        = useState('all')

  const { data: client,     isLoading: clientLoading, error } = useClient(id ?? '')
  const { data: placements, isLoading: placementsLoading }    = usePlacements()
  const { data: employees = [] }                              = useEmployees()
  const { data: notes = [],  isLoading: notesLoading }        = useNotes('CLIENT', id ?? '')
  const createAssignment = useCreateAssignment()
  const createNote       = useCreateNote('CLIENT', id ?? '')

  const clientGroup = placements?.clientGroups.find(g => g.clientId === id)

  const activeConsultants = clientGroup?.assignments
    .filter(a => a.status === 'ACTIVE' || a.status === 'ENDING_SOON') ?? []

  const pastConsultants = clientGroup?.assignments
    .filter(a => a.status === 'ENDED')
    .sort((a, b) => {
      if (!a.endDate || !b.endDate) return 0
      return new Date(b.endDate).getTime() - new Date(a.endDate).getTime()
    }) ?? []

  const totalMonthlyRate = activeConsultants
    .reduce((sum, a) => sum + (a.hourlyRate ?? 0) * 8 * 21, 0)

  // Unique tagged consultants in notes (for filter pills)
  const taggedInNotes = Array.from(
    new Map(
      notes
        .filter(n => n.taggedEmployeeId && n.taggedEmployeeName)
        .map(n => [n.taggedEmployeeId!, n.taggedEmployeeName!])
    ).entries()
  )

  const filteredNotes = notes.filter(n => {
    if (noteFilter === 'all')     return true
    if (noteFilter === 'general') return !n.taggedEmployeeId
    return n.taggedEmployeeId === noteFilter
  })

  function openAdd() {
    setEmpId(''); setProjectName(''); setStartDate(''); setHourlyRate(''); setFormError(null)
    setAddingConsultant(true)
  }

  function submitAdd() {
    const rate = Number(hourlyRate)
    if (!empId || !projectName.trim() || !startDate || !hourlyRate || rate <= 0) {
      setFormError('Fyll i alla fält. Timpris måste vara större än 0.')
      return
    }
    setFormError(null)
    createAssignment.mutate(
      { employeeId: empId, clientId: id, projectName: projectName.trim(), startDate, hourlyRate: rate },
      {
        onSuccess: () => { showToast('Konsult tillagd', 'success'); setAddingConsultant(false) },
        onError:   () => setFormError('Det gick inte att lägga till konsulten. Försök igen.'),
      }
    )
  }

  function submitNote() {
    if (!noteContent.trim() || !id) return
    createNote.mutate(
      {
        entityType:       'CLIENT',
        entityId:         id,
        content:          noteContent.trim(),
        taggedEmployeeId: noteTaggedId || null,
      },
      {
        onSuccess: () => {
          setNoteContent('')
          setNoteTaggedId('')
          showToast('Anteckning sparad', 'success')
        },
        onError: () => showToast('Kunde inte spara anteckning', 'error'),
      }
    )
  }

  if (clientLoading) return <div className="flex items-center justify-center py-24"><Spinner size="lg" /></div>

  if (error || !client) return (
    <div className="text-center py-24">
      <p className="text-sm text-danger mb-4">Det gick inte att läsa in kunden.</p>
      <Button variant="secondary" onClick={() => navigate('/admin/crm')}>Gå tillbaka</Button>
    </div>
  )

  return (
    <>
      <div className="space-y-5 max-w-4xl">

        {/* Back */}
        <button
          onClick={() => navigate('/admin/crm')}
          className="text-xs text-text-3 hover:text-text-1 transition-colors flex items-center gap-1"
        >
          ← CRM
        </button>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-text-1">{client.companyName}</h1>
            <StatusBadge status={client.status} />
          </div>
          <Button variant="secondary" onClick={() => setEditing(true)}>Redigera</Button>
        </div>

        {/* Client info — horizontal grid */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-5 pb-6 border-b border-subtle">
          <InfoRow label="Kontakt"          value={client.contactName} />
          <div className="md:col-span-2 min-w-0"><InfoRow label="E-post" value={client.contactEmail} /></div>
          <InfoRow label="Telefon"          value={client.phone} />
          <InfoRow label="Orgnummer"        value={client.orgNumber} />
          <InfoRow label="Fortnox-kundnr"   value={client.fortnoxCustomerNumber} />
          <InfoRow label="Tillagd"          value={svMonthYear(client.createdAt)} />
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-subtle -mb-2">
          {([
            { id: 'consultants' as Tab,  label: 'Konsulter'    },
            { id: 'interviews'  as Tab,  label: 'Intervjuer'   },
            { id: 'notes'       as Tab,  label: 'Anteckningar' },
          ]).map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={[
                'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors',
                tab === t.id
                  ? 'border-purple text-purple-light'
                  : 'border-transparent text-text-3 hover:text-text-1',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Consultants tab ── */}
        {tab === 'consultants' && (
          <div className="space-y-1 pt-2">

            {/* Active consultants header */}
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="section-label">Aktiva konsulter</p>
                {totalMonthlyRate > 0 && (
                  <p className="text-[11px] text-purple-light mt-0.5">
                    ~{totalMonthlyRate.toLocaleString('sv-SE')} kr/mån estimerat
                  </p>
                )}
              </div>
              {!addingConsultant && (
                <Button variant="secondary" size="sm" onClick={openAdd}>Lägg till</Button>
              )}
            </div>

            {placementsLoading ? (
              <div className="flex justify-center py-8"><Spinner /></div>
            ) : !activeConsultants.length && !addingConsultant ? (
              <EmptyState title="Inga aktiva konsulter" />
            ) : (
              <ul>
                {activeConsultants.map(a => (
                  <ConsultantRow key={a.id} a={a} editable />
                ))}
              </ul>
            )}

            {/* Add consultant form */}
            {addingConsultant && (
              <div className="border-t border-subtle mt-4 pt-4 space-y-3">
                <div ref={empDropRef} className="relative">
                  <label className="field-label">Konsult</label>
                  <button
                    type="button"
                    onClick={() => setEmpDropOpen(o => !o)}
                    onBlur={e => { if (!empDropRef.current?.contains(e.relatedTarget as Node)) setEmpDropOpen(false) }}
                    className="field-input w-full text-left flex items-center justify-between gap-2"
                  >
                    <span className={empId ? 'text-text-1' : 'text-text-3'}>
                      {empId
                        ? (() => { const e = employees.find(e => e.id === empId); return e?.profile ? `${e.profile.firstName} ${e.profile.lastName}` : e?.email })()
                        : 'Välj konsult...'}
                    </span>
                    <svg className="w-4 h-4 text-text-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  {empDropOpen && (
                    <div className="absolute z-30 top-full mt-1 w-full bg-bg-card border border-mild rounded-lg shadow-modal overflow-hidden max-h-48 overflow-y-auto">
                      {employees.filter(e => e.isActive).map(e => {
                        const name = e.profile ? `${e.profile.firstName} ${e.profile.lastName}` : e.email
                        return (
                          <button
                            key={e.id}
                            type="button"
                            onMouseDown={() => { setEmpId(e.id); setEmpDropOpen(false) }}
                            className={`w-full text-left px-3 py-2 text-sm transition-colors hover:bg-bg-hover ${empId === e.id ? 'text-purple-light font-medium' : 'text-text-1'}`}
                          >
                            {name}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
                <div>
                  <label className="field-label">Projektnamn</label>
                  <input
                    value={projectName}
                    onChange={e => setProjectName(e.target.value)}
                    placeholder="t.ex. Backend-utveckling"
                    className="field-input"
                  />
                </div>
                <div>
                  <label className="field-label">Startdatum</label>
                  <DatePicker value={startDate} onChange={v => setStartDate(v)} />
                </div>
                <div>
                  <label className="field-label">Timpris (kr/h)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={hourlyRate}
                    onChange={e => setHourlyRate(e.target.value)}
                    placeholder="t.ex. 1200"
                    className="field-input"
                  />
                </div>
                {formError && <p className="text-xs text-danger">{formError}</p>}
                <div className="flex gap-2">
                  <Button size="sm" onClick={submitAdd} loading={createAssignment.isPending}>Spara</Button>
                  <Button size="sm" variant="secondary" onClick={() => setAddingConsultant(false)}>Avbryt</Button>
                </div>
              </div>
            )}

            {/* Previous consultants */}
            {!placementsLoading && pastConsultants.length > 0 && (
              <>
                <div className="pt-6 pb-1">
                  <p className="section-label">Tidigare konsulter</p>
                </div>
                <ul>
                  {pastConsultants.map(a => (
                    <ConsultantRow key={a.id} a={a} dimmed showRate={false} />
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {/* ── Notes tab ── */}
        {tab === 'notes' && (
          <div className="space-y-5 pt-2">

            {/* Compose */}
            <div className="space-y-3">
              <textarea
                value={noteContent}
                onChange={e => setNoteContent(e.target.value)}
                placeholder="Skriv en anteckning..."
                rows={3}
                className="field-input resize-none w-full"
              />
              <div className="flex items-center gap-3">
                <select
                  value={noteTaggedId}
                  onChange={e => setNoteTaggedId(e.target.value)}
                  className="field-select flex-1 max-w-[220px]"
                >
                  <option value="">Tagga konsult (valfritt)</option>
                  {activeConsultants.map(a => (
                    <option key={a.id} value={a.employeeId}>{a.fullName}</option>
                  ))}
                </select>
                <Button
                  size="sm"
                  onClick={submitNote}
                  loading={createNote.isPending}
                  disabled={!noteContent.trim()}
                >
                  Spara
                </Button>
              </div>
            </div>

            {/* Filter pills */}
            {notes.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                {([['all', 'Alla'], ['general', 'Generella']] as const).map(([val, label]) => (
                  <button
                    key={val}
                    onClick={() => setNoteFilter(val)}
                    className={['pill transition-colors', noteFilter === val ? 'pill-active' : ''].join(' ')}
                  >
                    {label}
                  </button>
                ))}
                {taggedInNotes.map(([empId, empName]) => (
                  <button
                    key={empId}
                    onClick={() => setNoteFilter(empId)}
                    className={['pill transition-colors', noteFilter === empId ? 'pill-active' : ''].join(' ')}
                  >
                    {empName}
                  </button>
                ))}
              </div>
            )}

            {/* Timeline */}
            {notesLoading ? (
              <div className="flex justify-center py-8"><Spinner /></div>
            ) : !filteredNotes.length ? (
              <EmptyState
                title="Inga anteckningar"
                description={noteFilter === 'all' ? 'Skriv den första anteckningen ovan.' : undefined}
              />
            ) : (
              <div>
                {filteredNotes.map(note => (
                  <NoteItem key={note.id} note={note} />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Interviews tab ── */}
        {tab === 'interviews' && id && (
          <InterviewTab clientId={id} clientName={client.companyName} />
        )}

      </div>

      {editing && <EditClientModal client={client} onClose={() => setEditing(false)} />}
    </>
  )
}
