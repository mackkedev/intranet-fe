import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, startOfMonth, endOfMonth, getDaysInMonth, getDay } from 'date-fns'
import { sv } from 'date-fns/locale'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import { useAuth } from '@/context/AuthContext'
import { Spinner } from '@/components/ui'
import { useNewsFeed } from '@/hooks/useNews'
import { useEvents } from '@/hooks/useEvents'
import { useTimeReport } from '@/hooks/useTimeReport'
import { useHolidays } from '@/hooks/useHolidays'
import { useReadNews } from '@/context/ReadNewsContext'
import { formatMonthYear } from '@/lib/dateUtils'

// ── Helpers ────────────────────────────────────────────────────

function greeting(): string {
  const h = new Date().getHours()
  if (h >= 5  && h < 12) return 'God morgon'
  if (h >= 12 && h < 18) return 'God eftermiddag'
  return 'God kväll'
}

function fmt(h: number) {
  return Number.isInteger(h) ? `${h}.0` : String(h)
}


const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
}
const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
}

// ── Stat chip ─────────────────────────────────────────────────

interface StatChipProps {
  icon: React.ReactNode
  value: React.ReactNode
  label: string
  accent?: boolean
}

function StatChip({ icon, value, label, accent = false }: StatChipProps) {
  return (
    <div className={clsx(
      'rounded-xl border px-4 py-3.5 flex items-center gap-3.5',
      accent ? 'bg-purple-bg border-purple/30' : 'bg-bg-card border-subtle'
    )}>
      <div className={clsx(
        'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
        accent ? 'bg-purple/20' : 'bg-bg-hover'
      )}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-text-1 leading-none">{value}</p>
        <p className="text-[11px] text-text-3 mt-1 leading-none">{label}</p>
      </div>
    </div>
  )
}

// ── Time report card ──────────────────────────────────────────

