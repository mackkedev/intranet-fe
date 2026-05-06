import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useClient } from '@/hooks/useClients'
import { usePlacements, useCreateAssignment } from '@/hooks/usePlacements'
import { useEmployees } from '@/hooks/useEmployees'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/ui/Avatar'
import { Card, Spinner, EmptyState, Button } from '@/components/ui'
import { DatePicker } from '@/components/ui/DatePicker'
import { EditClientModal } from '@/components/crm/EditClientModal'
import { SWEDISH_MONTHS } from '@/lib/dateUtils'
import type { ClientDto, AssignmentDto } from '@/types'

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

function statusLabel(status: ClientDto['status']): string {
  if (status === 'ACTIVE')   return 'Aktiv'
  if (status === 'PROSPECT') return 'Prospekt'
  return 'Inaktiv'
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
    <div>
      <p className="field-label">{label}</p>
      <p className="text-sm text-text-1 mt-0.5">{value ?? <span className="text-text-3">—</span>}</p>
    </div>
  )
}

function ConsultantRow({ a, showRate = true }: { a: AssignmentDto; showRate?: boolean }) {
  return (
    <li className="flex items-start justify-between gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
      <div className="flex items-start gap-2.5 min-w-0">
        <Avatar name={a.fullName} avatarUrl={a.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-1">{a.fullName}</p>
          {a.jobTitle && <p className="text-xs text-text-3">{a.jobTitle}</p>}
          <p className="text-xs text-text-2 mt-0.5">{a.projectName}</p>
          <p className="text-xs text-text-3">
            {svDate(a.startDate)}
            {a.endDate ? ` – ${svDate(a.endDate)}` : ' – pågående'}
          </p>
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        {a.status === 'ACTIVE'      && <span className="badge-active">Aktiv</span>}
        {a.status === 'ENDING_SOON' && <EndingBadge endDate={a.endDate} />}
        {a.status === 'ENDED'       && <span className="badge-ended">Avslutad</span>}
        {showRate && a.hourlyRate != null && (
          <span className="text-[11px] font-medium text-purple-light tabular-nums">
            {fmtRate(a.hourlyRate)}
          </span>
        )}
      </div>
    </li>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function CrmDetailPage() {
  const { id }    = useParams<{ id: string }>()
  const navigate  = useNavigate()
  const { showToast } = useToast()

  const [editing,          setEditing]          = useState(false)
  const [addingConsultant, setAddingConsultant] = useState(false)
  const [empId,            setEmpId]            = useState('')
  const [projectName,      setProjectName]      = useState('')
  const [startDate,        setStartDate]        = useState('')
  const [hourlyRate,       setHourlyRate]       = useState('')
  const [formError,        setFormError]        = useState<string | null>(null)

  const { data: client,     isLoading: clientLoading, error } = useClient(id ?? '')
  const { data: placements, isLoading: placementsLoading }    = usePlacements()
  const { data: employees = [] } = useEmployees()
  const createAssignment = useCreateAssignment()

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

        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-6">

          {/* Left — client details */}
          <Card>
            <p className="section-label mb-4">Kunduppgifter</p>
            <div className="space-y-4">
              <InfoRow label="Kontaktnamn"    value={client.contactName} />
              <InfoRow label="Kontakt-e-post" value={client.contactEmail} />
              <InfoRow label="Telefon"        value={client.phone} />
              <InfoRow label="Orgnummer"      value={client.orgNumber} />
              <InfoRow label="Status"         value={statusLabel(client.status)} />
              <InfoRow label="Tillagd"        value={svMonthYear(client.createdAt)} />
            </div>
          </Card>

          {/* Right */}
          <div className="space-y-4">

            {/* Active consultants */}
            <Card>
              <div className="flex items-start justify-between mb-4">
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
                    <ConsultantRow key={a.id} a={a} />
                  ))}
                </ul>
              )}

              {/* Add consultant form */}
              {addingConsultant && (
                <div className="border-t border-subtle mt-4 pt-4 space-y-3">
                  <div>
                    <label className="field-label">Konsult</label>
                    <select value={empId} onChange={e => setEmpId(e.target.value)} className="field-input">
                      <option value="">Välj konsult...</option>
                      {employees.filter(e => e.isActive).map(e => (
                        <option key={e.id} value={e.id}>
                          {e.profile ? `${e.profile.firstName} ${e.profile.lastName}` : e.email}
                        </option>
                      ))}
                    </select>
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
                    <DatePicker
                      value={startDate}
                      onChange={v => setStartDate(v)}
                    />
                  </div>
                  <div>
                    <label className="field-label">Timpris (kr/h)</label>
                    <input
                      type="number"
                      min="0"
                      step="50"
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
            </Card>

            {/* Previous consultants */}
            {!placementsLoading && pastConsultants.length > 0 && (
              <Card>
                <p className="section-label mb-4">Tidigare konsulter</p>
                <ul>
                  {pastConsultants.map(a => (
                    <ConsultantRow key={a.id} a={a} showRate={false} />
                  ))}
                </ul>
              </Card>
            )}
          </div>
        </div>
      </div>

      {editing && <EditClientModal client={client} onClose={() => setEditing(false)} />}
    </>
  )
}
