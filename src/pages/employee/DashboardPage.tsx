import { useNavigate } from 'react-router-dom'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { sv } from 'date-fns/locale'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import { useAuth } from '@/context/AuthContext'
import { Spinner } from '@/components/ui'
import { useNewsFeed } from '@/hooks/useNews'
import { useEvents } from '@/hooks/useEvents'
import { useTimeReport } from '@/hooks/useTimeReport'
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
  hidden: { opacity: 0, y: 10 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.28 } },
}

// ── Time report widget ────────────────────────────────────────

function TimeReportWidget({ year, month }: { year: number; month: number }) {
  const navigate = useNavigate()
  const { data: report, isLoading } = useTimeReport(year, month)

  const monthLabel = formatMonthYear(year, month)
  const isLocked   = report?.status === 'LOCKED'
  const totalHours = (report?.entries ?? []).reduce((s, e) => s + e.hours, 0)
  const hasEntries = totalHours > 0

  return (
    <div
      onClick={() => !isLocked && navigate('/time-report')}
      className={clsx(
        'rounded-xl border px-6 py-5 flex items-center justify-between gap-6 transition-colors',
        isLocked
          ? 'bg-success-bg border-success/25 cursor-default'
          : 'bg-bg-card border-subtle hover:border-mild cursor-pointer group'
      )}
    >
      <div className="flex items-center gap-5">
        {/* Icon */}
        <div className={clsx(
          'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
          isLocked ? 'bg-success/15' : hasEntries ? 'bg-warning-bg' : 'bg-purple-bg'
        )}>
          {isLoading ? (
            <Spinner size="sm" />
          ) : isLocked ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-success">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={hasEntries ? 'text-warning' : 'text-purple-light'}>
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
          )}
        </div>

        {/* Text */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3 mb-0.5">
            Tidrapport · {monthLabel}
          </p>
          {isLoading ? (
            <div className="h-4 w-40 bg-bg-hover rounded animate-pulse" />
          ) : isLocked ? (
            <p className="text-sm font-medium text-success">
              Klarmarkerad — {fmt(totalHours)}h rapporterade
            </p>
          ) : hasEntries ? (
            <p className="text-sm font-medium text-text-1">
              {fmt(totalHours)}h rapporterade — fortsätt fylla i
            </p>
          ) : (
            <p className="text-sm font-medium text-text-1">
              Ingen tid rapporterad ännu
            </p>
          )}
        </div>
      </div>

      {/* CTA */}
      {!isLocked && !isLoading && (
        <span className="text-xs font-medium text-purple-light group-hover:underline shrink-0">
          {hasEntries ? 'Fortsätt →' : 'Börja rapportera →'}
        </span>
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

  const { data: newsData,  isLoading: newsLoading  } = useNewsFeed(0, 10)
  const { data: events,    isLoading: eventsLoading } = useEvents(monthStart, monthEnd)
  const { isRead } = useReadNews()

  const news           = (newsData?.content ?? []).slice(0, 4)
  const upcomingEvents = (events ?? [])
    .filter(e => e.eventDate >= today)
    .slice(0, 4)

  return (
    <motion.div
      className="max-w-4xl space-y-7"
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      {/* Greeting */}
      <motion.div variants={fadeUp}>
        <h1 className="text-2xl font-semibold text-text-1">
          {greeting()}{firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="text-sm text-text-3 mt-1 capitalize">
          {format(now, 'EEEE d MMMM', { locale: sv })}
        </p>
      </motion.div>

      {/* Time report widget */}
      <motion.div variants={fadeUp}>
        <TimeReportWidget year={year} month={month} />
      </motion.div>

      {/* News + Events */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 gap-5">

        {/* Latest news */}
        <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-subtle flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3">Senaste nyheter</p>
            <button
              onClick={() => navigate('/news')}
              className="text-[11px] text-purple-light hover:underline"
            >
              Visa alla →
            </button>
          </div>

          {newsLoading ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : !news.length ? (
            <p className="text-sm text-text-3 px-5 py-6">Inga nyheter ännu.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {news.map(post => {
                const unread = !isRead(post.id)
                return (
                  <li key={post.id}>
                    <button
                      onClick={() => navigate(`/news/${post.id}`)}
                      className="w-full text-left px-5 py-3 hover:bg-bg-hover transition-colors group flex items-start gap-3"
                    >
                      {unread && (
                        <span className="w-1.5 h-1.5 rounded-full bg-purple-light shrink-0 mt-1.5" />
                      )}
                      <div className={clsx('min-w-0', !unread && 'pl-[18px]')}>
                        <p className="text-sm text-text-1 group-hover:text-purple-light transition-colors line-clamp-1">
                          {post.title}
                        </p>
                        <p className="text-[11px] text-text-3 mt-0.5">
                          {post.authorName} · {format(new Date(post.publishedAt ?? post.createdAt), 'd MMM', { locale: sv })}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Upcoming events */}
        <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-subtle flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-text-3">Kommande evenemang</p>
            <button
              onClick={() => navigate('/events')}
              className="text-[11px] text-purple-light hover:underline"
            >
              Visa alla →
            </button>
          </div>

          {eventsLoading ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : !upcomingEvents.length ? (
            <p className="text-sm text-text-3 px-5 py-6">Inga kommande evenemang.</p>
          ) : (
            <ul className="divide-y divide-subtle">
              {upcomingEvents.map(event => {
                const d = new Date(event.eventDate.slice(0, 10) + 'T00:00:00')
                const isToday = event.eventDate === today
                return (
                  <li key={event.id} className="px-5 py-3 hover:bg-bg-hover transition-colors flex items-start gap-3">
                    {/* Date chip */}
                    <div className={clsx(
                      'shrink-0 text-center w-9 rounded-lg border py-1',
                      isToday ? 'bg-purple-bg border-purple/40' : 'bg-bg border-subtle'
                    )}>
                      <p className={clsx('text-[10px] font-semibold uppercase leading-none', isToday ? 'text-purple-light' : 'text-text-3')}>
                        {format(d, 'MMM', { locale: sv })}
                      </p>
                      <p className={clsx('text-sm font-bold leading-tight', isToday ? 'text-purple-light' : 'text-text-1')}>
                        {format(d, 'd')}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-text-1 line-clamp-1">{event.title}</p>
                      {event.location && (
                        <p className="text-[11px] text-text-3 mt-0.5 truncate">{event.location}</p>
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
