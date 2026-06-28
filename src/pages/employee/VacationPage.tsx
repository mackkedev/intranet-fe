import { useState } from 'react'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import { useMyVacations } from '@/hooks/useVacations'
import { Button, EmptyState } from '@/components/ui'
import { RequestVacationModal } from '@/components/vacation/RequestVacationModal'
import { CancelVacationConfirmModal } from '@/components/vacation/CancelVacationConfirmModal'
import { formatDateRange } from '@/lib/dateUtils'
import type { VacationDto } from '@/types'

// ── Constants ──────────────────────────────────────────────────

const TOTAL_DAYS = 25
const RING_R     = 72
const RING_CIRC  = 2 * Math.PI * RING_R   // ≈ 452.4

// ── Helpers ────────────────────────────────────────────────────

function calcStats(vacations: VacationDto[] | undefined) {
  const year = new Date().getFullYear()
  const all  = vacations ?? []
  const used = all
    .filter(v => v.status === 'APPROVED' && new Date(v.startDate).getFullYear() === year)
    .reduce((s, v) => s + v.daysCount, 0)
  const pending = all
    .filter(v => v.status === 'PENDING')
    .reduce((s, v) => s + v.daysCount, 0)
  const remaining = Math.max(0, TOTAL_DAYS - used)
  return { used, pending, remaining }
}

// ── Ring ───────────────────────────────────────────────────────

function VacationRing({ remaining }: { remaining: number }) {
  const ratio  = Math.min(remaining / TOTAL_DAYS, 1)
  const offset = RING_CIRC * (1 - ratio)

  return (
    <svg
      viewBox="0 0 200 200"
      className="w-full max-w-[200px]"
      aria-hidden
    >
      {/* Track */}
      <circle
        cx="100" cy="100" r={RING_R}
        fill="none"
        stroke="currentColor"
        strokeWidth="10"
        className="text-bg-hover"
      />
      {/* Glow filter */}
      <defs>
        <filter id="ring-glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      {/* Progress arc */}
      <motion.circle
        cx="100" cy="100" r={RING_R}
        fill="none"
        stroke="#9d5ff5"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={RING_CIRC}
        initial={{ strokeDashoffset: RING_CIRC }}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: 1.1, ease: 'easeOut', delay: 0.2 }}
        style={{ transformOrigin: '100px 100px', transform: 'rotate(-90deg)' }}
        filter="url(#ring-glow)"
      />
      {/* Center: number */}
      <text
        x="100" y="88"
        textAnchor="middle"
        fill="var(--color-text-1)"
        fontSize="42"
        fontWeight="700"
        fontFamily="DM Sans, sans-serif"
        letterSpacing="-1"
      >
        {remaining}
      </text>
      {/* Center: label */}
      <text
        x="100" y="110"
        textAnchor="middle"
        fill="var(--color-text-3)"
        fontSize="12"
        fontFamily="DM Sans, sans-serif"
      >
        dagar kvar
      </text>
      <text
        x="100" y="126"
        textAnchor="middle"
        fill="var(--color-text-3)"
        fontSize="11"
        fontFamily="DM Sans, sans-serif"
      >
        av {TOTAL_DAYS}
      </text>
    </svg>
  )
}

// ── Status badge ───────────────────────────────────────────────

function StatusPill({ status }: { status: VacationDto['status'] }) {
  if (status === 'PENDING')  return (
    <span className="flex items-center gap-1.5 text-[11px] font-medium text-warning">
      <span className="w-1.5 h-1.5 rounded-full bg-warning" />Väntar
    </span>
  )
  if (status === 'APPROVED') return (
    <span className="flex items-center gap-1.5 text-[11px] font-medium text-success">
      <span className="w-1.5 h-1.5 rounded-full bg-success" />Godkänd
    </span>
  )
  return (
    <span className="flex items-center gap-1.5 text-[11px] font-medium text-text-3">
      <span className="w-1.5 h-1.5 rounded-full bg-text-3" />Avvisad
    </span>
  )
}

// ── Request card ───────────────────────────────────────────────

