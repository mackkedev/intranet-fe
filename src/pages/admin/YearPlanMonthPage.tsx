import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'
import {
  useYearPlan,
  useCreateYearPlanActivity,
  useUpdateYearPlanActivity,
  useDeleteYearPlanActivity,
} from '@/hooks/useYearPlan'
import { useEmployees } from '@/hooks/useEmployees'
import { useCreateEvent } from '@/hooks/useEvents'
import { Button, Modal } from '@/components/ui'
import { DatePicker } from '@/components/ui/DatePicker'
import { TimePicker } from '@/components/ui/TimePicker'
import { useToast } from '@/components/ui/Toast'
import { useTheme } from '@/context/ThemeContext'
import type { YearPlanActivityDto, YearPlanCategory } from '@/types'

// ── Constants ─────────────────────────────────────────────────────────────────

const MONTHS = [
  'Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni',
  'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December',
]

type CategoryStyle = Record<string, { dot: string; bg: string; bgActive: string; text: string }>

const CATEGORY_STYLE_LIGHT: CategoryStyle = {
  EVENT:        { dot: '#534AB7', bg: 'rgba(83,74,183,0.12)',    bgActive: 'rgba(83,74,183,0.18)',    text: '#534AB7' },
  MEETUP:       { dot: '#1D9E75', bg: 'rgba(29,158,117,0.12)',   bgActive: 'rgba(29,158,117,0.18)',   text: '#1D9E75' },
  LUNCH:        { dot: '#C2410C', bg: 'rgba(194,65,12,0.12)',    bgActive: 'rgba(194,65,12,0.18)',    text: '#C2410C' },
  SOCIAL_MEDIA: { dot: '#B45309', bg: 'rgba(180,83,9,0.12)',     bgActive: 'rgba(180,83,9,0.18)',     text: '#B45309' },
  GENERAL:      { dot: '#6B7280', bg: 'rgba(107,114,128,0.12)',  bgActive: 'rgba(107,114,128,0.18)',  text: '#6B7280' },
}

const CATEGORY_STYLE_DARK: CategoryStyle = {
  EVENT:        { dot: '#818CF8', bg: 'rgba(129,140,248,0.14)', bgActive: 'rgba(129,140,248,0.35)', text: '#818CF8' },
  MEETUP:       { dot: '#6EE7B7', bg: 'rgba(110,231,183,0.13)', bgActive: 'rgba(110,231,183,0.35)', text: '#6EE7B7' },
  LUNCH:        { dot: '#FDBA74', bg: 'rgba(253,186,116,0.13)', bgActive: 'rgba(253,186,116,0.35)', text: '#FDBA74' },
  SOCIAL_MEDIA: { dot: '#FCD34D', bg: 'rgba(252,211,77,0.12)',  bgActive: 'rgba(252,211,77,0.35)',  text: '#FCD34D' },
  GENERAL:      { dot: '#94A3B8', bg: 'rgba(148,163,184,0.12)', bgActive: 'rgba(148,163,184,0.35)', text: '#94A3B8' },
}

const CATEGORY_LABELS: Record<string, string> = {
  EVENT: 'Event', MEETUP: 'Meetup', LUNCH: 'Lunch', SOCIAL_MEDIA: 'Sociala medier', GENERAL: 'Generellt',
}

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }
const fadeUp  = { hidden: { opacity: 0, y: 6 }, show: { opacity: 1, y: 0, transition: { duration: 0.2 } } }

// ── Calendar helpers (mirrored from VacationReviewPage) ───────────────────────

const DOW_LABELS = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön']

