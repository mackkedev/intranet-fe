import type { DayType, InternalType } from '@/types'

const SHORT_MONTH: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
const FULL_DATE:   Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }

export const SWEDISH_MONTHS = [
  'Januari','Februari','Mars','April','Maj','Juni',
  'Juli','Augusti','September','Oktober','November','December',
]

/** "Mars 2025" */
export function formatMonthYear(year: number, month: number): string {
  return `${SWEDISH_MONTHS[month - 1]} ${year}`
}

/** All Mon–Fri dates in given month (month: 1–12). */
export function getWeekdaysInMonth(year: number, month: number): Date[] {
  const result: Date[] = []
  const date = new Date(year, month - 1, 1)
  while (date.getMonth() === month - 1) {
    if (!isWeekend(date)) result.push(new Date(date))
    date.setDate(date.getDate() + 1)
  }
  return result
}

export function isWeekend(date: Date): boolean {
  const dow = date.getDay()
  return dow === 0 || dow === 6
}

/** All YYYY-MM-DD strings from start to end inclusive. */
export function getDatesInRange(start: string, end: string): string[] {
  const result: string[] = []
  const current = new Date(start + 'T00:00:00')
  const last    = new Date(end   + 'T00:00:00')
  while (current <= last) {
    result.push(current.toISOString().slice(0, 10))
    current.setDate(current.getDate() + 1)
  }
  return result
}

export function getDayLabel(dayType: DayType): string {
  switch (dayType) {
    case 'NORMAL':     return 'Arbetstid'
    case 'INTERNAL':   return 'Intern tid'
    case 'SICK':       return 'Sjuk'
    case 'VAB':        return 'VAB'
    case 'VACATION':   return 'Semester'
    case 'PARENTAL':   return 'Föräldraledig'
    case 'PATERNITY':  return 'Pappadagar'
    case 'LEAVE':      return 'Tjänstledig'
    case 'PERMISSION': return 'Permission'
    case 'RED_DAY':    return 'Röd dag'
  }
}

export function getInternalTypeLabel(t: InternalType): string {
  switch (t) {
    case 'CONFERENCE': return 'Konferens'
    case 'EDUCATION':  return 'Utbildning'
    case 'MEETING':    return 'Internt möte'
  }
}

export function getDayTypeColor(dayType: DayType): { bg: string; text: string; border: string } {
  switch (dayType) {
    case 'NORMAL':     return { bg: 'bg-success-bg',  text: 'text-success',      border: 'border-success/30'  }
    case 'INTERNAL':   return { bg: 'bg-purple-bg',   text: 'text-purple-light', border: 'border-purple'      }
    case 'SICK':       return { bg: 'bg-danger-bg',   text: 'text-danger',       border: 'border-danger/30'   }
    case 'VAB':        return { bg: 'bg-warning-bg',  text: 'text-warning',      border: 'border-warning/30'  }
    case 'VACATION':   return { bg: 'bg-purple-bg',   text: 'text-purple-light', border: 'border-purple'      }
    case 'PARENTAL':   return { bg: 'bg-pink-950/40', text: 'text-pink-400',     border: 'border-pink-800/40' }
    case 'PATERNITY':  return { bg: 'bg-sky-950/40',  text: 'text-sky-400',      border: 'border-sky-800/40'  }
    case 'LEAVE':      return { bg: 'bg-slate-800/40',text: 'text-slate-400',    border: 'border-slate-600/40'}
    case 'PERMISSION': return { bg: 'bg-orange-950/40',text: 'text-orange-400',  border: 'border-orange-800/40'}
    case 'RED_DAY':    return { bg: 'bg-bg-hover',    text: 'text-text-3',       border: 'border-subtle'      }
  }
}

/** Inline style object for dropdown trigger — dark-theme compatible tints. */
export function getSelectTriggerStyle(dayType: DayType): { background: string; borderColor: string } {
  switch (dayType) {
    case 'NORMAL':     return { background: 'rgba(16,185,129,0.10)',  borderColor: 'rgba(16,185,129,0.30)'  }
    case 'INTERNAL':   return { background: 'rgba(124,58,237,0.12)',  borderColor: 'rgba(124,58,237,0.40)'  }
    case 'SICK':       return { background: 'rgba(248,113,113,0.10)', borderColor: 'rgba(248,113,113,0.30)' }
    case 'VAB':        return { background: 'rgba(245,158,11,0.10)',  borderColor: 'rgba(245,158,11,0.30)'  }
    case 'VACATION':   return { background: 'rgba(157,95,245,0.10)',  borderColor: 'rgba(157,95,245,0.30)'  }
    case 'PARENTAL':   return { background: 'rgba(236,72,153,0.10)',  borderColor: 'rgba(236,72,153,0.30)'  }
    case 'PATERNITY':  return { background: 'rgba(14,165,233,0.10)',  borderColor: 'rgba(14,165,233,0.30)'  }
    case 'LEAVE':      return { background: 'rgba(100,116,139,0.10)', borderColor: 'rgba(100,116,139,0.30)' }
    case 'PERMISSION': return { background: 'rgba(249,115,22,0.10)',  borderColor: 'rgba(249,115,22,0.30)'  }
    case 'RED_DAY':    return { background: 'rgba(107,97,126,0.10)',  borderColor: 'rgba(107,97,126,0.20)'  }
  }
}

/** Parse a date string (YYYY-MM-DD or ISO datetime) as local midnight. */
function parseLocal(dateStr: string | null | undefined): Date {
  if (!dateStr) return new Date(NaN)
  const datePart = dateStr.slice(0, 10)   // take only "YYYY-MM-DD"
  const [y, m, d] = datePart.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Count Mon–Fri days between start and end inclusive. Returns 0 if end < start. */
export function calculateBusinessDays(start: string, end: string): number {
  const s = parseLocal(start)
  const e = parseLocal(end)
  if (e < s) return 0

  let count = 0
  const cur = new Date(s)
  while (cur <= e) {
    const dow = cur.getDay()
    if (dow !== 0 && dow !== 6) count++
    cur.setDate(cur.getDate() + 1)
  }
  return count
}

/** "Dec 23 – Jan 3, 2026" */
export function formatDateRange(start: string, end: string): string {
  const s = parseLocal(start)
  const e = parseLocal(end)
  const startFmt = new Intl.DateTimeFormat('en-US', SHORT_MONTH).format(s)
  const endFmt   = new Intl.DateTimeFormat('en-US', FULL_DATE).format(e)
  return `${startFmt} – ${endFmt}`
}

/** "Dec 10, 2025" */
export function formatShortDate(date: string | null | undefined): string {
  const d = parseLocal(date)
  return isNaN(d.getTime()) ? '—' : new Intl.DateTimeFormat('en-US', FULL_DATE).format(d)
}

/** "15 mars 2025" — Swedish long date */
export function formatSwedishDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const d = parseLocal(dateStr)
  if (isNaN(d.getTime())) return '—'
  return `${d.getDate()} ${SWEDISH_MONTHS[d.getMonth()].toLowerCase()} ${d.getFullYear()}`
}

/** Today as YYYY-MM-DD */
export function todayString(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