function VacationCard({
  v,
  onCancel,
}: {
  v:        VacationDto
  onCancel: (v: VacationDto) => void
}) {
  const borderColor =
    v.status === 'APPROVED' ? 'border-l-success/60'
    : v.status === 'PENDING'  ? 'border-l-warning/60'
    : 'border-l-text-3/30'

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx(
        'bg-bg-card border border-subtle border-l-2 rounded-xl px-5 py-4 flex items-start justify-between gap-4',
        borderColor
      )}
    >
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-semibold text-text-1">
          {formatDateRange(v.startDate, v.endDate)}
        </p>
        <p className="text-xs text-text-3">
          {v.daysCount} arbetsdag{v.daysCount !== 1 ? 'ar' : ''}
        </p>
        {v.status === 'APPROVED' && v.reviewedBy && (
          <p className="text-[11px] text-text-3">Godkänd av {v.reviewedBy}</p>
        )}
        {v.status === 'REJECTED' && (
          <div className="space-y-0.5 pt-0.5">
            {v.reviewedBy     && <p className="text-[11px] text-text-3">Avvisad av {v.reviewedBy}</p>}
            {v.rejectionReason && <p className="text-[11px] text-danger/70 italic">"{v.rejectionReason}"</p>}
          </div>
        )}
      </div>

      <div className="flex flex-col items-end gap-2.5 shrink-0">
        <StatusPill status={v.status} />
        {v.status === 'PENDING' && (
          <button
            onClick={() => onCancel(v)}
            className="text-[11px] text-text-3 hover:text-danger transition-colors border border-subtle hover:border-danger/40 px-2.5 py-1 rounded-lg"
          >
            Avbryt
          </button>
        )}
      </div>
    </motion.div>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function VacationPage() {
  const [requestOpen,  setRequestOpen]  = useState(false)
  const [cancelTarget, setCancelTarget] = useState<VacationDto | null>(null)

  const { data: vacations, isLoading } = useMyVacations()

  const { used, pending, remaining } = calcStats(vacations)
  const year = new Date().getFullYear()

  const sorted = [...(vacations ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

  return (
    <>
      <div className="max-w-2xl space-y-8">

        {/* ── Balance hero ── */}
        <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <div className="flex items-center gap-8 px-8 py-7">

            {/* Ring */}
            <div className="shrink-0 w-[160px]">
              {isLoading
                ? <div className="w-[160px] h-[160px] rounded-full bg-bg-hover animate-pulse" />
                : <VacationRing remaining={remaining} />
              }
            </div>

            {/* Stats */}
            <div className="flex-1 min-w-0 space-y-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-text-3 mb-1">
                  Semesterdagar {year}
                </p>
                <p className="text-sm text-text-2">
                  Du har{' '}
                  <span className="text-text-1 font-semibold">{isLoading ? '—' : remaining} dagar</span>{' '}
                  kvar av dina {TOTAL_DAYS} semesterdagar.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Stat label="Använda" value={isLoading ? '—' : String(used)} color="text-text-2" />
                <Stat label="Väntar på svar" value={isLoading ? '—' : String(pending)} color="text-warning" />
              </div>

              <Button onClick={() => setRequestOpen(true)} className="w-full justify-center">
                Ansök om semester
              </Button>
            </div>
          </div>
        </div>

        {/* ── Requests list ── */}
        <div className="space-y-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-widest text-text-3 px-0.5">
            Ansökningar
          </h2>

          {isLoading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => (
                <div key={i} className="bg-bg-card border border-subtle rounded-xl px-5 py-4 animate-pulse space-y-2">
                  <div className="h-4 w-48 bg-bg-hover rounded" />
                  <div className="h-3 w-24 bg-bg-hover rounded" />
                </div>
              ))}
            </div>
          ) : !sorted.length ? (
            <EmptyState
              title="Inga ansökningar ännu"
              description="Skicka din första semesteransökan."
              action={<Button onClick={() => setRequestOpen(true)}>Ansök om semester</Button>}
            />
          ) : (
            <div className="space-y-2.5">
              {sorted.map(v => (
                <VacationCard key={v.id} v={v} onCancel={setCancelTarget} />
              ))}
            </div>
          )}
        </div>
      </div>

      {requestOpen  && <RequestVacationModal onClose={() => setRequestOpen(false)} />}
      {cancelTarget && (
        <CancelVacationConfirmModal
          vacation={cancelTarget}
          onClose={() => setCancelTarget(null)}
        />
      )}
    </>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-bg border border-subtle rounded-lg px-3.5 py-3">
      <p className="text-[10px] text-text-3 uppercase tracking-wider mb-1">{label}</p>
      <p className={clsx('text-xl font-bold leading-none', color)}>{value}</p>
    </div>
  )
}
