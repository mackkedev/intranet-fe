import { useState, useMemo } from 'react'
import type { AssignmentDto } from '@/types'
import { EmptyState } from '@/components/ui'

export interface PlacementTimelineProps {
  placements: AssignmentDto[]
}

interface MonthYear {
  year:  number
  month: number
}

interface ConsultantRow {
  employeeId:   string
  employeeName: string
  initials:     string
  jobTitle:     string | null
  assignments:  AssignmentBar[]
  isAvailable:  boolean
}

interface AssignmentBar {
  id:         string
  clientName: string
  startDate:  string
  endDate:    string | null
  status:     'ACTIVE' | 'ENDING_SOON' | 'ENDED'
}

interface TooltipState {
  bar: AssignmentBar
  x:   number
  y:   number
}

// ── Helpers ────────────────────────────────────────────────────────────────

function monthIndex(year: number, month: number): number {
  return year * 12 + month
}

function monthIndexFromDate(dateStr: string): number {
  const d = new Date(dateStr + 'T00:00:00')
  return monthIndex(d.getFullYear(), d.getMonth() + 1)
}

function isCurrentMonth(m: MonthYear): boolean {
  const now = new Date()
  return m.year === now.getFullYear() && m.month === now.getMonth() + 1
}

const SV_MONTHS_SHORT = ['Jan','Feb','Mar','Apr','Maj','Jun','Jul','Aug','Sep','Okt','Nov','Dec']
const SV_MONTHS_FULL  = ['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december']

function formatMonthLabel(m: MonthYear): string {
  return SV_MONTHS_SHORT[m.month - 1]
}

function formatRangeLabel(months: MonthYear[]): string {
  if (months.length === 0) return ''
  const first = months[0]
  const last  = months[months.length - 1]
  return `${SV_MONTHS_SHORT[first.month - 1]} ${first.year} – ${SV_MONTHS_SHORT[last.month - 1]} ${last.year}`
}

function formatDateSv(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  return `${d.getDate()} ${SV_MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`
}

function getVisibleMonths(offset: number): MonthYear[] {
  const now  = new Date()
  const base = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  return Array.from({ length: 9 }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1 }
  })
}

const TOTAL_MONTHS = 9

// ── Sub-components ─────────────────────────────────────────────────────────

function WarningIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path
        d="M8 2L14.5 13H1.5L8 2Z"
        stroke="#854F0B"
        strokeWidth="1.2"
        fill="#EF9F27"
        fillOpacity="0.3"
      />
      <text x="8" y="11.5" textAnchor="middle" fontSize="7" fontWeight="700" fill="#854F0B">!</text>
    </svg>
  )
}

// ── Component ──────────────────────────────────────────────────────────────

