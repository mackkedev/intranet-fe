import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import {
  LineChart, Line, XAxis, YAxis, Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { useVacationSummary } from '@/hooks/useVacations'
import { useEmployees } from '@/hooks/useEmployees'
import { usePlacements } from '@/hooks/usePlacements'
import { SWEDISH_MONTHS } from '@/lib/dateUtils'
import type { AssignmentDto, PlacementViewDto, UnplacedDto } from '@/types'

// ── Helpers ────────────────────────────────────────────────────

function shortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const d = new Date(dateStr + 'T00:00:00')
  return `${d.getDate()} ${SWEDISH_MONTHS[d.getMonth()].toLowerCase()}`
}

function daysAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000)
  if (diff === 0) return 'idag'
  if (diff === 1) return 'igår'
  return `${diff} dagar sedan`
}

function Initials({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const letters = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className={clsx(
      'rounded-full bg-purple-bg border border-purple/30 flex items-center justify-center font-semibold text-purple-light shrink-0',
      size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-8 h-8 text-xs'
    )}>
      {letters}
    </div>
  )
}

// ── Sub-components ─────────────────────────────────────────────

function AlertRow({
  icon, label, count, accent, to,
}: {
  icon:   React.ReactNode
  label:  string
  count:  number
  accent: string
  to:     string
}) {
  return (
    <Link to={to} className="flex items-center justify-between gap-3 group">
      <div className="flex items-center gap-3">
        <div className={clsx('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', accent)}>
          {icon}
        </div>
        <span className="text-sm text-text-2 group-hover:text-text-1 transition-colors">{label}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={clsx('text-sm font-bold tabular-nums', accent.includes('warning') ? 'text-warning' : 'text-danger')}>
          {count}
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-text-3 group-hover:text-text-1 transition-colors">
          <polyline points="9 18 15 12 9 6"/>
        </svg>
      </div>
    </Link>
  )
}

function SectionLabel({ children, to }: { children: React.ReactNode; to?: string }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-text-3">{children}</p>
      {to && (
        <Link to={to} className="text-[11px] text-purple-light hover:underline">Visa alla →</Link>
      )}
    </div>
  )
}