function toDateStr(d: Date): string {
  const y  = d.getFullYear()
  const m  = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

function buildCalendarCells(month: Date): Date[] {
  const year  = month.getFullYear()
  const m     = month.getMonth()
  const first = new Date(year, m, 1)
  const last  = new Date(year, m + 1, 0)
  const startOffset = (first.getDay() + 6) % 7
  const totalCells  = Math.ceil((startOffset + last.getDate()) / 7) * 7
  return Array.from({ length: totalCells }, (_, i) =>
    new Date(year, m, 1 - startOffset + i)
  )
}

const todayRef = new Date()
function isToday(d: Date): boolean {
  return d.getFullYear() === todayRef.getFullYear() &&
         d.getMonth()    === todayRef.getMonth()    &&
         d.getDate()     === todayRef.getDate()
}

function activitiesOnDay(
  activities:  YearPlanActivityDto[],
  date:        Date,
  showUndated: boolean,
): YearPlanActivityDto[] {
  const dayStr = toDateStr(date)
  return activities.filter(a => {
    if (!a.startDate) return showUndated
    const end = a.endDate ?? a.startDate
    return dayStr >= a.startDate && dayStr <= end
  })
}

// ── Date display ──────────────────────────────────────────────────────────────

function displayDate(a: YearPlanActivityDto): string | null {
  if (a.dateLabel) return a.dateLabel
  if (!a.startDate) return null
  try {
    const start = format(parseISO(a.startDate), 'd MMM', { locale: sv })
    if (!a.endDate || a.endDate === a.startDate) return start
    return `${start} – ${format(parseISO(a.endDate), 'd MMM', { locale: sv })}`
  } catch {
    return null
  }
}

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  title:                string
  category:             YearPlanCategory
  startDate:            string
  endDate:              string
  dateLabel:            string
  description:          string
  responsible:          string
  registrationDeadline: string
}

function baseForm(startDate = ''): FormState {
  return { title: '', category: 'EVENT', startDate, endDate: '', dateLabel: '', description: '', responsible: '', registrationDeadline: '' }
}

const toOpt = (s: string) => s.trim() || null

// ── Calendar component ────────────────────────────────────────────────────────

