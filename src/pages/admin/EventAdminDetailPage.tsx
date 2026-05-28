import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { sv } from 'date-fns/locale'
import { Spinner } from '@/components/ui'
import { Avatar } from '@/components/ui/Avatar'
import { useEvent } from '@/hooks/useEvents'
import { useEventAttendees } from '@/hooks/useRsvp'
import type { EventAttendeeDto } from '@/types'

type Tab = 'going' | 'maybe' | 'notGoing' | 'notResponded'

const TABS: { id: Tab; label: string }[] = [
  { id: 'going',        label: 'Kommer'      },
  { id: 'maybe',        label: 'Kanske'      },
  { id: 'notGoing',     label: 'Kommer inte' },
  { id: 'notResponded', label: 'Ej svarat'   },
]

function formatEventDate(eventDate: string, endDate: string | null): string {
  const start = eventDate.slice(0, 10)
  const opts  = { locale: sv }
  if (!endDate) return format(new Date(start + 'T00:00:00'), 'd MMMM yyyy', opts)
  const end = endDate.slice(0, 10)
  if (start === end) return format(new Date(start + 'T00:00:00'), 'd MMMM yyyy', opts)
  return `${format(new Date(start + 'T00:00:00'), 'd MMM', opts)} – ${format(new Date(end + 'T00:00:00'), 'd MMM yyyy', opts)}`
}

