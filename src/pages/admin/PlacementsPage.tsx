import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { usePlacements, useEndAssignment } from '@/hooks/usePlacements'
import { useToast } from '@/components/ui/Toast'
import { Avatar } from '@/components/ui/Avatar'
import { EmptyState } from '@/components/ui'
import { AnimatedList, AnimatedListItem } from '@/components/ui/AnimatedList'
import { AssignConsultantModal } from '@/components/placements/AssignConsultantModal'
import { EndAssignmentConfirmModal } from '@/components/placements/EndAssignmentConfirmModal'
import { PlacementTimeline } from '@/components/placements/PlacementTimeline'
import { SWEDISH_MONTHS } from '@/lib/dateUtils'
import { format } from 'date-fns'
import type { AssignmentDto, UnplacedDto } from '@/types'

// ── Helpers ────────────────────────────────────────────────────

function svDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return `${d.getDate()} ${SWEDISH_MONTHS[d.getMonth()].toLowerCase().slice(0, 3)}`
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  return Math.ceil((new Date(dateStr + 'T00:00:00').getTime() - Date.now()) / 86_400_000)
}

function daysAgo(dateStr: string | null): string {
  if (!dateStr) return '—'
  // Parse as local midnight to avoid UTC-offset issues
  const diff = Math.floor((Date.now() - new Date(dateStr + 'T00:00:00').getTime()) / 86_400_000)
  if (diff <= 0) return 'idag'
  if (diff === 1) return 'igår'
  return `${diff} dagar sedan`
}

function fmtRate(rate: number | null): string {
  if (rate == null) return '—'
  return rate.toLocaleString('sv-SE') + ' kr/h'
}

// ── Row action menu ────────────────────────────────────────────

function RowMenu({ onEnd }: { onEnd: () => void }) {
  const [open, setOpen] = useState(false)
  const [pos,  setPos]  = useState({ top: 0, bottom: 0, right: 0, openUp: false })
  const btnRef    = useRef<HTMLButtonElement>(null)
  const menuRef   = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handle(e: MouseEvent) {
      if (
        btnRef.current  && !btnRef.current.contains(e.target as Node) &&
        menuRef.current && !menuRef.current.contains(e.target as Node)
      ) setOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  function toggle() {
    if (!btnRef.current) return
    const rect   = btnRef.current.getBoundingClientRect()
    const openUp = window.innerHeight - rect.bottom < 80
    setPos({
      top:    rect.bottom + 4,
      bottom: window.innerHeight - rect.top + 4,
      right:  window.innerWidth - rect.right,
      openUp,
    })
    setOpen(o => !o)
  }

  return (
    <>
      <div className="flex justify-end">
        <button
          ref={btnRef}
          onClick={toggle}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-lg leading-none tracking-widest"
        >
          ···
        </button>
      </div>

      {open && createPortal(
        <div
          ref={menuRef}
          className="fixed z-50 bg-bg-card border border-mild rounded-lg shadow-modal overflow-hidden min-w-[120px]"
          style={{
            top:    pos.openUp ? undefined : pos.top,
            bottom: pos.openUp ? pos.bottom : undefined,
            right:  pos.right,
          }}
        >
          <button
            onMouseDown={(e) => { e.stopPropagation(); setOpen(false); onEnd() }}
            className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-danger hover:bg-danger-bg transition-colors text-left"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            Avsluta
          </button>
        </div>,
        document.body
      )}
    </>
  )
}

// ── Sub-components ─────────────────────────────────────────────

type Filter = 'all' | 'active' | 'unplaced' | 'ending'
type View   = 'placements' | 'timeline'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all',      label: 'Alla'            },
  { key: 'active',   label: 'Aktiva'          },
  { key: 'unplaced', label: 'Tillgängliga'    },
  { key: 'ending',   label: 'Avslutas snart'  },
]

