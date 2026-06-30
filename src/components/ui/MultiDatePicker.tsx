import { useState, useRef, useEffect } from 'react'
import {
  format, startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday,
  addMonths, subMonths,
} from 'date-fns'
import { sv } from 'date-fns/locale'

interface Props {
  value:         Date[]
  onChange:      (dates: Date[]) => void
  defaultMonth?: Date
  placeholder?:  string
  className?:    string
}

export function MultiDatePicker({
  value,
  onChange,
  defaultMonth,
  placeholder = 'Välj datum',
  className = '',
}: Props) {
  const [open, setOpen]         = useState(false)
  const [viewDate, setViewDate] = useState(defaultMonth ?? new Date())
  const containerRef            = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const toggleDate = (date: Date) => {
    const idx = value.findIndex(d => isSameDay(d, date))
    if (idx >= 0) {
      onChange(value.filter((_, i) => i !== idx))
    } else {
      onChange([...value, date].sort((a, b) => a.getTime() - b.getTime()))
    }
  }

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(viewDate), { weekStartsOn: 1 }),
    end:   endOfWeek(endOfMonth(viewDate),     { weekStartsOn: 1 }),
  })

  const displayText = value.length === 0
    ? placeholder
    : value.map(d => format(d, 'd MMM', { locale: sv })).join(', ')

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Trigger */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="field-input w-full text-left flex items-center justify-between gap-2"
      >
        <span className={`truncate ${value.length === 0 ? 'text-text-3' : 'text-text-1'}`}>
          {displayText}
        </span>
        <svg className="w-4 h-4 text-text-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8"  y1="2" x2="8"  y2="6" />
          <line x1="3"  y1="10" x2="21" y2="10" />
        </svg>
      </button>

      {/* Calendar popover */}
      {open && (
        <div className="absolute z-50 mt-1 w-72 bg-bg-card border border-mild rounded-xl shadow-modal p-3">
          {/* Month nav */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewDate(d => subMonths(d, 1))}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-bg-hover text-text-2 hover:text-text-1 transition-colors"
            >
              ‹
            </button>
            <span className="text-sm font-medium text-text-1 capitalize">
              {format(viewDate, 'MMMM yyyy', { locale: sv })}
            </span>
            <button
              type="button"
              onClick={() => setViewDate(d => addMonths(d, 1))}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-bg-hover text-text-2 hover:text-text-1 transition-colors"
            >
              ›
            </button>
          </div>

          {/* Day-of-week headers */}
          <div className="grid grid-cols-7 mb-1">
            {['Må', 'Ti', 'On', 'To', 'Fr', 'Lö', 'Sö'].map(d => (
              <div key={d} className="text-center text-[10px] font-semibold text-text-3 py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-y-0.5">
            {days.map(day => {
              const outside  = !isSameMonth(day, viewDate)
              const selected = value.some(d => isSameDay(d, day))
              const today    = isToday(day)

              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => toggleDate(day)}
                  className={[
                    'h-8 w-full rounded-lg text-xs font-medium transition-colors',
                    selected
                      ? 'bg-purple text-white'
                      : today
                        ? 'text-purple-light hover:bg-bg-hover'
                        : outside
                          ? 'text-text-3 hover:bg-bg-hover'
                          : 'text-text-1 hover:bg-bg-hover',
                  ].filter(Boolean).join(' ')}
                >
                  {format(day, 'd')}
                </button>
              )
            })}
          </div>

          {/* Footer */}
          <div className="mt-2 pt-2 border-t border-subtle flex items-center justify-between">
            <span className="text-[11px] text-text-3">
              {value.length > 0
                ? `${value.length} datum ${value.length === 1 ? 'valt' : 'valda'}`
                : 'Klicka för att välja'}
            </span>
            {value.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[11px] text-danger/70 hover:text-danger transition-colors"
              >
                Rensa
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