export function PlacementTimeline({ placements }: PlacementTimelineProps) {
  const [startOffset, setStartOffset] = useState(0)
  const [tooltip, setTooltip]         = useState<TooltipState | null>(null)

  const visibleMonths  = useMemo(() => getVisibleMonths(startOffset), [startOffset])
  const windowStartIdx = monthIndex(visibleMonths[0].year, visibleMonths[0].month)
  const windowEndIdx   = monthIndex(
    visibleMonths[TOTAL_MONTHS - 1].year,
    visibleMonths[TOTAL_MONTHS - 1].month,
  )

  const rows = useMemo<ConsultantRow[]>(() => {
    const map = new Map<string, ConsultantRow>()

    placements.forEach(p => {
      if (!map.has(p.employeeId)) {
        map.set(p.employeeId, {
          employeeId:   p.employeeId,
          employeeName: p.fullName,
          initials:     p.initials,
          jobTitle:     p.jobTitle ?? null,
          assignments:  [],
          isAvailable:  false,
        })
      }
      const row = map.get(p.employeeId)!
      row.assignments.push({
        id:         p.id,
        clientName: p.companyName,
        startDate:  p.startDate,
        endDate:    p.endDate,
        status:     p.status,
      })
    })

    const result = Array.from(map.values())

    result.forEach(row => {
      const hasActive = row.assignments.some(
        a => a.status === 'ACTIVE' || a.status === 'ENDING_SOON',
      )
      row.isAvailable = !hasActive
    })

    return result.sort((a, b) => {
      const priority = (r: ConsultantRow): number => {
        if (r.assignments.some(a => a.status === 'ENDING_SOON')) return 0
        if (r.assignments.some(a => a.status === 'ACTIVE'))       return 1
        if (r.isAvailable)                                         return 2
        return 3
      }
      return priority(a) - priority(b)
    })
  }, [placements])

  const assignedRows   = rows.filter(r => !r.isAvailable)
  const availableRows  = rows.filter(r =>  r.isAvailable)

  if (placements.length === 0) {
    return (
      <EmptyState
        title="Inga placeringar"
        description="Det finns inga uppdrag att visa i tidslinjen."
      />
    )
  }

  function getBarPosition(bar: AssignmentBar): { left: string; width: string } | null {
    const startIdx = monthIndexFromDate(bar.startDate)
    const endIdx   = bar.endDate ? monthIndexFromDate(bar.endDate) : windowEndIdx

    const visStart = Math.max(startIdx, windowStartIdx)
    const visEnd   = Math.min(endIdx, windowEndIdx)

    if (visStart > visEnd) return null

    return {
      left:  `${((visStart - windowStartIdx) / TOTAL_MONTHS) * 100}%`,
      width: `${((visEnd - visStart + 1)     / TOTAL_MONTHS) * 100}%`,
    }
  }

  const BAR_COLORS: Record<AssignmentBar['status'], { bg: string; color: string }> = {
    ACTIVE:      { bg: '#534AB7',                color: '#CECBF6'                     },
    ENDING_SOON: { bg: '#EF9F27',                color: '#412402'                     },
    ENDED:       { bg: 'rgba(107,97,126,0.15)',  color: 'var(--color-text-3)'         },
  }

  const STATUS_LABELS: Record<AssignmentBar['status'], string> = {
    ACTIVE:      'Aktiv',
    ENDING_SOON: 'Avslutas snart',
    ENDED:       'Avslutad',
  }

  function renderRow(row: ConsultantRow, isLast: boolean) {
    const hasVisibleBar = row.assignments.some(b => getBarPosition(b) !== null)
    return (
      <div
        key={row.employeeId}
        className="flex"
        style={{
          height:       52,
          borderBottom: isLast ? 'none' : '1px solid var(--color-border-subtle)',
        }}
      >
        {/* Consultant info — sticky */}
        <div
          className="bg-bg-card flex items-center gap-2 shrink-0"
          style={{
            width:       200,
            minWidth:    200,
            padding:     '8px 12px',
            borderRight: '1px solid var(--color-border-subtle)',
            position:    'sticky',
            left:        0,
            zIndex:      10,
          }}
        >
          <div
            className="shrink-0 flex items-center justify-center rounded-full bg-purple-bg text-purple-light font-semibold"
            style={{ width: 28, height: 28, fontSize: 10 }}
          >
            {row.initials}
          </div>
          <div className="min-w-0">
            <p className="text-text-1 font-medium truncate" style={{ fontSize: 12 }}>
              {row.employeeName}
            </p>
            {row.jobTitle && (
              <p className="text-text-2 truncate" style={{ fontSize: 10 }}>
                {row.jobTitle}
              </p>
            )}
          </div>
        </div>

        {/* Timeline cell */}
        <div className="flex-1 relative">
          {/* Month background stripes */}
          <div className="absolute inset-0 flex">
            {visibleMonths.map((m, i) => (
              <div
                key={`${m.year}-${m.month}`}
                className="flex-1 h-full"
                style={{
                  background:  isCurrentMonth(m) ? 'rgba(124,58,237,0.04)' : 'transparent',
                  borderRight: i < TOTAL_MONTHS - 1
                    ? '1px solid var(--color-border-subtle)'
                    : 'none',
                }}
              />
            ))}
          </div>

          {/* Available pill */}
          {!hasVisibleBar && (
            <div className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 2 }}>
              <span
                className="text-success"
                style={{
                  background:   'var(--color-success-bg)',
                  border:       '0.5px solid color-mix(in srgb, var(--color-success) 30%, transparent)',
                  borderRadius: 9999,
                  fontSize:     10,
                  fontWeight:   500,
                  padding:      '2px 10px',
                }}
              >
                Tillgänglig
              </span>
            </div>
          )}

          {/* Assignment bars */}
          {row.assignments.map(bar => {
            const pos = getBarPosition(bar)
            if (!pos) return null
            const colors = BAR_COLORS[bar.status]
            return (
              <div
                key={bar.id}
                style={{
                  position:     'absolute',
                  top:          '50%',
                  transform:    'translateY(-50%)',
                  height:       28,
                  left:         pos.left,
                  width:        pos.width,
                  borderRadius: 6,
                  background:   colors.bg,
                  color:        colors.color,
                  padding:      '0 8px',
                  display:      'flex',
                  alignItems:   'center',
                  overflow:     'hidden',
                  fontSize:     10,
                  fontWeight:   500,
                  whiteSpace:   'nowrap',
                  cursor:       'default',
                  zIndex:       2,
                }}
                onMouseEnter={e => setTooltip({ bar, x: e.clientX, y: e.clientY })}
                onMouseMove={e  => setTooltip(t => t ? { ...t, x: e.clientX, y: e.clientY } : null)}
                onMouseLeave={() => setTooltip(null)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                  {bar.clientName}
                </span>
                {bar.status === 'ENDING_SOON' && (
                  <span style={{ marginLeft: 'auto', paddingLeft: 4, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                    <WarningIcon />
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  function renderMonthHeader(label: string) {
    return (
      <div
        className="flex"
        style={{
          height:       40,
          background:   'var(--color-bg-hover)',
          borderBottom: '1px solid var(--color-border-subtle)',
        }}
      >
        <div
          className="flex items-center bg-bg-hover"
          style={{
            width:       200,
            minWidth:    200,
            paddingLeft: 12,
            borderRight: '1px solid var(--color-border-subtle)',
            position:    'sticky',
            left:        0,
            zIndex:      10,
          }}
        >
          <span className="text-xs text-text-3 font-medium">{label}</span>
        </div>
        <div className="flex flex-1">
          {visibleMonths.map((m, i) => {
            const current = isCurrentMonth(m)
            return (
              <div
                key={`${m.year}-${m.month}`}
                className="flex-1 flex flex-col items-center justify-center"
                style={{
                  borderRight: i < TOTAL_MONTHS - 1
                    ? '1px solid var(--color-border-subtle)'
                    : 'none',
                }}
              >
                <span
                  style={{
                    fontSize:   11,
                    fontWeight: current ? 500 : 400,
                    color:      current ? 'var(--color-text-1)' : 'var(--color-text-2)',
                  }}
                >
                  {formatMonthLabel(m)}
                </span>
                {current && (
                  <span
                    style={{
                      display:      'block',
                      width:        4,
                      height:       4,
                      borderRadius: '50%',
                      background:   'var(--color-purple)',
                      marginTop:    2,
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setStartOffset(o => o - 3)}
          className="px-3 py-1.5 rounded-lg bg-bg-card border border-subtle text-xs text-text-2 hover:text-text-1 hover:bg-bg-hover transition-colors"
        >
          ← 3 mån
        </button>
        <span className="text-sm font-medium text-text-1">
          {formatRangeLabel(visibleMonths)}
        </span>
        <button
          onClick={() => setStartOffset(o => o + 3)}
          className="px-3 py-1.5 rounded-lg bg-bg-card border border-subtle text-xs text-text-2 hover:text-text-1 hover:bg-bg-hover transition-colors"
        >
          3 mån →
        </button>
      </div>

      {/* Active consultants */}
      {assignedRows.length > 0 && (
        <div className="border border-subtle rounded-lg overflow-x-auto">
          <div style={{ minWidth: 700 }}>
            {renderMonthHeader('Konsult')}
            {assignedRows.map((row, i) => renderRow(row, i === assignedRows.length - 1))}
          </div>
        </div>
      )}

      {/* Available consultants */}
      {availableRows.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-text-3 px-0.5">Tillgängliga konsulter</p>
          <div className="border border-subtle rounded-lg overflow-x-auto">
            <div style={{ minWidth: 700 }}>
              {renderMonthHeader('Konsult')}
              {availableRows.map((row, i) => renderRow(row, i === availableRows.length - 1))}
            </div>
          </div>
        </div>
      )}

      {rows.length === 0 && (
        <p className="py-12 text-center text-sm text-text-3">Inga uppdrag hittades.</p>
      )}

      {/* Tooltip (fixed, follows cursor) */}
      {tooltip && (
        <div
          style={{
            position:    'fixed',
            top:         tooltip.y - 90,
            left:        tooltip.x + 12,
            background:  'var(--color-bg-card)',
            border:      '1px solid var(--color-border-subtle)',
            borderRadius: 8,
            padding:     '8px 10px',
            fontSize:    11,
            boxShadow:   '0 4px 12px rgba(0,0,0,0.15)',
            zIndex:      9999,
            minWidth:    160,
            pointerEvents: 'none',
            color:       'var(--color-text-1)',
          }}
        >
          <p style={{ fontWeight: 600, marginBottom: 2 }}>{tooltip.bar.clientName}</p>
          <p style={{ color: 'var(--color-text-2)', marginBottom: 6, fontSize: 10 }}>
            {formatDateSv(tooltip.bar.startDate)}
            {' – '}
            {tooltip.bar.endDate ? formatDateSv(tooltip.bar.endDate) : 'pågående'}
          </p>
          <span
            style={{
              fontSize:     10,
              fontWeight:   500,
              padding:      '2px 7px',
              borderRadius: 9999,
              background:   BAR_COLORS[tooltip.bar.status].bg,
              color:        BAR_COLORS[tooltip.bar.status].color,
            }}
          >
            {STATUS_LABELS[tooltip.bar.status]}
          </span>
        </div>
      )}
    </div>
  )
}