function EndingBadge({ endDate }: { endDate: string | null }) {
  const days = daysUntil(endDate)
  if (days == null) return <span className="badge-ending">Avslutas snart</span>
  const urgency = days <= 7 ? 'text-danger' : 'text-warning'
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-medium ${urgency}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      Om {days} dagar
    </span>
  )
}

function StatCard({ label, value, accent = 'text-text-1', sub }: {
  label:   string
  value:   string | number
  accent?: string
  sub?:    string
}) {
  return (
    <div className="card">
      <p className={`text-2xl font-bold leading-none tabular-nums ${accent}`}>{value}</p>
      <p className="text-[11px] text-text-3 mt-1.5">{label}</p>
      {sub && <p className="text-[10px] text-text-3/70 mt-0.5">{sub}</p>}
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function PlacementsPage() {
  const [searchParams]                  = useSearchParams()
  const [view,         setView]         = useState<View>('placements')
  const [filter,       setFilter]       = useState<Filter>(() => {
    const p = searchParams.get('filter')
    return (p === 'active' || p === 'unplaced' || p === 'ending') ? p : 'all'
  })
  const [assignTarget, setAssignTarget] = useState<UnplacedDto | null>(null)
  const [endTarget,    setEndTarget]    = useState<AssignmentDto | null>(null)

  const { data, isLoading } = usePlacements()
  const { showToast }       = useToast()
  const endMutation         = useEndAssignment()

  const handleMoveToUnplaced = (a: AssignmentDto) => {
    endMutation.mutate(
      { id: a.id, endDate: a.endDate ?? format(new Date(), 'yyyy-MM-dd') },
      { onSuccess: () => showToast(`${a.fullName} är nu oplacerad`, 'success') }
    )
  }

  const allAssignments = useMemo(
    () => data?.clientGroups.flatMap(g => g.assignments) ?? [],
    [data],
  )

  // Monthly revenue estimate: hourlyRate × 8h × 21 working days
  const monthlyRevenue = useMemo(() => {
    if (!data) return null
    const total = data.clientGroups
      .flatMap(g => g.assignments)
      .filter(a => a.status === 'ACTIVE' || a.status === 'ENDING_SOON')
      .reduce((sum, a) => sum + (a.hourlyRate ?? 0) * 8 * 21, 0)
    return total > 0 ? total : null
  }, [data])

  const isLoaded = !isLoading && !!data

  const visibleGroups = isLoaded
    ? data.clientGroups
        .map(group => {
          let rows = group.assignments
          if (filter === 'active')  rows = rows.filter(a => a.status === 'ACTIVE')
          if (filter === 'ending')  rows = rows.filter(a => a.status === 'ENDING_SOON')
          return { ...group, assignments: rows }
        })
        .filter(g => filter !== 'unplaced' && g.assignments.length > 0)
    : []

  const showUnplaced = isLoaded && (filter === 'all' || filter === 'unplaced')

  return (
    <>
      <div className="space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-end gap-6">
            {(['placements', 'timeline'] as View[]).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={[
                  'pb-1 text-xl font-semibold transition-colors border-b-2',
                  view === v
                    ? 'text-text-1 border-purple'
                    : 'text-text-3 border-transparent hover:text-text-2',
                ].join(' ')}
              >
                {v === 'placements' ? 'Konsultplaceringar' : 'Tidslinje'}
              </button>
            ))}
          </div>
          {view === 'placements' && (
            <div className="flex gap-1">
              {FILTERS.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={[
                    'px-3 py-1.5 rounded-full text-xs font-medium transition-colors',
                    filter === key
                      ? 'bg-purple-bg text-purple-light'
                      : 'bg-bg-hover text-text-2 hover:text-text-1',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Stats */}
        {view === 'placements' && <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="card animate-pulse space-y-2">
                <div className="h-6 w-8 bg-bg-hover rounded" />
                <div className="h-3 w-24 bg-bg-hover rounded" />
              </div>
            ))
          ) : data ? (
            <>
              <StatCard label="På uppdrag"      value={data.totalPlaced}        accent="text-success" />
              <StatCard label="Tillgängliga"     value={data.totalUnplaced}      accent={data.totalUnplaced > 0 ? 'text-warning' : 'text-text-1'} />
              <StatCard label="Avslutas snart"  value={data.endingSoon}         accent={data.endingSoon > 0 ? 'text-warning' : 'text-text-1'} />
              <StatCard label="Aktiva kunder"   value={data.totalActiveClients} accent="text-text-1" />
              {monthlyRevenue != null && (
                <StatCard
                  label="Uppskattad månadsintäkt"
                  value={monthlyRevenue.toLocaleString('sv-SE') + ' kr'}
                  accent="text-purple-light"
                  sub="baserat på timpris × 8h × 21 dgr"
                />
              )}
            </>
          ) : null}
        </div>}

        {/* Timeline view */}
        {view === 'timeline' && (
          <PlacementTimeline placements={allAssignments} />
        )}

        {/* Loading skeleton */}
        {view === 'placements' && isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="rounded-lg border border-subtle overflow-hidden animate-pulse">
                <div className="bg-bg-hover px-4 py-2.5 h-10" />
                {[1,2].map(j => (
                  <div key={j} className="px-4 py-3 border-t border-subtle flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-bg-hover shrink-0" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-32 bg-bg-hover rounded" />
                      <div className="h-2.5 w-20 bg-bg-hover rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Client groups */}
        {view === 'placements' && visibleGroups.length > 0 && (
          <AnimatedList className="space-y-4">
            {visibleGroups.map(group => {
              const groupRevenue = group.assignments
                .filter(a => a.status !== 'ENDED')
                .reduce((s, a) => s + (a.hourlyRate ?? 0), 0)

              return (
                <AnimatedListItem key={group.clientId}>
                  <div className="overflow-hidden rounded-lg border border-subtle">
                    {/* Group header */}
                    <div className="bg-bg-hover px-4 py-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-text-1">{group.companyName}</span>
                        <span className="text-xs text-text-3">
                          {group.assignments.length} konsult{group.assignments.length !== 1 ? 'er' : ''}
                        </span>
                        {groupRevenue > 0 && (
                          <span className="text-xs text-purple-light/80">
                            {groupRevenue.toLocaleString('sv-SE')} kr/h totalt
                          </span>
                        )}
                      </div>
                      <span className={
                        group.clientStatus === 'ACTIVE'   ? 'badge-active'   :
                        group.clientStatus === 'PROSPECT' ? 'badge-prospect' :
                                                             'badge-ended'
                      }>
                        {group.clientStatus === 'ACTIVE' ? 'Aktiv' : group.clientStatus === 'PROSPECT' ? 'Prospekt' : 'Inaktiv'}
                      </span>
                    </div>

                    <table className="w-full table-fixed">
                      <colgroup>
                        <col className="w-[24%]" />
                        <col className="w-[17%]" />
                        <col className="w-[20%]" />
                        <col className="w-[13%]" />
                        <col className="w-[12%]" />
                        <col className="w-[14%]" />
                      </colgroup>
                      <thead className="border-b border-subtle">
                        <tr>
                          <th className="section-label px-4 py-2 text-left">Konsult</th>
                          <th className="section-label px-4 py-2 text-left">Period</th>
                          <th className="section-label px-4 py-2 text-left">Projekt</th>
                          <th className="section-label px-4 py-2 text-left">Timpris</th>
                          <th className="section-label px-4 py-2 text-left">Status</th>
                          <th className="px-4 py-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {group.assignments.map(a => (
                          <tr key={a.id} className="table-row">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={a.fullName} avatarUrl={a.avatarUrl} size="sm" />
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-text-1 truncate">{a.fullName}</p>
                                  {a.jobTitle && <p className="text-xs text-text-3 truncate">{a.jobTitle}</p>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs text-text-2 whitespace-nowrap">
                              {svDate(a.startDate)}
                              {' – '}
                              {a.endDate ? svDate(a.endDate) : 'pågående'}
                            </td>
                            <td className="px-4 py-3 text-sm text-text-2 truncate">
                              {a.projectName}
                            </td>
                            <td className="px-4 py-3">
                              <span className={a.hourlyRate ? 'text-sm font-medium text-text-1 tabular-nums' : 'text-sm text-text-3'}>
                                {fmtRate(a.hourlyRate)}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {a.status === 'ACTIVE'      && <span className="badge-active">Aktiv</span>}
                              {a.status === 'ENDING_SOON' && <EndingBadge endDate={a.endDate} />}
                              {a.status === 'ENDED'       && <span className="badge-ended">Avslutad</span>}
                            </td>
                            <td className="px-4 py-3">
                              {a.status === 'ACTIVE' && (
                                <RowMenu onEnd={() => setEndTarget(a)} />
                              )}
                              {a.status === 'ENDED' && (
                                <div className="flex justify-end">
                                  <button
                                    onClick={() => handleMoveToUnplaced(a)}
                                    disabled={endMutation.isPending}
                                    className="px-2.5 py-1 text-xs rounded border border-subtle text-text-2 hover:text-text-1 hover:border-mild bg-transparent transition-colors disabled:opacity-50"
                                  >
                                    Frigör
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AnimatedListItem>
              )
            })}
          </AnimatedList>
        )}

        {/* Unplaced */}
        {view === 'placements' && showUnplaced && data && data.unplaced.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-warning">Tillgängliga konsulter</h2>
              <span className="badge-unplaced">{data.unplaced.length}</span>
            </div>
            <div className="overflow-hidden rounded-lg border border-subtle">
              <table className="w-full">
                <thead className="border-b border-subtle">
                  <tr>
                    <th className="section-label px-4 py-2 text-left">Konsult</th>
                    <th className="section-label px-4 py-2 text-left">Senaste uppdrag</th>
                    <th className="section-label px-4 py-2 text-left">Ledig sedan</th>
                    <th className="px-4 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {data.unplaced.map(u => (
                    <tr key={u.employeeId} className="table-row">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                          <div>
                            <p className="text-sm font-medium text-text-1">{u.fullName}</p>
                            {u.jobTitle && <p className="text-xs text-text-3">{u.jobTitle}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-text-3">
                        {u.lastPlacedClient ?? 'Aldrig placerad'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`text-xs ${u.lastPlacedDate ? 'text-text-3' : 'text-text-3'}`}>
                          {daysAgo(u.lastPlacedDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setAssignTarget(u)}
                          className="btn-primary px-2.5 py-1 text-xs"
                        >
                          Tilldela
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Empty states */}
        {view === 'placements' && isLoaded && visibleGroups.length === 0 && filter === 'active' && (
          <EmptyState title="Inga aktiva uppdrag" description="Alla konsulter är för närvarande oplacerade." />
        )}
        {view === 'placements' && isLoaded && visibleGroups.length === 0 && filter === 'ending' && (
          <EmptyState title="Inga uppdrag avslutas snart" description="Inga aktiva uppdrag avslutas inom 30 dagar." />
        )}
        {view === 'placements' && isLoaded && visibleGroups.length === 0 && (filter === 'all' || filter === 'unplaced') && !data?.clientGroups?.length && !data?.unplaced?.length && (
          <EmptyState title="Inga aktiva placeringar" description="Tilldela konsulter till kunder för att se dem här." />
        )}
      </div>

      {assignTarget && (
        <AssignConsultantModal employee={assignTarget} onClose={() => setAssignTarget(null)} />
      )}
      {endTarget && (
        <EndAssignmentConfirmModal assignment={endTarget} onClose={() => setEndTarget(null)} />
      )}
    </>
  )
}
