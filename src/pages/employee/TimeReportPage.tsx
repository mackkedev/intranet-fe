import { useState, useMemo, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import clsx from 'clsx'
import { Spinner, Button, EmptyState } from '@/components/ui'
import { LockConfirmModal } from '@/components/timereport/LockConfirmModal'
import { ParentalWarningModal } from '@/components/timereport/ParentalWarningModal'
import { BulkAbsenceModal } from '@/components/timereport/BulkAbsenceModal'
import { useTimeReport, useUpdateEntries, useLockReport } from '@/hooks/useTimeReport'
import { useHolidays } from '@/hooks/useHolidays'
import { useToast } from '@/components/ui/Toast'
import {
  formatSwedishDate,
  getDayLabel,
  getInternalTypeLabel,
  getSelectTriggerStyle,
  isWeekend,
  getDatesInRange,
} from '@/lib/dateUtils'
import type { DayType, InternalType, TimeEntryDto, EntryInput } from '@/types'

const SWEDISH_DAYS    = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön']
const WEEKEND_DAYS    = new Set([5, 6]) // Lör, Sön indices in SWEDISH_DAYS

const ENTRY_ACCENT: Record<DayType, string> = {
  NORMAL:     'var(--entry-accent-normal)',
  INTERNAL:   'var(--entry-accent-internal)',
  SICK:       'var(--entry-accent-sick)',
  VAB:        'var(--entry-accent-vab)',
  VACATION:   'var(--entry-accent-vacation)',
  PARENTAL:   'var(--entry-accent-parental)',
  PATERNITY:  'var(--entry-accent-paternity)',
  LEAVE:      'var(--entry-accent-leave)',
  PERMISSION: 'var(--entry-accent-permission)',
  RED_DAY:    'var(--entry-accent-red-day)',
}

const ENTRY_BG: Record<DayType, string> = {
  NORMAL:     'var(--entry-bg-normal)',
  INTERNAL:   'var(--entry-bg-internal)',
  SICK:       'var(--entry-bg-sick)',
  VAB:        'var(--entry-bg-vab)',
  VACATION:   'var(--entry-bg-vacation)',
  PARENTAL:   'var(--entry-bg-parental)',
  PATERNITY:  'var(--entry-bg-paternity)',
  LEAVE:      'var(--entry-bg-leave)',
  PERMISSION: 'var(--entry-bg-permission)',
  RED_DAY:    'var(--entry-bg-red-day)',
}

const ENTRY_BORDER: Record<DayType, string> = {
  NORMAL:     'var(--entry-border-normal)',
  INTERNAL:   'var(--entry-border-internal)',
  SICK:       'var(--entry-border-sick)',
  VAB:        'var(--entry-border-vab)',
  VACATION:   'var(--entry-border-vacation)',
  PARENTAL:   'var(--entry-border-parental)',
  PATERNITY:  'var(--entry-border-paternity)',
  LEAVE:      'var(--entry-border-leave)',
  PERMISSION: 'var(--entry-border-permission)',
  RED_DAY:    'var(--entry-border-red-day)',
}
const SWEDISH_MONTH_NAMES = [
  'januari','februari','mars','april','maj','juni',
  'juli','augusti','september','oktober','november','december',
]

function workingDaysInMonth(year: number, month: number): number {
  const days = new Date(year, month, 0).getDate()
  let count = 0
  for (let d = 1; d <= days; d++) {
    const day = new Date(year, month - 1, d).getDay()
    if (day !== 0 && day !== 6) count++
  }
  return count
}

type DayRow = { hours: number; dayType: DayType; internalType: InternalType | null; note: string }

// ── Combined value helpers ─────────────────────────────────────
function toCombinedValue(dayType: DayType, internalType: InternalType | null): string {
  if (dayType === 'INTERNAL' && internalType) return `INTERNAL_${internalType}`
  return dayType
}

function fromCombinedValue(value: string): { dayType: DayType; internalType: InternalType | null } {
  if (value.startsWith('INTERNAL_')) {
    return { dayType: 'INTERNAL', internalType: value.replace('INTERNAL_', '') as InternalType }
  }
  return { dayType: value as DayType, internalType: null }
}

function fmt(h: number) {
  return Number.isInteger(h) ? `${h}.0h` : `${h}h`
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function buildCalendarGrid(year: number, month: number): (Date | null)[] {
  const firstDay = new Date(year, month - 1, 1)
  // Monday = 0 offset
  const offset = (firstDay.getDay() + 6) % 7
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells: (Date | null)[] = Array(offset).fill(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month - 1, d))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}


export function TimeReportPage() {
  const today = new Date()
  const [currentYear,  setCurrentYear]  = useState(today.getFullYear())
  const [currentMonth, setCurrentMonth] = useState(today.getMonth() + 1)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [showLock, setShowLock] = useState(false)

  const { data: report, isLoading, isError } = useTimeReport(currentYear, currentMonth)
  const updateEntries = useUpdateEntries(report?.id ?? '')
  const lockReport    = useLockReport(report?.id ?? '')
  const { showToast } = useToast()

  const { data: holidays } = useHolidays(currentYear)
  const holidayMap = useMemo<Map<string, string>>(
    () => new Map((holidays ?? []).map(h => [h.date, h.name])),
    [holidays]
  )

  // Local overrides for day rows (while editing)
  const [localRows,       setLocalRows]       = useState<Record<string, DayRow[]>>({})
  const [showBulkAbsence, setShowBulkAbsence] = useState(false)

  const isLocked = report?.status === 'LOCKED'

  // Group backend entries per date
  const entriesByDate = useMemo<Record<string, TimeEntryDto[]>>(() => {
    if (!report) return {}
    return report.entries.reduce<Record<string, TimeEntryDto[]>>((acc, e) => {
      ;(acc[e.entryDate] ??= []).push(e)
      return acc
    }, {})
  }, [report])

  // Rows for the selected day (local override wins over backend)
  function getRows(dateStr: string): DayRow[] {
    if (localRows[dateStr]) return localRows[dateStr]
    const entries = entriesByDate[dateStr] ?? []
    if (entries.length === 0) return [{ hours: 8, dayType: 'NORMAL', internalType: null, note: '' }]
    return entries.map(e => ({ hours: e.hours, dayType: e.dayType, internalType: e.internalType, note: e.note ?? '' }))
  }

  function setRows(dateStr: string, rows: DayRow[]) {
    setLocalRows(prev => ({ ...prev, [dateStr]: rows }))
  }

  async function saveBulkAbsence(start: string, end: string, dayType: DayType, hours: number) {
    if (!report) return
    const dates = getDatesInRange(start, end).filter(d => !isWeekend(new Date(d + 'T00:00:00')))
    const otherEntries = report.entries
      .filter(e => !dates.includes(e.entryDate) && e.dayType !== 'RED_DAY')
      .map<EntryInput>(e => ({ entryDate: e.entryDate, hours: e.hours, dayType: e.dayType, internalType: e.internalType, note: e.note || undefined }))
    const bulkEntries = dates.map<EntryInput>(d => ({ entryDate: d, hours, dayType, internalType: null }))
    await updateEntries.mutateAsync({ entries: [...otherEntries, ...bulkEntries] })
    setLocalRows({})
  }

  async function saveDay(dateStr: string) {
    if (!report) return

    const otherEntries = report.entries
      .filter(e => e.entryDate !== dateStr && e.dayType !== 'RED_DAY')
      .map<EntryInput>(e => ({ entryDate: e.entryDate, hours: e.hours, dayType: e.dayType, internalType: e.internalType, note: e.note || undefined }))

    const editedEntries = getRows(dateStr)
      .filter(r => r.hours > 0)
      .map<EntryInput>(r => ({ entryDate: dateStr, hours: r.hours, dayType: r.dayType, internalType: r.internalType, note: r.note || undefined }))

    await updateEntries.mutateAsync({ entries: [...otherEntries, ...editedEntries] })
  }

  const isPrevDisabled = useMemo(() => {
    const minYear  = today.getFullYear() - 2
    const minMonth = today.getMonth() + 1
    return currentYear < minYear || (currentYear === minYear && currentMonth <= minMonth)
  }, [currentYear, currentMonth])

  function prevMonth() {
    if (isPrevDisabled) return
    if (currentMonth === 1) { setCurrentYear(y => y - 1); setCurrentMonth(12) }
    else setCurrentMonth(m => m - 1)
    setSelectedDate(null)
    setLocalRows({})
  }

  function nextMonth() {
    const now = new Date()
    if (currentYear > now.getFullYear() || (currentYear === now.getFullYear() && currentMonth >= now.getMonth() + 1)) return
    if (currentMonth === 12) { setCurrentYear(y => y + 1); setCurrentMonth(1) }
    else setCurrentMonth(m => m + 1)
    setSelectedDate(null)
    setLocalRows({})
  }

  const isNextDisabled = useMemo(() => {
    const now = new Date()
    return currentYear > now.getFullYear() || (currentYear === now.getFullYear() && currentMonth >= now.getMonth() + 1)
  }, [currentYear, currentMonth])

  const grid = useMemo(() => buildCalendarGrid(currentYear, currentMonth), [currentYear, currentMonth])

  // Stats — computed directly from saved entries
  const stats = useMemo(() => {
    const entries = report?.entries ?? []
    const byType = (type: DayType) =>
      entries.filter(e => e.dayType === type).reduce((s, e) => s + e.hours, 0)
    const billable   = report?.billableHours ?? byType('NORMAL')
    const internal   = byType('INTERNAL')
    const sick       = byType('SICK')
    const vab        = byType('VAB')
    const vacation   = byType('VACATION')
    const parental   = byType('PARENTAL')
    const paternity  = byType('PATERNITY')
    const leave      = byType('LEAVE')
    const permission = byType('PERMISSION')
    const totalAbsence = sick + vab + parental + paternity + leave + permission + vacation
    return { billable, internal, sick, vab, vacation, parental, paternity, leave, permission, totalAbsence }
  }, [report])

  // Any absence type means salary needs Fortnox processing
  const hasAbsence = (report?.entries ?? []).some(e =>
    e.dayType === 'SICK'     ||
    e.dayType === 'VAB'      ||
    e.dayType === 'PARENTAL' ||
    e.dayType === 'PATERNITY'||
    e.dayType === 'LEAVE'    ||
    e.dayType === 'PERMISSION'||
    e.dayType === 'VACATION'
  )

  const filledWorkingDays = useMemo(() => {
    const dates = new Set(
      (report?.entries ?? [])
        .filter(e => e.dayType !== 'RED_DAY')
        .map(e => e.entryDate)
    )
    return dates.size
  }, [report])

  const totalWorkingDays = useMemo(() => {
    const days = new Date(currentYear, currentMonth, 0).getDate()
    let count = 0
    for (let d = 1; d <= days; d++) {
      const date = new Date(currentYear, currentMonth - 1, d)
      const dow  = date.getDay()
      if (dow !== 0 && dow !== 6) {
        const dateStr = isoDate(date)
        if (!holidayMap.has(dateStr)) count++
      }
    }
    return count
  }, [currentYear, currentMonth, holidayMap])
  const progressPct = totalWorkingDays > 0
    ? Math.min(filledWorkingDays / totalWorkingDays, 1)
    : 0

  if (isLoading) return (
    <div className="flex items-center justify-center py-24"><Spinner size="lg" /></div>
  )
  if (isError) return (
    <EmptyState title="Kunde inte ladda tidrapporten" description="Försök igen senare." />
  )

  const selectedRows    = selectedDate ? getRows(selectedDate) : []
  const selectedTotal   = selectedRows.reduce((s, r) => s + r.hours, 0)
  const selectedOverMax = selectedTotal > 24

  function handleDayClick(dateStr: string) {
    if (isLocked) return
    setSelectedDate(dateStr)
    setLocalRows(prev => ({ ...prev, [dateStr]: getRows(dateStr) }))
  }

  return (
    <div className="max-w-4xl space-y-5">

      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button
              onClick={prevMonth}
              disabled={isPrevDisabled}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-bg-card border border-subtle text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
            </button>
            <h1 className="text-2xl font-semibold text-text-1 capitalize">
              {SWEDISH_MONTH_NAMES[currentMonth - 1]} {currentYear}
            </h1>
            <button
              onClick={nextMonth}
              disabled={isNextDisabled}
              className="w-7 h-7 flex items-center justify-center rounded-lg bg-bg-card border border-subtle text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors disabled:opacity-25 disabled:cursor-not-allowed"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="9 18 15 12 9 6"/></svg>
            </button>

            {isLocked && (
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-success bg-success-bg border border-success/25 px-2.5 py-1 rounded-full ml-1">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>
                Klarmarkerad
              </span>
            )}
          </div>

          {/* Progress strip */}
          <div className="flex items-center gap-3 mt-2">
            <div className="w-48 h-1 bg-bg-hover rounded-full overflow-hidden">
              <div
                className={clsx(
                  'h-full rounded-full transition-all duration-500',
                  isLocked ? 'bg-success' : progressPct === 1 ? 'bg-success' : 'bg-purple-light'
                )}
                style={{ width: `${progressPct * 100}%` }}
              />
            </div>
            <span className="text-[11px] text-text-3">
              {filledWorkingDays} av {totalWorkingDays} arbetsdagar
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 pt-1">
          <Button variant="secondary" disabled={isLocked} onClick={() => setShowBulkAbsence(true)}>
            Rapportera frånvaro
          </Button>
          <Button variant="primary" disabled={isLocked} onClick={() => setShowLock(true)}>
            Klarmarkera månad
          </Button>
        </div>
      </div>

      {/* ── Status banners ───────────────────────────────────────── */}
      {isLocked && (
        <StatusBanner
          variant="success"
          icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
          text="Månaden är klarmarkerad och skickad för granskning."
        />
      )}

      {isLocked && report && (() => {
        if (report.salarySubmittedAt) return (
          <StatusBanner
            variant="success"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
            text={`Löneunderlag skickat till Fortnox ${formatSwedishDate(report.salarySubmittedAt)}`}
          />
        )
        if (report.salarySubmitError) return (
          <StatusBanner
            variant="danger"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>}
            text="Kunde inte skicka löneunderlag till Fortnox. Kontakta din administratör."
          />
        )
        if (!hasAbsence) return (
          <StatusBanner
            variant="success"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>}
            text="Inga avvikelser — månaden har klarmarkerats automatiskt utan Fortnox-rapportering."
          />
        )
        return (
          <StatusBanner
            variant="warning"
            icon={<Spinner size="sm" />}
            text="Löneunderlag skickas till Fortnox..."
          />
        )
      })()}

      {/* ── Calendar ─────────────────────────────────────────────── */}
      <div className="rounded-xl border border-subtle overflow-hidden bg-bg-card">
        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-subtle">
          {SWEDISH_DAYS.map((d, i) => (
            <div
              key={d}
              className={clsx(
                'py-2.5 text-center text-[10px] font-semibold tracking-widest uppercase',
                WEEKEND_DAYS.has(i) ? 'text-text-3/40' : 'text-text-3'
              )}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Cells */}
        <div className="grid grid-cols-7">
          {grid.map((date, i) => {
            if (!date) return (
              <div key={i} className="min-h-[86px] border-b border-r border-subtle last:border-r-0 bg-bg-hover/30" />
            )

            const dateStr     = isoDate(date)
            const weekend     = isWeekend(date)
            const entries     = entriesByDate[dateStr] ?? []
            const isRedDay    = entries.some(e => e.dayType === 'RED_DAY') || holidayMap.has(dateStr)
            const isSelected  = selectedDate === dateStr
            const clickable   = !weekend && !isLocked && !isRedDay
            const isToday     = dateStr === isoDate(today)
            const holidayName = holidayMap.get(dateStr) ?? null

            return (
              <div
                key={dateStr}
                onClick={() => clickable && handleDayClick(dateStr)}
                className={clsx(
                  'relative min-h-[86px] border-b border-r border-subtle last:border-r-0 p-2 transition-colors group',
                  weekend || isRedDay
                    ? 'bg-bg-hover/40 cursor-default'
                    : clickable ? 'cursor-pointer hover:bg-bg-hover/50' : 'cursor-default',
                  isSelected && 'ring-2 ring-inset ring-purple/60 bg-purple-bg/25',
                )}
              >
                {/* Day number */}
                <div className="mb-1.5">
                  <span className={clsx(
                    'inline-flex items-center justify-center text-[11px] font-semibold tabular-nums leading-none',
                    isToday
                      ? 'w-5 h-5 rounded-full bg-purple text-white'
                      : isRedDay
                        ? 'text-danger/60'
                        : weekend
                          ? 'text-text-3/35'
                          : 'text-text-3'
                  )}>
                    {date.getDate()}
                  </span>
                </div>

                {/* Holiday name */}
                {isRedDay && (
                  <p className="text-[9px] text-danger/55 leading-tight truncate capitalize mb-0.5"
                    title={holidayName ?? 'Röd dag'}>
                    {holidayName ?? 'Röd dag'}
                  </p>
                )}

                {/* Entries */}
                {!weekend && !isRedDay && entries.map((e, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 rounded px-1.5 py-1 mb-0.5"
                    style={{
                      borderLeft: `2px solid ${ENTRY_ACCENT[e.dayType]}`,
                      background: ENTRY_BG[e.dayType],
                    }}
                  >
                    <span className="text-[11px] font-mono font-bold tabular-nums leading-none shrink-0"
                      style={{ color: ENTRY_ACCENT[e.dayType] }}>
                      {fmt(e.hours)}
                    </span>
                    <span className="text-[10px] text-text-2 leading-none truncate">
                      {e.dayType === 'INTERNAL' && e.internalType
                        ? getInternalTypeLabel(e.internalType)
                        : getDayLabel(e.dayType)}
                    </span>
                  </div>
                ))}

                {/* Empty hint */}
                {!weekend && !isRedDay && entries.length === 0 && clickable && (
                  <span className="text-[9px] text-text-3/25 group-hover:text-text-3/50 transition-colors select-none">
                    + lägg till
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Day modal ────────────────────────────────────────────── */}
      {selectedDate && !isLocked && (
        <DayModal
          dateStr={selectedDate}
          rows={selectedRows}
          total={selectedTotal}
          overMax={selectedOverMax}
          saving={updateEntries.isPending}
          onClose={() => setSelectedDate(null)}
          onChange={rows => setRows(selectedDate, rows)}
          onSave={() =>
            saveDay(selectedDate)
              .then(() => { showToast('Sparad', 'success'); setSelectedDate(null) })
              .catch(() => showToast('Kunde inte spara. Försök igen.', 'error'))
          }
        />
      )}

      {/* ── Stats panel ──────────────────────────────────────────── */}
      <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
        {/* Key metrics */}
        <div className="grid grid-cols-3 divide-x divide-subtle border-b border-subtle">
          <MetricBlock
            label="Fakturerbart"
            value={fmt(stats.billable)}
            color={ENTRY_ACCENT.NORMAL}
            subtext={`${stats.internal > 0 ? `+${fmt(stats.internal)} intern` : ''}`}
          />
          <MetricBlock
            label="Frånvaro totalt"
            value={stats.totalAbsence > 0 ? fmt(stats.totalAbsence) : '–'}
            color={stats.totalAbsence > 0 ? 'var(--color-text-2)' : 'var(--color-text-3)'}
          />
          <MetricBlock
            label="Totalt arbetade"
            value={fmt(stats.billable + stats.internal)}
            color="var(--color-text-1)"
          />
        </div>

        {/* Absence breakdown */}
        {stats.totalAbsence > 0 && (
          <div className="px-5 py-4 flex flex-wrap gap-2">
            {stats.sick       > 0 && <AbsenceChip label="Sjuk"          value={fmt(stats.sick)}       color={ENTRY_ACCENT.SICK}       bg={ENTRY_BG.SICK}       border={ENTRY_BORDER.SICK} />}
            {stats.vab        > 0 && <AbsenceChip label="VAB"           value={fmt(stats.vab)}        color={ENTRY_ACCENT.VAB}        bg={ENTRY_BG.VAB}        border={ENTRY_BORDER.VAB} />}
            {stats.parental   > 0 && <AbsenceChip label="Föräldraledig" value={fmt(stats.parental)}   color={ENTRY_ACCENT.PARENTAL}   bg={ENTRY_BG.PARENTAL}   border={ENTRY_BORDER.PARENTAL} />}
            {stats.paternity  > 0 && <AbsenceChip label="Pappadagar"    value={fmt(stats.paternity)}  color={ENTRY_ACCENT.PATERNITY}  bg={ENTRY_BG.PATERNITY}  border={ENTRY_BORDER.PATERNITY} />}
            {stats.leave      > 0 && <AbsenceChip label="Tjänstledig"   value={fmt(stats.leave)}      color={ENTRY_ACCENT.LEAVE}      bg={ENTRY_BG.LEAVE}      border={ENTRY_BORDER.LEAVE} />}
            {stats.permission > 0 && <AbsenceChip label="Permission"    value={fmt(stats.permission)} color={ENTRY_ACCENT.PERMISSION} bg={ENTRY_BG.PERMISSION} border={ENTRY_BORDER.PERMISSION} />}
            {stats.vacation   > 0 && <AbsenceChip label="Semester"      value={fmt(stats.vacation)}   color={ENTRY_ACCENT.VACATION}   bg={ENTRY_BG.VACATION}   border={ENTRY_BORDER.VACATION} />}
          </div>
        )}
      </div>

      {/* Modals */}
      {showBulkAbsence && (
        <BulkAbsenceModal
          year={currentYear}
          month={currentMonth}
          saving={updateEntries.isPending}
          onSave={saveBulkAbsence}
          onClose={() => setShowBulkAbsence(false)}
        />
      )}
      {showLock && (
        <LockConfirmModal
          loading={lockReport.isPending}
          onClose={() => setShowLock(false)}
          onConfirm={() =>
            lockReport.mutateAsync(undefined, {
              onSuccess: () => {
                setShowLock(false)
                showToast('Månaden är klarmarkerad', 'success')
              },
            })
          }
        />
      )}
    </div>
  )
}

// ── StatusBanner ──────────────────────────────────────────────

function StatusBanner({ variant, icon, text }: {
  variant: 'success' | 'warning' | 'danger'
  icon:    React.ReactNode
  text:    string
}) {
  const styles = {
    success: 'bg-success-bg border-success/25 text-success',
    warning: 'bg-warning-bg border-warning/25 text-warning',
    danger:  'bg-danger-bg  border-danger/25  text-danger',
  }
  return (
    <div className={clsx('px-4 py-3 rounded-lg border text-sm flex items-center gap-2.5', styles[variant])}>
      <span className="shrink-0 flex items-center">{icon}</span>
      <span>{text}</span>
    </div>
  )
}

// ── MetricBlock ───────────────────────────────────────────────

function MetricBlock({ label, value, color, subtext }: {
  label:    string
  value:    string
  color:    string
  subtext?: string
}) {
  return (
    <div className="px-5 py-4">
      <p className="text-xs font-medium text-text-3 mb-1.5">{label}</p>
      <p className="text-xl font-semibold tabular-nums font-mono leading-none" style={{ color }}>
        {value}
      </p>
      {subtext && <p className="text-[11px] text-text-3 mt-1">{subtext}</p>}
    </div>
  )
}

// ── AbsenceChip ───────────────────────────────────────────────

function AbsenceChip({ label, value, color, bg, border }: {
  label: string; value: string; color: string; bg: string; border: string
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[12px]"
      style={{ background: bg, border: `1px solid ${border}` }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
      <span className="text-text-2">{label}</span>
      <span className="font-semibold font-mono tabular-nums" style={{ color }}>{value}</span>
    </div>
  )
}

// ── DayModal helpers ──────────────────────────────────────────

const DAY_NAMES = ['Söndag','Måndag','Tisdag','Onsdag','Torsdag','Fredag','Lördag']

const GROUPED_OPTIONS = [
  {
    group: 'Arbetstid',
    options: [
      { combinedValue: 'NORMAL',               label: 'Arbetstid (debiterbar)', dot: 'bg-success'      },
    ],
  },
  {
    group: 'Intern tid (ej debiterbar)',
    options: [
      { combinedValue: 'INTERNAL_CONFERENCE',  label: 'Konferens',              dot: 'bg-purple'       },
      { combinedValue: 'INTERNAL_EDUCATION',   label: 'Utbildning',             dot: 'bg-purple'       },
      { combinedValue: 'INTERNAL_MEETING',     label: 'Internt möte',           dot: 'bg-purple'       },
    ],
  },
  {
    group: 'Frånvaro',
    options: [
      { combinedValue: 'SICK',       label: 'Sjuk',          dot: 'bg-danger'       },
      { combinedValue: 'VAB',        label: 'VAB',           dot: 'bg-warning'      },
      { combinedValue: 'PARENTAL',   label: 'Föräldraledig', dot: 'bg-pink-500'     },
      { combinedValue: 'PATERNITY',  label: 'Pappadagar',    dot: 'bg-sky-500'      },
      { combinedValue: 'LEAVE',      label: 'Tjänstledig',   dot: 'bg-slate-500'    },
      { combinedValue: 'PERMISSION', label: 'Permission',    dot: 'bg-orange-500'   },
    ],
  },
] as const

type PickerOption = { combinedValue: string; label: string; dot: string }
const ALL_OPTIONS: PickerOption[] = GROUPED_OPTIONS.flatMap(g => [...g.options])

function HoursInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  function step(delta: number) {
    onChange(Math.max(0, Math.round((value + delta) * 2) / 2))
  }
  return (
    <div className="flex items-center rounded-lg border border-subtle bg-bg-input overflow-hidden shrink-0">
      <button
        type="button"
        onClick={() => step(-0.5)}
        className="px-2.5 py-2 text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-sm leading-none select-none"
      >
        −
      </button>
      <input
        type="number"
        min={0}
        step={0.5}
        value={value}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        className="w-10 text-center bg-transparent text-sm text-text-1 font-mono tabular-nums focus:outline-none
                   [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => step(0.5)}
        className="px-2.5 py-2 text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-sm leading-none select-none"
      >
        +
      </button>
    </div>
  )
}

function GroupedTypePicker({
  combinedValue,
  onChange,
}: {
  combinedValue: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  const current    = ALL_OPTIONS.find(o => o.combinedValue === combinedValue) ?? ALL_OPTIONS[0]
  const { dayType: currentDayType } = fromCombinedValue(combinedValue)
  const triggerStyle = getSelectTriggerStyle(currentDayType)

  return (
    <div ref={ref} className="relative flex-1">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-sm text-text-1 transition-colors"
        style={triggerStyle}
      >
        <span className="flex items-center gap-2">
          <span className={clsx('w-2 h-2 rounded-full shrink-0', current.dot)} />
          <span>{current.label}</span>
        </span>
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          className={clsx('text-text-3 transition-transform shrink-0', open && 'rotate-180')}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute z-10 top-full mt-1 left-0 right-0 bg-bg-card border border-mild rounded-lg shadow-modal overflow-hidden"
            style={{ minWidth: '200px' }}
          >
            {GROUPED_OPTIONS.map(group => (
              <div key={group.group}>
                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-3 bg-bg/60 border-b border-subtle">
                  {group.group}
                </p>
                {group.options.map(opt => (
                  <button
                    key={opt.combinedValue}
                    type="button"
                    onClick={() => { onChange(opt.combinedValue); setOpen(false) }}
                    className={clsx(
                      'w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors text-left',
                      opt.combinedValue === combinedValue
                        ? 'bg-bg-hover text-text-1'
                        : 'text-text-2 hover:bg-bg-hover hover:text-text-1'
                    )}
                  >
                    <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', opt.dot)} />
                    {opt.label}
                    {opt.combinedValue === combinedValue && (
                      <svg className="ml-auto text-text-3" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── DayModal ──────────────────────────────────────────────────

interface DayModalProps {
  dateStr:  string
  rows:     DayRow[]
  total:    number
  overMax:  boolean
  saving:   boolean
  onClose:  () => void
  onChange: (rows: DayRow[]) => void
  onSave:   () => void
}

function DayModal({ dateStr, rows, total, overMax, saving, onClose, onChange, onSave }: DayModalProps) {
  const d         = new Date(dateStr + 'T00:00:00')
  const dayName   = DAY_NAMES[d.getDay()]
  const dateLabel = `${d.getDate()} ${SWEDISH_MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`

  const [parentalPending, setParentalPending] = useState<{ rowIndex: number } | null>(null)

  function updateRow(i: number, patch: Partial<DayRow>) {
    onChange(rows.map((r, idx) => idx === i ? { ...r, ...patch } : r))
  }
  function updateRowType(i: number, combinedValue: string) {
    const { dayType, internalType } = fromCombinedValue(combinedValue)
    onChange(rows.map((r, idx) => idx === i ? { ...r, dayType, internalType } : r))
  }
  function removeRow(i: number) {
    onChange(rows.filter((_, idx) => idx !== i))
  }
  function addRow() {
    onChange([...rows, { hours: 8, dayType: 'NORMAL', internalType: null, note: '' }])
  }

  return (
    <>
      {parentalPending && (
        <ParentalWarningModal
          onConfirm={() => {
            updateRowType(parentalPending.rowIndex, 'PARENTAL')
            setParentalPending(null)
          }}
          onClose={() => setParentalPending(null)}
        />
      )}
      {createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex items-center justify-center px-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={saving ? undefined : onClose}
      >
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />

        <motion.div
          className="relative w-full max-w-md"
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.97 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="rounded-t-xl bg-purple-bg border border-b-0 border-purple px-5 py-4 flex items-start justify-between">
            <div>
              <p className="text-[10px] font-semibold tracking-widest uppercase text-purple-light/60 mb-0.5">
                {dayName}
              </p>
              <p className="text-lg font-bold text-text-1 leading-tight">{dateLabel}</p>
            </div>
            <button
              onClick={onClose}
              className="mt-0.5 w-7 h-7 flex items-center justify-center rounded-lg bg-black/20 text-purple-light/50 hover:text-text-1 hover:bg-black/40 transition-colors"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="bg-bg-card border-x border-x-purple/40 px-5 py-5 space-y-2">
            {rows.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <HoursInput
                  value={row.hours}
                  onChange={v => updateRow(i, { hours: v })}
                />
                <GroupedTypePicker
                  combinedValue={toCombinedValue(row.dayType, row.internalType)}
                  onChange={v => {
                    if (v === 'PARENTAL') {
                      setParentalPending({ rowIndex: i })
                    } else {
                      updateRowType(i, v)
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => removeRow(i)}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-text-3 hover:text-danger hover:bg-danger-bg transition-colors shrink-0"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={addRow}
              className="w-full py-2.5 border border-dashed border-subtle rounded-lg text-xs text-text-3 hover:text-text-2 hover:border-mild hover:bg-bg-hover transition-colors mt-1"
            >
              + Lägg till rad
            </button>
          </div>

          {/* Footer */}
          <div className="rounded-b-xl bg-bg-card border border-t border-subtle border-x border-x-purple/40 border-b border-b-purple/40 px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-text-3">Totalt</span>
              <span className={clsx('text-sm font-bold tabular-nums font-mono', overMax ? 'text-danger' : 'text-text-1')}>
                {fmt(total)}
              </span>
              {overMax && (
                <span className="text-[10px] text-danger bg-danger-bg border border-danger/30 px-2 py-0.5 rounded-full">
                  max 24h
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>Avbryt</Button>
              <Button variant="primary"   size="sm" onClick={onSave}  loading={saving} disabled={overMax}>Spara dag</Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
      )}
    </>
  )
}