export function EventAdminDetailPage() {
  const { id }    = useParams<{ id: string }>()
  const navigate  = useNavigate()
  const [activeTab, setActiveTab] = useState<Tab>('going')

  const { data: event,     isLoading: eventLoading }     = useEvent(id ?? '')
  const { data: attendees, isLoading: attendeesLoading } = useEventAttendees(id ?? null)

  const lists: Record<Tab, EventAttendeeDto[]> = {
    going:        attendees?.going        ?? [],
    maybe:        attendees?.maybe        ?? [],
    notGoing:     attendees?.notGoing     ?? [],
    notResponded: attendees?.notResponded ?? [],
  }

  if (eventLoading) {
    return (
      <div className="flex justify-center py-24"><Spinner /></div>
    )
  }

  if (!event) return null

  const timeLabel = event.allDay
    ? 'Heldag'
    : [event.startTime, event.endTime].filter(Boolean).join(' – ')

  return (
    <div className="max-w-3xl space-y-6">

      {/* Back */}
      <button
        onClick={() => navigate('/events')}
        className="flex items-center gap-1.5 text-sm text-text-3 hover:text-text-1 transition-colors"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        Tillbaka till kalender
      </button>

      {/* Event info card */}
      <div className="bg-bg-card border border-subtle rounded-xl p-6 space-y-4">
        <h1 className="text-xl font-semibold text-text-1">{event.title}</h1>

        <div className="grid grid-cols-2 gap-x-6 gap-y-3">
          <InfoRow icon={<IconCalendar />} label="Datum" value={formatEventDate(event.eventDate, event.endDate)} />
          {timeLabel && <InfoRow icon={<IconClock />} label="Tid" value={timeLabel} />}
          {event.location && <InfoRow icon={<IconPin />} label="Plats" value={event.location} />}
          <InfoRow icon={<IconUser />} label="Skapad av" value={event.authorName ?? '—'} />
        </div>

        {event.description && (
          <p className="text-sm text-text-2 leading-relaxed border-t border-subtle pt-4">
            {event.description}
          </p>
        )}

        {/* RSVP summary */}
        {!attendeesLoading && attendees && (
          <div className="flex gap-4 border-t border-subtle pt-4">
            <RsvpCount label="Kommer"      count={lists.going.length}        color="text-success" />
            <RsvpCount label="Kanske"      count={lists.maybe.length}        color="text-warning" />
            <RsvpCount label="Kommer inte" count={lists.notGoing.length}     color="text-danger"  />
            <RsvpCount label="Ej svarat"   count={lists.notResponded.length} color="text-text-3"  />
          </div>
        )}
      </div>

      {/* Attendee tabs */}
      <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
        {/* Tab bar */}
        <div className="flex gap-1 border-b border-subtle px-5">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={[
                'flex items-center gap-1.5 px-3 py-3 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
                activeTab === tab.id
                  ? 'border-purple text-purple-light'
                  : 'border-transparent text-text-3 hover:text-text-1',
              ].join(' ')}
            >
              {tab.label}
              {!attendeesLoading && (
                <span className={[
                  'text-[11px] font-semibold px-1.5 py-0.5 rounded-full min-w-[20px] text-center',
                  activeTab === tab.id
                    ? 'bg-purple/20 text-purple-light'
                    : 'bg-bg-hover text-text-3',
                ].join(' ')}>
                  {lists[tab.id].length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Attendee list */}
        {attendeesLoading ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : lists[activeTab].length === 0 ? (
          <p className="text-sm text-text-3 text-center py-10">
            Inga deltagare i denna kategori
          </p>
        ) : (
          <div className="divide-y divide-subtle">
            {activeTab === 'going' && (
              <GoingSummary attendees={lists.going} />
            )}
            {lists[activeTab].map(att => (
              <AttendeeRow key={att.id} attendee={att} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function parseAndCount(attendees: EventAttendeeDto[], field: 'allergies' | 'dietaryPrefs'): Map<string, number> {
  const counts = new Map<string, number>()
  for (const a of attendees) {
    const val = a[field]
    if (!val) continue
    for (const item of val.split(',').map(s => s.trim()).filter(Boolean)) {
      counts.set(item, (counts.get(item) ?? 0) + 1)
    }
  }
  return counts
}

function GoingSummary({ attendees }: { attendees: EventAttendeeDto[] }) {
  const allergyCounts = parseAndCount(attendees, 'allergies')
  const dietaryCounts = parseAndCount(attendees, 'dietaryPrefs')
  const noAlcohol     = attendees.filter(a => a.drinksAlcohol === false).length

  if (!allergyCounts.size && !dietaryCounts.size && !noAlcohol) return null

  return (
    <div className="border-b border-subtle">
      {/* Header */}
      <div className="flex items-center gap-2 px-5 py-2.5 border-b border-subtle bg-bg-card/50">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-text-3">
          <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
          <rect x="9" y="3" width="6" height="4" rx="1"/>
          <line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="12" y2="16"/>
        </svg>
        <span className="text-[11px] font-semibold text-text-3 uppercase tracking-wider">Kostöversikt</span>
      </div>

      <div className="px-5 py-3 space-y-2.5">
        {allergyCounts.size > 0 && (
          <div className="flex items-start gap-4">
            <div className="flex items-center gap-1.5 w-36 shrink-0 pt-0.5">
              <span className="text-warning"><IconAllergy /></span>
              <span className="text-xs font-medium text-text-2">Allergier</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[...allergyCounts.entries()].map(([name, count]) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded-md bg-bg-card border border-subtle border-l-2 border-l-warning/60 text-xs font-medium text-text-1"
                >
                  {name}
                  {count > 1 && (
                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-bg-hover text-[10px] font-bold text-text-3">
                      {count}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {dietaryCounts.size > 0 && (
          <div className="flex items-start gap-4">
            <div className="flex items-center gap-1.5 w-36 shrink-0 pt-0.5">
              <span className="text-text-3"><IconFork /></span>
              <span className="text-xs font-medium text-text-2">Kostpreferenser</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[...dietaryCounts.entries()].map(([name, count]) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-bg-card border border-subtle text-xs font-medium text-text-2"
                >
                  {name}
                  {count > 1 && (
                    <span className="flex items-center justify-center w-4 h-4 rounded-full bg-bg-hover text-[10px] font-bold text-text-3">
                      {count}
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {noAlcohol > 0 && (
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 w-36 shrink-0">
              <span className="text-text-3"><IconGlass /></span>
              <span className="text-xs font-medium text-text-2">Dricker ej alkohol</span>
            </div>
            <span className="text-xs font-medium text-text-2">
              {noAlcohol} person{noAlcohol > 1 ? 'er' : ''}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function AttendeeRow({ attendee }: { attendee: EventAttendeeDto }) {
  const [expanded, setExpanded] = useState(false)
  const hasInfo = !!(attendee.dietaryPrefs || attendee.allergies || attendee.drinksAlcohol != null)
  const hasAllergy = !!attendee.allergies

  return (
    <div className="last:border-b-0">
      <button
        onClick={() => hasInfo && setExpanded(v => !v)}
        className={[
          'w-full flex items-center gap-3 px-5 py-3 text-left transition-colors',
          hasInfo ? 'hover:bg-bg-hover cursor-pointer' : 'cursor-default',
        ].join(' ')}
      >
        <Avatar name={attendee.name} avatarUrl={attendee.avatarUrl} size="sm" />
        <span className="flex-1 min-w-0 text-sm font-medium text-text-1 truncate">
          {attendee.name}
        </span>

        {/* Compact indicators */}
        {!expanded && hasInfo && (
          <div className="flex items-center gap-1.5 mr-2">
            {hasAllergy && (
              <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-warning-bg border border-warning/25 text-[10px] font-semibold text-warning">
                <IconAllergy /> Allergi
              </span>
            )}
            {attendee.dietaryPrefs && (
              <span className="w-1.5 h-1.5 rounded-full bg-purple-light/60" title="Kostpreferens" />
            )}
          </div>
        )}

        {hasInfo && (
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={[
              'text-text-3 shrink-0 transition-transform duration-200',
              expanded ? 'rotate-90' : '',
            ].join(' ')}
          >
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        )}
      </button>

      {expanded && hasInfo && (
        <div className="border-t border-subtle">
          <div className="mx-5 my-3 rounded-lg border border-subtle overflow-hidden bg-bg-card divide-y divide-subtle">
            {attendee.allergies && (
              <div className="flex items-center gap-4 px-4 py-2.5">
                <div className="flex items-center gap-1.5 w-32 shrink-0">
                  <span className="text-warning"><IconAllergy /></span>
                  <span className="text-xs font-medium text-text-2">Allergier</span>
                </div>
                <span className="text-xs font-medium text-text-1">{attendee.allergies}</span>
              </div>
            )}
            {attendee.dietaryPrefs && (
              <div className="flex items-center gap-4 px-4 py-2.5">
                <div className="flex items-center gap-1.5 w-32 shrink-0">
                  <span className="text-text-3"><IconFork /></span>
                  <span className="text-xs font-medium text-text-2">Kostpreferens</span>
                </div>
                <span className="text-xs font-medium text-text-1">{attendee.dietaryPrefs}</span>
              </div>
            )}
            {attendee.drinksAlcohol != null && (
              <div className="flex items-center gap-4 px-4 py-2.5">
                <div className="flex items-center gap-1.5 w-32 shrink-0">
                  <span className="text-text-3"><IconGlass /></span>
                  <span className="text-xs font-medium text-text-2">Alkohol</span>
                </div>
                <span className={`text-xs font-medium ${attendee.drinksAlcohol ? 'text-text-2' : 'text-text-3'}`}>
                  {attendee.drinksAlcohol ? 'Dricker' : 'Dricker ej'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-text-3 mt-0.5 shrink-0">{icon}</span>
      <div>
        <p className="text-[11px] text-text-3 uppercase tracking-wide font-medium">{label}</p>
        <p className="text-sm text-text-1">{value}</p>
      </div>
    </div>
  )
}

function RsvpCount({ label, count, color }: { label: string; count: number; color: string }) {
  return (
    <div className="text-center">
      <p className={`text-lg font-bold ${color}`}>{count}</p>
      <p className="text-[11px] text-text-3">{label}</p>
    </div>
  )
}


function IconCalendar() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  )
}
function IconClock() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  )
}
function IconPin() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
    </svg>
  )
}
function IconUser() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    </svg>
  )
}
function IconFork() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><line x1="7" y1="11" x2="7" y2="22"/><path d="M21 15V2a5 5 0 0 0-5 5v6h3.5c.8 0 1.5.7 1.5 1.5v.5"/>
      <line x1="21" y1="15" x2="21" y2="22"/>
    </svg>
  )
}
function IconAllergy() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  )
}
function IconGlass() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 22h8"/><path d="M12 11v11"/><path d="M20 2H4l2 7.5C6.6 11.4 9.1 13 12 13s5.4-1.6 6-3.5L20 2z"/>
    </svg>
  )
}
