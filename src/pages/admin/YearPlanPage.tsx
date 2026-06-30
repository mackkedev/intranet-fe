import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'
import { useYearPlan } from '@/hooks/useYearPlan'
import { useTheme } from '@/context/ThemeContext'
import type { YearPlanActivityDto } from '@/types'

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

const MONTHS = [
  'Januari', 'Februari', 'Mars', 'April', 'Maj', 'Juni',
  'Juli', 'Augusti', 'September', 'Oktober', 'November', 'December',
]

type CategoryStyle = Record<string, { dot: string; bg: string }>

const CATEGORY_STYLE_LIGHT: CategoryStyle = {
  EVENT:        { dot: '#534AB7', bg: 'rgba(83,74,183,0.12)'   },
  MEETUP:       { dot: '#1D9E75', bg: 'rgba(29,158,117,0.12)'  },
  LUNCH:        { dot: '#C2410C', bg: 'rgba(194,65,12,0.12)'   },
  SOCIAL_MEDIA: { dot: '#B45309', bg: 'rgba(180,83,9,0.12)'    },
  GENERAL:      { dot: '#6B7280', bg: 'rgba(107,114,128,0.12)' },
}

const CATEGORY_STYLE_DARK: CategoryStyle = {
  EVENT:        { dot: '#818CF8', bg: 'rgba(129,140,248,0.14)' },
  MEETUP:       { dot: '#6EE7B7', bg: 'rgba(110,231,183,0.13)' },
  LUNCH:        { dot: '#FDBA74', bg: 'rgba(253,186,116,0.13)' },
  SOCIAL_MEDIA: { dot: '#FCD34D', bg: 'rgba(252,211,77,0.12)'  },
  GENERAL:      { dot: '#94A3B8', bg: 'rgba(148,163,184,0.12)' },
}

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } }
const fadeUp  = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.22 } } }

export function YearPlanPage() {
  const navigate = useNavigate()
  const [year, setYear] = useState(new Date().getFullYear())
  const { data: activities = [], isLoading } = useYearPlan(year)
  const { resolvedTheme } = useTheme()
  const catStyles = resolvedTheme === 'dark' ? CATEGORY_STYLE_DARK : CATEGORY_STYLE_LIGHT


  return (
    <motion.div className="max-w-5xl space-y-6" variants={stagger} initial="hidden" animate="show">
      {/* Header */}
      <motion.div variants={fadeUp} className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-text-1">Roadmap</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setYear(y => y - 1)}
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-bg-hover text-text-2 hover:text-text-1 transition-colors text-lg leading-none"
          >
            ←
          </button>
          <span className="text-sm font-semibold text-text-1 w-12 text-center tabular-nums">{year}</span>
          <button
            onClick={() => setYear(y => y + 1)}
            className="w-8 h-8 flex items-center justify-center rounded hover:bg-bg-hover text-text-2 hover:text-text-1 transition-colors text-lg leading-none"
          >
            →
          </button>
        </div>
      </motion.div>

      {/* Grid */}
      <motion.div variants={fadeUp} className="grid grid-cols-4 gap-3">
        {MONTHS.map((name, i) => {
          const month     = i + 1
          const monthActs = activities.filter(a => a.month === month)
          const preview   = monthActs.slice(0, 3)
          const extra     = monthActs.length - preview.length

          return (
            <button
              key={month}
              onClick={() => navigate(`/admin/year-plan/${year}/${month}`)}
              className="bg-bg-card border border-subtle rounded-xl p-4 text-left hover:border-purple/40 hover:bg-bg-hover transition-all group min-h-[140px]"
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-semibold text-text-2 group-hover:text-text-1 transition-colors">
                  {name}
                </p>
                {monthActs.length > 0 && (
                  <span className="text-[10px] text-text-3 tabular-nums">{monthActs.length} st</span>
                )}
              </div>

              {isLoading ? (
                <div className="space-y-1.5">
                  {[1, 2].map(n => (
                    <div key={n} className="h-5 rounded bg-bg-hover animate-pulse" />
                  ))}
                </div>
              ) : preview.length > 0 ? (
                <div className="space-y-1.5">
                  {preview.map(a => {
                    const s       = catStyles[a.category] ?? catStyles.EVENT
                    const dateStr = displayDate(a)
                    return (
                      <div
                        key={a.id}
                        className="flex items-center gap-1.5 px-2 py-1 rounded text-[11px]"
                        style={{ background: s.bg }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.dot }} />
                        <span className="truncate text-text-1">{a.title}</span>
                        {dateStr && (
                          <span className="text-[10px] text-text-3 shrink-0 ml-auto">{dateStr}</span>
                        )}
                      </div>
                    )
                  })}
                  {extra > 0 && (
                    <p className="text-[10px] text-text-3 pl-2">+{extra} till</p>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-text-3/50 italic">Klicka för att planera</p>
              )}
            </button>
          )
        })}
      </motion.div>
    </motion.div>
  )
}