function TimeReportCard({ year, month }: { year: number; month: number }) {
  const navigate  = useNavigate()
  const { data: report, isLoading } = useTimeReport(year, month)
  const { data: holidays }          = useHolidays(year)

  const totalHours = (report?.entries ?? []).reduce((s, e) => s + e.hours, 0)
  const isLocked   = report?.status === 'LOCKED'

  const estimatedHours = useMemo(() => {
    const holidaySet = new Set((holidays ?? []).map(h => h.date))
    const days = getDaysInMonth(new Date(year, month - 1))
    let count = 0
    for (let d = 1; d <= days; d++) {
      const date = new Date(year, month - 1, d)
      const dow  = getDay(date)
      if (dow !== 0 && dow !== 6) {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
        if (!holidaySet.has(dateStr)) count++
      }
    }
    return count * 8
  }, [year, month, holidays])

  const pct = Math.min(totalHours / estimatedHours, 1)
  const monthLabel     = formatMonthYear(year, month)

  const barColor = isLocked
    ? 'bg-success'
    : pct < 0.25
      ? 'bg-purple-light'
      : pct < 0.8
        ? 'bg-warning'
        : 'bg-success'

  return (
    <div
      onClick={() => !isLocked && navigate('/time-report')}
      className={clsx(
        'rounded-xl border p-5 transition-colors',
        isLocked
          ? 'bg-success-bg border-success/20 cursor-default'
          : 'bg-bg-card border-subtle hover:border-mild cursor-pointer group'
      )}
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3 mb-1.5">
            Tidrapport · {monthLabel}
          </p>
          {isLoading ? (
            <div className="h-7 w-28 bg-bg-hover rounded animate-pulse" />
          ) : (
            <p className={clsx('text-2xl font-semibold leading-none', isLocked ? 'text-success' : 'text-text-1')}>
              {fmt(totalHours)}
              <span className="text-base font-normal text-text-3 ml-1">h</span>
            </p>
          )}
        </div>

        <div className={clsx(
          'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
          isLocked ? 'bg-success/15' : 'bg-purple-bg'
        )}>
          {isLocked ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-success">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-purple-light">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
          )}
        </div>
      </div>

      {!isLoading && (
        <>
          <div className="h-1 bg-bg-hover rounded-full overflow-hidden mb-2.5">
            <div
              className={clsx('h-full rounded-full transition-all duration-700', barColor)}
              style={{ width: `${pct * 100}%` }}
            />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-[11px] text-text-3">
              {isLocked
                ? 'Klarmarkerad — inga fler ändringar'
                : totalHours > 0
                  ? `${fmt(totalHours)}h av ca ${estimatedHours}h`
                  : 'Ingen tid rapporterad ännu'
              }
            </p>
            {!isLocked && (
              <span className="text-[11px] text-purple-light group-hover:underline shrink-0">
                {totalHours > 0 ? 'Fortsätt →' : 'Börja rapportera →'}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function DashboardPage() {
  const { employee } = useAuth()
  const navigate     = useNavigate()
  const now          = new Date()
  const firstName    = employee?.profile?.firstName ?? ''

  const year  = now.getFullYear()
  const month = now.getMonth() + 1
  const today      = format(now, 'yyyy-MM-dd')
  const monthStart = format(startOfMonth(now), 'yyyy-MM-dd')
  const monthEnd   = format(endOfMonth(now), 'yyyy-MM-dd')
  const tomorrow   = format(new Date(now.getTime() + 86_400_000), 'yyyy-MM-dd')

  const { data: newsData,  isLoading: newsLoading  } = useNewsFeed(0, 10)
  const { data: events,    isLoading: eventsLoading } = useEvents(monthStart, monthEnd)
  const { data: report }                              = useTimeReport(year, month)
  const { isRead }                                    = useReadNews()

  const allNews        = newsData?.content ?? []
  const featuredPost   = allNews[0] ?? null
  const secondaryNews  = allNews.slice(1, 4)
  const upcomingEvents = (events ?? []).filter(e => e.eventDate >= today).slice(0, 5)

  const unreadCount  = allNews.filter(p => !isRead(p.id)).length
  const totalHours   = (report?.entries ?? []).reduce((s, e) => s + e.hours, 0)
  const hasTimeReport = employee?.features?.timeReport !== false

  const dateLabel = format(now, "EEEE 'den' d MMMM", { locale: sv })

  return (
    <motion.div
      className="max-w-4xl space-y-6"
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      {/* ── Hero ─────────────────────────────────────────────── */}
      <motion.div variants={fadeUp} className="relative pt-1">
        <div className="absolute -top-16 -left-16 w-80 h-80 rounded-full pointer-events-none"
             style={{ background: 'radial-gradient(circle, rgba(124,58,237,0.08) 0%, transparent 70%)' }} />
        <div className="relative">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3 mb-2 capitalize">
            {dateLabel}
          </p>
          <h1 className="text-[2rem] font-semibold text-text-1 tracking-tight">
            {greeting()}{firstName ? `, ${firstName}` : ''}.
          </h1>
        </div>
      </motion.div>

      {/* ── Stats strip ──────────────────────────────────────── */}
      <motion.div
        variants={fadeUp}
        className={clsx('grid gap-3', hasTimeReport ? 'grid-cols-3' : 'grid-cols-2')}
      >
        {hasTimeReport && (
          <StatChip
            accent
            value={`${fmt(totalHours)}h`}
            label={`Rapporterat ${format(now, 'MMMM', { locale: sv })}`}
            icon={
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-purple-light)" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            }
          />
        )}
        <StatChip
          value={unreadCount > 0 ? unreadCount : '–'}
          label="Olästa nyheter"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-2)" strokeWidth="2" strokeLinecap="round">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
              <polyline points="22,6 12,13 2,6"/>
            </svg>
          }
        />
        <StatChip
          value={upcomingEvents.length > 0 ? upcomingEvents.length : '–'}
          label="Kommande evenemang"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-2)" strokeWidth="2" strokeLinecap="round">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
              <line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/>
              <line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          }
        />
      </motion.div>

      {/* ── Time report ──────────────────────────────────────── */}
      {hasTimeReport && (
        <motion.div variants={fadeUp}>
          <TimeReportCard year={year} month={month} />
        </motion.div>
      )}

      {/* ── News + Events ─────────────────────────────────────── */}
      <motion.div variants={fadeUp} className="grid grid-cols-[1fr_288px] gap-5">

        {/* News */}
        <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-subtle flex items-center justify-between">
            <p className="section-label">Senaste nyheter</p>
            <button onClick={() => navigate('/news')} className="text-[11px] text-purple-light hover:underline">
              Visa alla →
            </button>
          </div>

          {newsLoading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : !allNews.length ? (
            <p className="text-sm text-text-3 px-5 py-6">Inga nyheter ännu.</p>
          ) : (
            <>
              {/* Featured post */}
              {featuredPost && (
                <button
                  onClick={() => navigate(`/news/${featuredPost.id}`)}
                  className="w-full text-left px-5 py-4 hover:bg-bg-hover transition-colors group border-b border-subtle"
                >
                  <div className="flex items-start gap-3">
                    {!isRead(featuredPost.id) && (
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-light shrink-0 mt-[7px]" />
                    )}
                    <div className={clsx('min-w-0 flex-1', isRead(featuredPost.id) && 'pl-[18px]')}>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-purple-light mb-1.5">
                        Senast publicerad
                      </p>
                      <p className="text-sm font-medium text-text-1 group-hover:text-purple-light transition-colors line-clamp-2 leading-snug">
                        {featuredPost.title}
                      </p>
                      <p className="text-[11px] text-text-3 mt-1.5">
                        {featuredPost.authorName} · {format(new Date(featuredPost.publishedAt ?? featuredPost.createdAt), 'd MMM yyyy', { locale: sv })}
                      </p>
                    </div>
                  </div>
                </button>
              )}

              {/* Remaining posts */}
              <ul className="divide-y divide-subtle">
                {secondaryNews.map(post => (
                  <li key={post.id}>
                    <button
                      onClick={() => navigate(`/news/${post.id}`)}
                      className="w-full text-left px-5 py-3 hover:bg-bg-hover transition-colors group flex items-start gap-3"
                    >
                      {!isRead(post.id) && (
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-light shrink-0 mt-1.5" />
                      )}
                      <div className={clsx('min-w-0', isRead(post.id) && 'pl-[18px]')}>
                        <p className="text-sm text-text-1 group-hover:text-purple-light transition-colors line-clamp-1">
                          {post.title}
                        </p>
                        <p className="text-[11px] text-text-3 mt-0.5">
                          {post.authorName} · {format(new Date(post.publishedAt ?? post.createdAt), 'd MMM', { locale: sv })}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Events */}
        <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-subtle flex items-center justify-between">
            <p className="section-label">Evenemang</p>
            <button onClick={() => navigate('/events')} className="text-[11px] text-purple-light hover:underline">
              Visa alla →
            </button>
          </div>

          {eventsLoading ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : !upcomingEvents.length ? (
            <div className="px-5 py-8 text-center">
              <p className="text-sm text-text-3">Inga kommande evenemang.</p>
            </div>
          ) : (
            <ul className="divide-y divide-subtle">
              {upcomingEvents.map(event => {
                const d       = new Date(event.eventDate.slice(0, 10) + 'T00:00:00')
                const isToday = event.eventDate === today
                const isTomorrow = event.eventDate === tomorrow

                return (
                  <li key={event.id} className="px-4 py-3.5 hover:bg-bg-hover transition-colors flex items-start gap-3">
                    {/* Date chip */}
                    <div className="shrink-0 text-center w-9 rounded-md border border-purple/25 overflow-hidden">
                      <div className="py-0.5 bg-purple">
                        <p className="text-[8px] font-bold uppercase leading-none text-white">
                          {format(d, 'MMM', { locale: sv })}
                        </p>
                      </div>
                      <div className="py-1.5 bg-bg">
                        <p className="text-sm font-bold leading-none text-text-1">
                          {format(d, 'd')}
                        </p>
                      </div>
                    </div>

                    <div className="min-w-0 pt-0.5">
                      {isToday && (
                        <p className="text-[10px] font-bold text-purple-light uppercase tracking-wider mb-0.5">Idag</p>
                      )}
                      {isTomorrow && !isToday && (
                        <p className="text-[10px] font-bold text-warning uppercase tracking-wider mb-0.5">Imorgon</p>
                      )}
                      <p className="text-sm text-text-1 line-clamp-1 leading-snug">{event.title}</p>
                      {event.location && (
                        <p className="text-[11px] text-text-3 mt-0.5 flex items-center gap-1 truncate">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                            <circle cx="12" cy="10" r="3"/>
                          </svg>
                          <span className="truncate">{event.location}</span>
                        </p>
                      )}
                      {!event.allDay && event.startTime && (
                        <p className="text-[11px] text-text-3 mt-0.5 flex items-center gap-1">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                          </svg>
                          {event.startTime}{event.endTime ? ` – ${event.endTime}` : ''}
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

      </motion.div>
    </motion.div>
  )
}