function YearPlanCalendar({
  activities,
  year,
  month,
  catStyles,
  onChipClick,
  onDayClick,
}: {
  activities:  YearPlanActivityDto[]
  year:        number
  month:       number
  catStyles:   CategoryStyle
  onChipClick: (a: YearPlanActivityDto) => void
  onDayClick?: (date: string) => void
}) {
  const cells    = buildCalendarCells(new Date(year, month - 1, 1))
  const currentM = month - 1
  const numRows  = cells.length / 7

  return (
    <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
      <div className="grid grid-cols-7 border-b border-subtle">
        {DOW_LABELS.map(d => (
          <p key={d} className="section-label text-center py-2.5">{d}</p>
        ))}
      </div>

      {Array.from({ length: numRows }, (_, row) => (
        <div key={row} className="grid grid-cols-7">
          {cells.slice(row * 7, row * 7 + 7).map((date, col) => {
            const inM        = date.getMonth() === currentM
            const today      = isToday(date)
            const isLastRow  = row === numRows - 1
            const isDay1     = inM && date.getDate() === 1
            const dayActs    = activitiesOnDay(activities, date, isDay1)
            const shown     = dayActs.slice(0, 3)
            const overflow  = dayActs.length - shown.length

            return (
              <div
                key={col}
                onClick={() => inM && onDayClick?.(toDateStr(date))}
                className={[
                  'min-h-[78px] border-b border-r border-subtle last:border-r-0 p-1.5 flex flex-col gap-0.5',
                  isLastRow && 'border-b-0',
                  !inM      && 'opacity-50',
                  inM && onDayClick && 'cursor-pointer group/cell hover:bg-bg-hover/40 transition-colors',
                ].filter(Boolean).join(' ')}
              >
                <div className="mb-0.5 flex items-center justify-between">
                  {today && inM ? (
                    <span className="w-5 h-5 rounded-full bg-purple inline-flex items-center justify-center text-white text-[11px] font-semibold">
                      {date.getDate()}
                    </span>
                  ) : (
                    <span className="text-[11px] text-text-3">{date.getDate()}</span>
                  )}
                  {inM && onDayClick && (
                    <span className="text-[11px] text-text-3 opacity-0 group-hover/cell:opacity-60 transition-opacity leading-none select-none">+</span>
                  )}
                </div>

                {shown.map(a => {
                  const s = catStyles[a.category] ?? catStyles.EVENT
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={e => { e.stopPropagation(); onChipClick(a) }}
                      title={a.title}
                      className="w-full flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] text-left leading-tight hover:opacity-75 transition-opacity"
                      style={{ background: s.bg }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.dot }} />
                      <span className="truncate text-text-1 font-medium">{a.title}</span>
                    </button>
                  )
                })}

                {overflow > 0 && (
                  <span className="text-[10px] text-text-3 pl-0.5">+{overflow} till</span>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function YearPlanMonthPage() {
  const navigate  = useNavigate()
  const { resolvedTheme } = useTheme()
  const catStyles = resolvedTheme === 'dark' ? CATEGORY_STYLE_DARK : CATEGORY_STYLE_LIGHT
  const { year: yearStr, month: monthStr } = useParams<{ year: string; month: string }>()
  const year  = Number(yearStr)
  const month = Number(monthStr)

  // Month bounds for date pickers
  const monthFirst = format(new Date(year, month - 1, 1), 'yyyy-MM-dd')
  const monthLast  = format(new Date(year, month, 0),     'yyyy-MM-dd')

  const prevMonth = month === 1  ? 12 : month - 1
  const prevYear  = month === 1  ? year - 1 : year
  const nextMonth = month === 12 ? 1  : month + 1
  const nextYear  = month === 12 ? year + 1 : year

  const { data: allActivities = [], isLoading } = useYearPlan(year)
  const activities = allActivities.filter(a => a.month === month)

  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  const visibleActivities = activeCategory
    ? activities.filter(a => a.category === activeCategory)
    : activities

  const sortedActivities = [...visibleActivities].sort((a, b) => {
    if (!a.startDate && !b.startDate) return 0
    if (!a.startDate) return 1
    if (!b.startDate) return -1
    return a.startDate.localeCompare(b.startDate)
  })

  const usedCategories = Array.from(new Set(activities.map(a => a.category)))

  const createMutation = useCreateYearPlanActivity(year)
  const updateMutation = useUpdateYearPlanActivity(year)
  const deleteMutation = useDeleteYearPlanActivity(year)

  const [showAddModal,       setShowAddModal]       = useState(false)
  const [addForm,            setAddForm]            = useState<FormState>(() => baseForm(monthFirst))

  const [editId,             setEditId]             = useState<string | null>(null)
  const [editForm,           setEditForm]           = useState<FormState>(baseForm())

  const [publishEventFor,    setPublishEventFor]    = useState<EventPrefill | null>(null)

  const [viewActivity,  setViewActivity]  = useState<YearPlanActivityDto | null>(null)

  const listRef   = useRef<HTMLDivElement>(null)
  const monthName = MONTHS[month - 1] ?? ''

  const openAddModal = () => {
    setAddForm(baseForm(monthFirst))
    setShowAddModal(true)
  }

  const openAddModalForDay = (dateStr: string) => {
    setAddForm(baseForm(dateStr))
    setShowAddModal(true)
  }

  const closeAddModal = () => {
    setShowAddModal(false)
    setAddForm(baseForm(monthFirst))
  }

  const startEdit = (a: YearPlanActivityDto) => {
    setEditId(a.id)
    setEditForm({
      title:                a.title,
      category:             a.category,
      startDate:            a.startDate            ?? '',
      endDate:              a.endDate              ?? '',
      dateLabel:            a.dateLabel            ?? '',
      description:          a.description          ?? '',
      responsible:          a.responsible          ?? '',
      registrationDeadline: a.registrationDeadline ?? '',
    })
  }

  const handleCreate = async () => {
    if (!addForm.title.trim()) return
    await createMutation.mutateAsync({
      year, month,
      title:                addForm.title.trim(),
      category:             addForm.category,
      startDate:            addForm.startDate || null,
      endDate:              addForm.endDate   || null,
      dateLabel:            toOpt(addForm.dateLabel),
      description:          toOpt(addForm.description),
      responsible:          toOpt(addForm.responsible),
      registrationDeadline: addForm.registrationDeadline || null,
    })
    closeAddModal()
  }

  const handleUpdate = async () => {
    if (!editId || !editForm.title.trim()) return
    await updateMutation.mutateAsync({
      id:                   editId,
      title:                editForm.title.trim(),
      category:             editForm.category,
      startDate:            editForm.startDate || '',
      endDate:              editForm.endDate   || '',
      dateLabel:            toOpt(editForm.dateLabel),
      description:          toOpt(editForm.description),
      responsible:          toOpt(editForm.responsible),
      registrationDeadline: editForm.registrationDeadline || '',
    })
    setEditId(null)
  }

  return (
    <>
      <motion.div className="space-y-6" variants={stagger} initial="hidden" animate="show">

        {/* Header */}
        <motion.div variants={fadeUp} className="max-w-4xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm" onClick={() => navigate('/admin/year-plan')}>
              ← Tillbaka till Roadmap
            </Button>
            <div className="flex items-center gap-1">
              <button
                onClick={() => navigate(`/admin/year-plan/${prevYear}/${prevMonth}`)}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-bg-hover text-text-3 hover:text-text-1 transition-colors"
              >
                ‹
              </button>
              <h1 className="text-xl font-semibold text-text-1 min-w-[160px] text-center">{monthName} {year}</h1>
              <button
                onClick={() => navigate(`/admin/year-plan/${nextYear}/${nextMonth}`)}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-bg-hover text-text-3 hover:text-text-1 transition-colors"
              >
                ›
              </button>
            </div>
          </div>
          <Button size="sm" onClick={openAddModal}>+ Ny aktivitet</Button>
        </motion.div>

        {/* Category filter */}
        {!isLoading && usedCategories.length > 1 && (
          <motion.div variants={fadeUp} className="max-w-4xl flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveCategory(null)}
              className="px-3 py-1 rounded-full text-xs transition-colors"
              style={{
                background: activeCategory === null ? 'rgba(83,74,183,0.18)' : 'rgba(83,74,183,0.10)',
                color:      '#534AB7',
                fontWeight: activeCategory === null ? 600 : 400,
                border:     activeCategory === null ? '1px solid #534AB7' : '1px solid rgba(83,74,183,0.30)',
              }}
            >
              Alla
            </button>
            {usedCategories.map(cat => {
              const s       = catStyles[cat] ?? catStyles.EVENT
              const isActive = activeCategory === cat
              return (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(isActive ? null : cat)}
                  className="px-3 py-1 rounded-full text-xs transition-all"
                  style={{
                    background: isActive ? s.bgActive : s.bg,
                    color:      s.text,
                    fontWeight: isActive ? 600 : 400,
                    border:     isActive ? `1px solid ${s.dot}` : `1px solid ${s.dot}40`,
                  }}
                >
                  {CATEGORY_LABELS[cat] ?? cat}
                </button>
              )
            })}
          </motion.div>
        )}

        {/* Calendar */}
        <motion.div variants={fadeUp} className="max-w-4xl">
          <p className="section-label mb-2">Kalendervy</p>
          {isLoading ? (
            <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden animate-pulse">
              <div className="grid grid-cols-7 border-b border-subtle">
                {DOW_LABELS.map(d => <div key={d} className="h-9 bg-bg-hover/20" />)}
              </div>
              {Array.from({ length: 5 }).map((_, r) => (
                <div key={r} className="grid grid-cols-7">
                  {Array.from({ length: 7 }).map((_, c) => (
                    <div key={c} className="min-h-[78px] border-b border-r border-subtle last:border-r-0 p-1.5">
                      <div className="h-3 w-4 bg-bg-hover rounded" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <YearPlanCalendar
              activities={visibleActivities}
              year={year}
              month={month}
              catStyles={catStyles}
              onChipClick={a => setViewActivity(a)}
              onDayClick={openAddModalForDay}
            />
          )}
        </motion.div>

        {/* Activity list */}
        <motion.div ref={listRef} variants={fadeUp} className="max-w-4xl space-y-2">
          <p className="section-label">
            {activeCategory
              ? `${CATEGORY_LABELS[activeCategory] ?? activeCategory} i ${monthName}`
              : `Aktiviteter i ${monthName}`}
          </p>
          <div className="bg-bg-card border border-subtle rounded-xl divide-y divide-subtle">
            {isLoading ? (
              <div className="px-5 py-8 text-center text-sm text-text-3">Laddar…</div>
            ) : sortedActivities.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-text-3">
                Inga aktiviteter planerade för {monthName.toLowerCase()}.{' '}
                <button onClick={openAddModal} className="text-purple-light hover:underline">
                  Lägg till en?
                </button>
              </div>
            ) : (
              sortedActivities.map(a => {
                const s         = catStyles[a.category] ?? catStyles.EVENT
                const isEditing = editId === a.id

                const regDeadline = a.registrationDeadline
                  ? (() => { try { return `Anmälan stänger ${format(parseISO(a.registrationDeadline), 'd MMM', { locale: sv })}` } catch { return null } })()
                  : null

                const metaParts = [
                  displayDate(a),
                  regDeadline,
                  a.responsible ? `Ansvarig: ${a.responsible}` : null,
                ].filter(Boolean)
                const metaLine = metaParts.join(' · ')

                return (
                  <div key={a.id} className="px-5 py-3.5">
                    {isEditing ? (
                      <div className="space-y-3">
                        <ActivityFormFields
                          form={editForm}
                          onChange={setEditForm}
                        />
                        <div className="flex items-center gap-4 pt-1">
                          <Button
                            loading={updateMutation.isPending}
                            onClick={handleUpdate}
                            disabled={!editForm.title.trim()}
                          >
                            Spara
                          </Button>
                          <button
                            onClick={() => deleteMutation.mutate(a.id)}
                            className="text-xs text-danger hover:opacity-75 transition-opacity"
                          >
                            Ta bort
                          </button>
                          <button
                            onClick={() => setEditId(null)}
                            className="text-xs text-text-3 hover:text-text-1 transition-colors ml-auto"
                          >
                            Avbryt
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setViewActivity(a)}
                        onKeyDown={e => e.key === 'Enter' && setViewActivity(a)}
                        className="w-full flex items-center gap-3 text-left group cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: s.dot }}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text-1 group-hover:text-purple-light transition-colors truncate">
                            {a.title}
                          </p>
                          {metaLine && (
                            <p className="text-xs text-text-3 truncate">{metaLine}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); startEdit(a) }}
                          className="shrink-0 p-1 rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors opacity-0 group-hover:opacity-100"
                          title="Redigera"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                          </svg>
                        </button>
                        <span
                          className="text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0"
                          style={{ background: s.bg, color: s.text }}
                        >
                          {CATEGORY_LABELS[a.category] ?? a.category}
                        </span>
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        </motion.div>

      </motion.div>

      {/* Add-activity modal */}
      {showAddModal && (
        <Modal
          title={`Ny aktivitet — ${monthName} ${year}`}
          onClose={closeAddModal}
          footer={
            <>
              <Button variant="secondary" onClick={closeAddModal}>Avbryt</Button>
              <Button
                loading={createMutation.isPending}
                onClick={handleCreate}
                disabled={!addForm.title.trim()}
              >
                Lägg till
              </Button>
            </>
          }
        >
          <ActivityFormFields
            form={addForm}
            onChange={setAddForm}
            dateMin={monthFirst}
            dateMax={monthLast}
          />
        </Modal>
      )}

      {/* Hub publish dialog */}
      {publishEventFor && (
        <PublishEventModal
          prefill={publishEventFor}
          onClose={() => setPublishEventFor(null)}
        />
      )}

      {/* Activity detail modal */}
      {viewActivity && (() => {
        const a = viewActivity
        const s = catStyles[a.category] ?? catStyles.EVENT
        return (
          <Modal
            title={a.title}
            onClose={() => setViewActivity(null)}
            footer={
              <>
                <Button variant="secondary" onClick={() => setViewActivity(null)}>Stäng</Button>
                <Button variant="secondary" onClick={() => {
                  setViewActivity(null)
                  startEdit(a)
                  setTimeout(() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60)
                }}>
                  Redigera
                </Button>
                {a.category === 'EVENT' && (
                  <Button
                    onClick={() => {
                      setViewActivity(null)
                      setPublishEventFor({
                        title:                a.title,
                        startDate:            a.startDate            ?? '',
                        endDate:              a.endDate              ?? '',
                        description:          a.description          ?? '',
                        registrationDeadline: a.registrationDeadline ?? '',
                      })
                    }}
                  >
                    Skapa evenemang
                  </Button>
                )}
              </>
            }
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="inline-block text-xs font-medium px-2 py-0.5 rounded"
                  style={{ background: s.bg, color: s.text }}
                >
                  {CATEGORY_LABELS[a.category] ?? a.category}
                </span>
              </div>

              {a.startDate && (() => {
                try {
                  return (
                    <div>
                      <p className="field-label mb-0.5">Startdatum</p>
                      <p className="text-sm text-text-1">{format(parseISO(a.startDate), 'd MMMM yyyy', { locale: sv })}</p>
                    </div>
                  )
                } catch { return null }
              })()}

              {a.endDate && a.endDate !== a.startDate && (() => {
                try {
                  return (
                    <div>
                      <p className="field-label mb-0.5">Slutdatum</p>
                      <p className="text-sm text-text-1">{format(parseISO(a.endDate), 'd MMMM yyyy', { locale: sv })}</p>
                    </div>
                  )
                } catch { return null }
              })()}

              {a.dateLabel && (
                <div>
                  <p className="field-label mb-0.5">Visningsetikett</p>
                  <p className="text-sm text-text-1">{a.dateLabel}</p>
                </div>
              )}

              {a.registrationDeadline && (() => {
                try {
                  return (
                    <div>
                      <p className="field-label mb-0.5">Sista anmälningsdag</p>
                      <p className="text-sm text-text-1">{format(parseISO(a.registrationDeadline), 'd MMMM yyyy', { locale: sv })}</p>
                    </div>
                  )
                } catch { return null }
              })()}

              {a.responsible && (
                <div>
                  <p className="field-label mb-0.5">Ansvarig</p>
                  <p className="text-sm text-text-1">{a.responsible}</p>
                </div>
              )}

              {a.description ? (
                <div>
                  <p className="field-label mb-0.5">Beskrivning</p>
                  <p className="text-sm text-text-1 whitespace-pre-wrap">{a.description}</p>
                </div>
              ) : (
                <p className="text-sm text-text-3 italic">Ingen beskrivning</p>
              )}
            </div>
          </Modal>
        )
      })()}
    </>
  )
}

// ── Shared form fields ────────────────────────────────────────────────────────

function ActivityFormFields({
  form,
  onChange,
  dateMin,
  dateMax,
}: {
  form:     FormState
  onChange: (f: FormState) => void
  dateMin?: string
  dateMax?: string
}) {
  const { data: employees = [] } = useEmployees()
  const activeEmployees = employees
    .filter(e => e.isActive)
    .sort((a, b) => {
      const na = a.profile ? `${a.profile.firstName} ${a.profile.lastName}` : a.email
      const nb = b.profile ? `${b.profile.firstName} ${b.profile.lastName}` : b.email
      return na.localeCompare(nb, 'sv')
    })

  const endMin = form.startDate || dateMin

  return (
    <div className="grid grid-cols-2 gap-3">
      {/* Title */}
      <div className="col-span-2">
        <label className="field-label">Titel</label>
        <input
          className="field-input"
          placeholder="T.ex. Teamlunch, Kickoff…"
          value={form.title}
          onChange={e => onChange({ ...form, title: e.target.value })}
        />
      </div>

      {/* Category */}
      <div>
        <label className="field-label">Kategori</label>
        <select
          className="field-input"
          value={form.category}
          onChange={e => onChange({ ...form, category: e.target.value as YearPlanCategory })}
        >
          <option value="EVENT">Event</option>
          <option value="MEETUP">Meetup</option>
          <option value="LUNCH">Lunch</option>
          <option value="SOCIAL_MEDIA">Sociala medier</option>
          <option value="GENERAL">Generellt</option>
        </select>
      </div>

      {/* Responsible */}
      <div>
        <label className="field-label">Ansvarig</label>
        <select
          className="field-input"
          value={form.responsible}
          onChange={e => onChange({ ...form, responsible: e.target.value })}
        >
          <option value="">Välj ansvarig</option>
          {activeEmployees.map(e => {
            const name = e.profile
              ? `${e.profile.firstName} ${e.profile.lastName}`.trim()
              : e.email
            return <option key={e.id} value={name}>{name}</option>
          })}
        </select>
      </div>

      {/* Start date */}
      <div>
        <label className="field-label">Startdatum</label>
        <DatePicker
          value={form.startDate}
          onChange={v => onChange({
            ...form,
            startDate: v,
            endDate: form.endDate && form.endDate < v ? '' : form.endDate,
          })}
          min={dateMin}
          max={dateMax}
          placeholder="Välj datum"
        />
      </div>

      {/* End date */}
      <div>
        <label className="field-label">
          Slutdatum{' '}
          <span className="normal-case font-normal text-text-3">(valfritt)</span>
        </label>
        <DatePicker
          value={form.endDate}
          onChange={v => onChange({ ...form, endDate: v })}
          min={endMin}
          max={dateMax}
          placeholder="Samma dag"
        />
      </div>

      {/* Display label override */}
      <div className="col-span-2">
        <label className="field-label">
          Visningsetikett{' '}
          <span className="normal-case font-normal text-text-3">(valfri — visas istf. datum)</span>
        </label>
        <input
          className="field-input"
          placeholder="T.ex. v.14–15, kvartal 2…"
          value={form.dateLabel}
          onChange={e => onChange({ ...form, dateLabel: e.target.value })}
        />
      </div>

      {/* Registration deadline — only for EVENT */}
      {form.category === 'EVENT' && (
        <div className="col-span-2">
          <label className="field-label">
            Sista anmälningsdag{' '}
            <span className="normal-case font-normal text-text-3">(valfritt)</span>
          </label>
          <DatePicker
            value={form.registrationDeadline}
            onChange={v => onChange({ ...form, registrationDeadline: v })}
            max={form.startDate || dateMax}
            placeholder="Välj datum"
          />
        </div>
      )}


      {/* Description */}
      <div className="col-span-2">
        <label className="field-label">Beskrivning</label>
        <textarea
          className="field-input resize-none"
          rows={4}
          placeholder="Valfri beskrivning…"
          value={form.description}
          onChange={e => onChange({ ...form, description: e.target.value })}
        />
      </div>
    </div>
  )
}

// ── Publish-to-Hub modal ──────────────────────────────────────────────────────

interface EventPrefill {
  title:                string
  startDate:            string
  endDate:              string
  description:          string
  registrationDeadline: string
}

interface EventDraft {
  title:                string
  eventDate:            string
  endDate:              string
  registrationDeadline: string
  location:             string
  allDay:               boolean
  startTime:   string
  endTime:     string
  description: string
}

function PublishEventModal({
  prefill,
  onClose,
}: {
  prefill: EventPrefill
  onClose: () => void
}) {
  const createEventMutation = useCreateEvent()
  const { showToast }       = useToast()

  const [form, setForm] = useState<EventDraft>({
    title:                prefill.title,
    eventDate:            prefill.startDate,
    endDate:              prefill.endDate,
    registrationDeadline: prefill.registrationDeadline,
    location:             '',
    allDay:               true,
    startTime:            '',
    endTime:              '',
    description:          prefill.description,
  })

  const set = (patch: Partial<EventDraft>) => setForm(f => ({ ...f, ...patch }))
  const canSubmit = !!form.title.trim() && !!form.eventDate

  const handlePublish = async () => {
    if (!canSubmit) return
    await createEventMutation.mutateAsync({
      title:                form.title.trim(),
      description:          form.description || null,
      location:             form.location    || null,
      eventDate:            form.eventDate,
      endDate:              form.endDate              || null,
      registrationDeadline: form.registrationDeadline || null,
      startTime:            !form.allDay ? (form.startTime || '08:00') : null,
      endTime:              !form.allDay ? (form.endTime   || '17:00') : null,
      allDay:               form.allDay,
    })
    showToast('Evenemang skapat i evenemangskalendern', 'success')
    onClose()
  }

  return (
    <Modal
      title="Publicera till evenemangskalendern"
      onClose={onClose}
      disableBackdropClose={createEventMutation.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button
            loading={createEventMutation.isPending}
            disabled={!canSubmit}
            onClick={handlePublish}
          >
            Skapa event
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-text-3">
          Eventet publiceras i evenemangskalendern och blir synligt för alla medarbetare.
          Justera informationen nedan innan du publicerar.
        </p>

        {/* Title */}
        <div>
          <label className="field-label">Titel *</label>
          <input
            className="field-input"
            value={form.title}
            onChange={e => set({ title: e.target.value })}
          />
        </div>

        {/* Dates */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label">Startdatum *</label>
            <DatePicker
              value={form.eventDate}
              onChange={v => set({ eventDate: v, endDate: form.endDate && form.endDate < v ? '' : form.endDate })}
              placeholder="Välj startdatum"
            />
            {!form.eventDate && (
              <p className="text-xs text-danger mt-1">Startdatum krävs</p>
            )}
          </div>
          <div>
            <label className="field-label">Slutdatum</label>
            <DatePicker
              value={form.endDate}
              onChange={v => set({ endDate: v })}
              min={form.eventDate || undefined}
              placeholder="Välj slutdatum"
            />
          </div>
        </div>

        {/* Registration deadline */}
        <div>
          <label className="field-label">
            Sista anmälningsdag{' '}
            <span className="normal-case font-normal text-text-3">(valfritt)</span>
          </label>
          <DatePicker
            value={form.registrationDeadline}
            onChange={v => set({ registrationDeadline: v })}
            max={form.eventDate || undefined}
            placeholder="Välj datum"
          />
        </div>

        {/* Location */}
        <div>
          <label className="field-label">Plats</label>
          <input
            className="field-input"
            placeholder="t.ex. Kontoret, plan 3"
            value={form.location}
            onChange={e => set({ location: e.target.value })}
          />
        </div>

        {/* All day */}
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.allDay}
            onChange={e => set({ allDay: e.target.checked })}
            className="appearance-none w-4 h-4 rounded border border-mild bg-bg-input
                       checked:bg-purple-dark checked:border-purple
                       focus:ring-0 focus:outline-none cursor-pointer"
          />
          <span className="text-sm text-text-2">Heldag</span>
        </label>

        {/* Times */}
        {!form.allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Starttid</label>
              <TimePicker value={form.startTime || '08:00'} onChange={v => set({ startTime: v })} />
            </div>
            <div>
              <label className="field-label">Sluttid</label>
              <TimePicker value={form.endTime || '17:00'} onChange={v => set({ endTime: v })} />
            </div>
          </div>
        )}

        {/* Description */}
        <div>
          <label className="field-label">Beskrivning</label>
          <textarea
            className="field-input resize-none"
            rows={3}
            placeholder="Valfri information om evenemanget"
            value={form.description}
            onChange={e => set({ description: e.target.value })}
          />
        </div>
      </div>
    </Modal>
  )
}
