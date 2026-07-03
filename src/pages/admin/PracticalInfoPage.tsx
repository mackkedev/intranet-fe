import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import { usePracticalInfo } from '@/hooks/useEmployees'
import { EmptyState } from '@/components/ui'
import type { PracticalInfoEntry } from '@/hooks/useEmployees'

const prefersReduced = typeof window !== 'undefined'
  ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : false

const rowVariants = {
  hidden: { opacity: 0, y: prefersReduced ? 0 : 12 },
  show:   { opacity: 1, y: 0, transition: { duration: prefersReduced ? 0 : 0.15 } },
}
const tbodyVariants = {
  hidden: {},
  show: { transition: { staggerChildren: prefersReduced ? 0 : 0.04 } },
}

function SkeletonRow() {
  return (
    <tr className="table-row">
      {[32, 24, 40, 28, 16, 16, 16].map((w, i) => (
        <td key={i} className="px-4 py-3">
          <div className={`h-3 bg-bg-hover rounded animate-pulse w-${w}`} />
        </td>
      ))}
    </tr>
  )
}

function tabClass({ isActive }: { isActive: boolean }) {
  return (
    'px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ' +
    (isActive
      ? 'border-purple text-purple-light'
      : 'border-transparent text-text-3 hover:text-text-1')
  )
}

function AlcoholBadge({ value }: { value: boolean | null }) {
  if (value === null || value === undefined) return <span className="text-text-3">—</span>
  return (
    <span className={value
      ? 'text-xs px-2 py-0.5 rounded-full font-medium bg-green-500/10 text-green-600 border border-green-500/20'
      : 'text-xs px-2 py-0.5 rounded-full font-medium bg-bg-hover text-text-3 border border-subtle'
    }>
      {value ? 'Ja' : 'Nej'}
    </span>
  )
}

function cell(val: string | null | undefined) {
  return val?.trim() ? val : '—'
}

function matchesQuery(entry: PracticalInfoEntry, q: string): boolean {
  const lq = q.toLowerCase()
  return (
    entry.fullName.toLowerCase().includes(lq) ||
    (entry.jobTitle ?? '').toLowerCase().includes(lq) ||
    (entry.allergies ?? '').toLowerCase().includes(lq) ||
    (entry.dietaryPrefs ?? '').toLowerCase().includes(lq) ||
    (entry.tShirtSize ?? '').toLowerCase().includes(lq) ||
    (entry.hoodieSize ?? '').toLowerCase().includes(lq)
  )
}

export function PracticalInfoPage() {
  const [query, setQuery] = useState('')
  const { data, isLoading } = usePracticalInfo()

  const filtered = query
    ? (data ?? []).filter(e => matchesQuery(e, query))
    : (data ?? [])

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-text-1">Anställda</h1>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-subtle">
        <NavLink to="/admin/employees" end className={tabClass}>
          Anställda
        </NavLink>
        <NavLink to="/admin/practical-info" className={tabClass}>
          Praktisk info
        </NavLink>
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-3 pointer-events-none"
          fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
        >
          <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
        </svg>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Sök på namn, allergi, storlek..."
          className="field-input pl-9"
        />
      </div>

      {/* Table */}
      {isLoading ? (
        <table className="w-full">
          <tbody>{Array.from({ length: 5 }).map((_, i) => <SkeletonRow key={i} />)}</tbody>
        </table>
      ) : !data?.length ? (
        <EmptyState
          title="Ingen praktisk info ännu"
          description="Anställda fyller i sin information via onboarding-formuläret."
        />
      ) : !filtered.length && query ? (
        <EmptyState
          title={`Inga resultat för "${query}"`}
          description="Prova ett annat sökord."
          action={
            <button
              className="text-sm text-text-3 underline"
              onClick={() => setQuery('')}
            >
              Rensa sökning
            </button>
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-subtle">
                {['Namn', 'Jobbtitel', 'Allergier', 'Kost', 'T-shirt', 'Hoodie', 'Dricker alkohol'].map(col => (
                  <th key={col} className="section-label px-4 pb-2 text-left font-semibold whitespace-nowrap">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <motion.tbody variants={tbodyVariants} initial="hidden" animate="show">
              {filtered.map(entry => (
                <motion.tr key={entry.id} variants={rowVariants} className="table-row">
                  <td className="px-4 py-3">
                    <p className="text-sm font-medium text-text-1">{entry.fullName}</p>
                    <p className="text-xs text-text-3">{entry.email}</p>
                  </td>
                  <td className="px-4 py-3 text-sm text-text-2">{cell(entry.jobTitle)}</td>
                  <td className="px-4 py-3 text-sm text-text-2 max-w-[160px] truncate" title={entry.allergies ?? ''}>
                    {cell(entry.allergies)}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-2 max-w-[160px] truncate" title={entry.dietaryPrefs ?? ''}>
                    {cell(entry.dietaryPrefs)}
                  </td>
                  <td className="px-4 py-3 text-sm text-text-2">{cell(entry.tShirtSize)}</td>
                  <td className="px-4 py-3 text-sm text-text-2">{cell(entry.hoodieSize)}</td>
                  <td className="px-4 py-3">
                    <AlcoholBadge value={entry.drinksAlcohol} />
                  </td>
                </motion.tr>
              ))}
            </motion.tbody>
          </table>
        </div>
      )}
    </div>
  )
}
