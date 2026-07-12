import { useState, useRef, useEffect } from 'react'
import clsx from 'clsx'

interface TimePickerProps {
  value:     string   // "HH:mm"
  onChange:  (v: string) => void
  disabled?: boolean
  className?: string
}

// 06:00 → 23:45 in 15-min steps
function buildOptions(): string[] {
  const out: string[] = []
  for (let h = 6; h <= 23; h++) {
    for (let m = 0; m < 60; m += 15) {
      out.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
    }
  }
  return out
}

const OPTIONS = buildOptions()

export function TimePicker({ value, onChange, disabled, className }: TimePickerProps) {
  const [open, setOpen]     = useState(false)
  const containerRef        = useRef<HTMLDivElement>(null)
  const listRef             = useRef<HTMLUListElement>(null)
  const activeRef           = useRef<HTMLLIElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function handler(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  // Scroll active item into view when dropdown opens
  useEffect(() => {
    if (open && activeRef.current) {
      activeRef.current.scrollIntoView({ block: 'nearest' })
    }
  }, [open])

  const display = value || '—'

  return (
    <div ref={containerRef} className={clsx('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(v => !v)}
        onKeyDown={e => {
          if (e.key === 'Tab' || e.key === 'Escape') setOpen(false)
        }}
        className={clsx(
          'flex items-center gap-2 w-full px-3 py-2 bg-bg-input border rounded transition-colors text-left',
          open    ? 'border-purple'  : 'border-mild hover:border-mild',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" strokeWidth="2" className="text-text-3 shrink-0">
          <circle cx="12" cy="12" r="10"/>
          <polyline points="12 6 12 12 16 14"/>
        </svg>
        <span className={clsx('flex-1 text-sm', value ? 'text-text-1' : 'text-text-3')}>
          {display}
        </span>
        <svg
          width="12" height="12" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2"
          className={clsx('text-text-3 shrink-0 transition-transform duration-150', open && 'rotate-180')}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          className="absolute z-50 mt-1 w-full bg-bg-card border border-mild rounded-lg shadow-modal overflow-y-auto max-h-52 py-1"
        >
          {OPTIONS.map(t => {
            const isActive = t === value
            return (
              <li
                key={t}
                ref={isActive ? activeRef : undefined}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={e => {
                    e.preventDefault()
                    onChange(t)
                    setOpen(false)
                  }}
                  className={clsx(
                    'w-full px-3 py-1.5 text-left text-sm transition-colors',
                    isActive
                      ? 'bg-purple-bg text-purple-light font-medium'
                      : 'text-text-2 hover:bg-bg-hover',
                  )}
                >
                  {t}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