function StatBox({ label, value, accent = 'text-text-1', sub }: {
  label:   string
  value:   number | string
  accent?: string
  sub?:    string
}) {
  return (
    <div className="bg-bg-card border border-subtle rounded-xl px-4 py-3.5">
      <p className={clsx('text-2xl font-bold leading-none tabular-nums', accent)}>{value}</p>
      <p className="text-[11px] text-text-3 mt-1.5">{label}</p>
      {sub && <p className="text-[10px] text-text-3/70 mt-0.5">{sub}</p>}
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function AdminOverviewPage() {
  const { data: summary,    isLoading: summaryLoading    } = useVacationSummary()
  const { data: placements, isLoading: placementsLoading } = usePlacements()
  const { data: employees,  isLoading: employeesLoading  } = useEmployees()

  // Derived data
  const totalEmployees   = employees?.length ?? 0
  const totalPlaced      = placements?.totalPlaced    ?? 0
  const totalUnplaced    = placements?.totalUnplaced  ?? 0
  const totalConsultants = totalPlaced + totalUnplaced
  const placementRate    = totalConsultants > 0 ? Math.round((totalPlaced / totalConsultants) * 100) : 0
  const endingSoonCount  = placements?.endingSoon ?? 0
  const pendingVacations = summary?.pending ?? 0

  const recentHires = useMemo(() => {
    const cutoff = Date.now() - 30 * 86_400_000
    return (employees ?? [])
      .filter(e => new Date(e.createdAt).getTime() > cutoff)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
  }, [employees])

  // Attention items
  const alertItems = [
    pendingVacations > 0 && {
      label:  `${pendingVacations} ledighetsansökning${pendingVacations === 1 ? '' : 'ar'} väntar på svar`,
      count:  pendingVacations,
      accent: 'bg-warning-bg text-warning',
      to:     '/admin/vacations?status=PENDING',
      icon:   <IconCalendar />,
    },
    totalUnplaced > 0 && {
      label:  `${totalUnplaced} konsult${totalUnplaced === 1 ? '' : 'er'} utan aktivt uppdrag`,
      count:  totalUnplaced,
      accent: 'bg-danger-bg text-danger',
      to:     '/admin/placements?filter=unplaced',
      icon:   <IconUser />,
    },
    endingSoonCount > 0 && {
      label:  `${endingSoonCount} uppdrag löper ut inom 30 dagar`,
      count:  endingSoonCount,
      accent: 'bg-warning-bg text-warning',
      to:     '/admin/placements?filter=ending',
      icon:   <IconClock />,
    },
  ].filter(Boolean) as Array<{ label: string; count: number; accent: string; to: string; icon: React.ReactNode }>

  const allClear = !summaryLoading && !placementsLoading && alertItems.length === 0

  const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } }
  const fadeUp  = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

  return (
    <motion.div
      className="max-w-4xl space-y-7"
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      {/* Header */}
      <motion.div variants={fadeUp} className="flex items-end justify-between">
        <h1 className="text-xl font-semibold text-text-1">Adminöversikt</h1>
        <p className="text-xs text-text-3">
          {new Date().toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      </motion.div>

      {/* Attention queue */}
      {(summaryLoading || placementsLoading) ? null : allClear ? (
        <motion.div variants={fadeUp} className="flex items-center gap-3 bg-success-bg border border-success/20 rounded-xl px-5 py-3.5">
          <span className="text-success">✓</span>
          <p className="text-sm text-success">Allt ser bra ut — inga åtgärder behövs just nu.</p>
        </motion.div>
      ) : alertItems.length > 0 && (
        <motion.div variants={fadeUp} className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-subtle flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-warning animate-pulse" />
            <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3">
              Behöver din uppmärksamhet
            </p>
          </div>
          <div className="px-5 py-3 divide-y divide-subtle">
            {alertItems.map((item, i) => (
              <div key={i} className={clsx('py-3 first:pt-2 last:pb-2')}>
                <AlertRow {...item} />
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Key stats */}
      <motion.div variants={fadeUp}>
        <SectionLabel>Personal &amp; beläggning</SectionLabel>
        <div className="grid grid-cols-4 gap-3">
          <StatBox
            label="Totalt anställda"
            value={employeesLoading ? '…' : totalEmployees}
          />
          <StatBox
            label="Placerade konsulter"
            value={placementsLoading ? '…' : totalPlaced}
            accent="text-success"
          />
          <StatBox
            label="Oplacerade"
            value={placementsLoading ? '…' : totalUnplaced}
            accent={totalUnplaced > 0 ? 'text-danger' : 'text-text-1'}
          />
          <StatBox
            label="Aktiva kunder"
            value={placementsLoading ? '…' : (placements?.totalActiveClients ?? 0)}
            accent="text-purple-light"
          />
        </div>

        {/* Utilization bar */}
        {!placementsLoading && totalConsultants > 0 && (
          <div className="mt-3 bg-bg-card border border-subtle rounded-xl px-5 py-4">
            <div className="flex items-center justify-between mb-2.5">
              <p className="text-[11px] text-text-3 uppercase tracking-wider font-semibold">Beläggningsgrad</p>
              <p className="text-sm font-bold text-text-1 tabular-nums">{placementRate}%</p>
            </div>
            <div className="w-full h-1.5 bg-bg-hover rounded-full overflow-hidden">
              <motion.div
                className={clsx('h-full rounded-full', placementRate >= 80 ? 'bg-success' : placementRate >= 50 ? 'bg-warning' : 'bg-danger')}
                initial={{ width: 0 }}
                animate={{ width: `${placementRate}%` }}
                transition={{ duration: 0.8, ease: 'easeOut', delay: 0.3 }}
              />
            </div>
            <p className="text-[10px] text-text-3 mt-1.5">{totalPlaced} av {totalConsultants} konsulter har aktivt uppdrag</p>
          </div>
        )}
      </motion.div>

      {/* Revenue forecast */}
      <motion.div variants={fadeUp}>
        <RevenueForecastCard placements={placements} />
      </motion.div>

      {/* Recent hires */}
      {(recentHires.length > 0 || employeesLoading) && (
        <motion.div variants={fadeUp}>
          <SectionLabel to="/admin/employees">Nyanställda (senaste 30 dagarna)</SectionLabel>
          {employeesLoading ? (
            <Skeleton lines={2} />
          ) : (
            <div className="flex gap-3 flex-wrap">
              {recentHires.map(e => {
                const name = e.profile
                  ? `${e.profile.firstName} ${e.profile.lastName}`
                  : e.email
                return (
                  <Link
                    key={e.id}
                    to={`/admin/employees/${e.id}`}
                    className="flex items-center gap-2.5 bg-bg-card border border-subtle rounded-xl px-3.5 py-2.5 hover:bg-bg-hover transition-colors"
                  >
                    <Initials name={name} size="md" />
                    <div>
                      <p className="text-[12px] font-medium text-text-1">{name}</p>
                      <p className="text-[10px] text-text-3">{daysAgo(e.createdAt)}</p>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </motion.div>
      )}

    </motion.div>
  )
}

// ── Revenue forecast ───────────────────────────────────────────

type Period = '3' | '6' | '12'

interface MonthData {
  label:       string
  revenue:     number
  endingCount: number
}

function buildMonthlyData(placements: PlacementViewDto | undefined, months: number): MonthData[] {
  if (!placements) return []
  const assignments = placements.clientGroups
    .flatMap(g => g.assignments)
    .filter(a => a.status === 'ACTIVE' || a.status === 'ENDING_SOON')

  const now = new Date()
  return Array.from({ length: months }, (_, i) => {
    const date       = new Date(now.getFullYear(), now.getMonth() + i, 1)
    const monthStart = date
    const monthEnd   = new Date(now.getFullYear(), now.getMonth() + i + 1, 0)

    let revenue = 0
    let endingCount = 0

    for (const a of assignments) {
      if (!a.hourlyRate) continue
      if (a.endDate) {
        const end = new Date(a.endDate + 'T00:00:00')
        if (end < monthStart) continue
        if (end <= monthEnd) endingCount++
      }
      revenue += a.hourlyRate * 8 * 21
    }

    return {
      label: date.toLocaleDateString('sv-SE', { month: 'short' }) + ' ' + date.getFullYear(),
      revenue,
      endingCount,
    }
  })
}

function ForecastTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload as MonthData
  return (
    <div className="bg-bg-card border border-subtle rounded-lg px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-text-1 mb-1">{d.label}</p>
      <p className="text-success">{d.revenue.toLocaleString('sv-SE')} kr</p>
      {d.endingCount > 0 && (
        <p className="text-warning mt-0.5">{d.endingCount} kontrakt avslutas</p>
      )}
    </div>
  )
}

function RevenueForecastCard({ placements }: { placements: PlacementViewDto | undefined }) {
  const [period, setPeriod] = useState<Period>('3')
  const periodNum = parseInt(period)

  const monthData = useMemo(
    () => buildMonthlyData(placements, periodNum),
    [placements, periodNum],
  )

  const totalRevenue = monthData.reduce((s, m) => s + m.revenue, 0)

  const { endingAssignments } = useMemo(() => {
    if (!placements) return { endingAssignments: [] }
    const now       = new Date()
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + periodNum, 0)
    const ending = placements.clientGroups
      .flatMap(g => g.assignments)
      .filter(a => (a.status === 'ACTIVE' || a.status === 'ENDING_SOON') && a.endDate)
      .filter(a => {
        const end = new Date(a.endDate! + 'T00:00:00')
        return end >= now && end <= periodEnd
      })
    return { endingAssignments: ending }
  }, [placements, periodNum])

  const totalTapp    = endingAssignments.reduce((s, a) => s + (a.hourlyRate ?? 0) * 8 * 21, 0)
  const endingCount  = endingAssignments.length

  const activeCount = useMemo(() =>
    (placements?.clientGroups ?? [])
      .flatMap(g => g.assignments)
      .filter(a => a.status === 'ACTIVE' || a.status === 'ENDING_SOON')
      .length,
    [placements],
  )

  const fmt = (v: number) => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`
    if (v >= 1_000)     return `${Math.round(v / 1_000)}k`
    return String(v)
  }

  return (
    <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-subtle flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3">Intäktsprognos</p>
        <div className="flex gap-1">
          {(['3', '6', '12'] as Period[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={clsx(
                'px-2.5 py-1 text-xs rounded-md font-medium transition-colors',
                period === p ? 'bg-purple-bg text-purple-light' : 'text-text-3 hover:text-text-1',
              )}
            >
              {p}M
            </button>
          ))}
        </div>
      </div>

      {/* Stat boxes */}
      <div className="grid grid-cols-4 divide-x divide-subtle border-b border-subtle">
        <div className="px-5 py-4">
          <p className="text-xl font-bold text-purple-light tabular-nums">{fmt(monthData[0]?.revenue ?? 0)} kr</p>
          <p className="text-[11px] text-text-3 mt-1">Prognos nuvarande månad</p>
          <p className="text-[10px] text-text-3/60 mt-0.5">{new Date().toLocaleDateString('sv-SE', { month: 'long' })}</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xl font-bold text-text-1 tabular-nums">{fmt(totalRevenue)} kr</p>
          <p className="text-[11px] text-text-3 mt-1">Estimerad intäkt</p>
          <p className="text-[10px] text-text-3/60 mt-0.5">inom {period} månader</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xl font-bold text-warning tabular-nums">{fmt(totalTapp)} kr</p>
          <p className="text-[11px] text-text-3 mt-1">Tapp inom perioden</p>
          <p className="text-[10px] text-text-3/60 mt-0.5">{endingCount} kontrakt avslutas</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-xl font-bold text-success tabular-nums">{activeCount}</p>
          <p className="text-[11px] text-text-3 mt-1">Aktiva kontrakt</p>
          <p className="text-[10px] text-text-3/60 mt-0.5">inom perioden</p>
        </div>
      </div>

      {/* Chart */}
      <div className="px-4 pt-4 pb-3">
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={monthData} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={fmt}
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={42}
            />
            <Tooltip content={<ForecastTooltip />} cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 2' }} />
            <Line
              type="monotone"
              dataKey="revenue"
              stroke="#22c55e"
              strokeWidth={2}
              dot={(props: any) => {
                const { cx, cy, payload, index } = props
                if (cx == null || cy == null) return <g key={index} />
                const color = (payload as MonthData).endingCount > 0 ? '#f59e0b' : '#22c55e'
                return <circle key={index} cx={cx} cy={cy} r={4} fill={color} stroke={color} strokeWidth={0} />
              }}
              activeDot={{ r: 5, fill: '#22c55e' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

// ── Skeleton ───────────────────────────────────────────────────

function Skeleton({ lines }: { lines: number }) {
  return (
    <div className="py-2 space-y-3">
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 animate-pulse">
          <div className="w-7 h-7 rounded-full bg-bg-hover shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="h-3 bg-bg-hover rounded w-2/3" />
            <div className="h-2.5 bg-bg-hover rounded w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Icons ──────────────────────────────────────────────────────

function IconCalendar() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  )
}

function IconUser() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
    </svg>
  )
}

function IconClock() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
    </svg>
  )
}
