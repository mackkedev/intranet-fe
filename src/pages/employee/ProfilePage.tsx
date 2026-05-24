import { useState, useRef, useEffect } from 'react'
import { format } from 'date-fns'
import { sv } from 'date-fns/locale'
import { useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import clsx from 'clsx'
import { useAuth } from '@/context/AuthContext'
import {
  useMe,
  useDeleteEducation,
  useUploadAvatar,
  useContract,
  useUploadContract,
  useCV,
  useUploadCV,
  useBenefits,
  useUpsertBenefits,
  useUpdateMyProfile,
} from '@/hooks/useEmployees'
import { Avatar } from '@/components/ui/Avatar'
import { Spinner } from '@/components/ui'
import { EditProfileModal } from '@/components/employees/EditProfileModal'
import { AddEducationModal } from '@/components/employees/AddEducationModal'
import { HardwareSection } from '@/components/employees/HardwareSection'
import api from '@/lib/api'
import { useSkills, useEmployeeSkills, useAddEmployeeSkills } from '@/hooks/useSkills'
import type { Education, BenefitDto, EmployeeProfile } from '@/types'

// ── Constants ──────────────────────────────────────────────────

const BENEFIT_ICONS: Record<string, string> = {
  friskvård: '🏃', telefon: '📱', hörlurar: '🎧',
  försäkring: '🛡️', dator: '💻', pension: '🏦',
}

const EDU_COLORS = [
  'bg-purple', 'bg-emerald-500', 'bg-amber-500', 'bg-blue-500', 'bg-rose-500',
]

function benefitIcon(name: string): string {
  const key = name.toLowerCase()
  for (const [k, v] of Object.entries(BENEFIT_ICONS)) {
    if (key.includes(k)) return v
  }
  return '✦'
}

// ── Animations ─────────────────────────────────────────────────

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.06 } } }
const fadeUp  = {
  hidden: { opacity: 0, y: 10 },
  show:   { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } },
}

// ── Info chip ──────────────────────────────────────────────────

function InfoChip({ icon, value }: { icon: React.ReactNode; value: string }) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-bg border border-subtle text-[12px] text-text-2">
      <span className="text-text-3 flex items-center">{icon}</span>
      {value}
    </div>
  )
}

// ── Inline profile field ───────────────────────────────────────

type ProfileFieldKey = 'firstName' | 'lastName' | 'phone' | 'address' | 'emergencyContact'

function InlineProfileField({ label, value, fieldKey, masked }: {
  label:     string
  value:     string | null | undefined
  fieldKey?: ProfileFieldKey
  masked?:   boolean
}) {
  const [editing,  setEditing]  = useState(false)
  const [draft,    setDraft]    = useState('')
  const [revealed, setRevealed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const update   = useUpdateMyProfile()

  const canEdit = !!fieldKey && !masked
  const display = masked && !revealed && value ? '••••••-••••' : (value ?? null)

  function startEdit() {
    if (!canEdit) return
    setDraft(value ?? '')
    setEditing(true)
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  function save() {
    if (!fieldKey) return
    const trimmed = draft.trim()
    if (trimmed === (value ?? '').trim()) { setEditing(false); return }
    update.mutate(
      { [fieldKey]: trimmed || undefined } as Partial<EmployeeProfile>,
      { onSuccess: () => setEditing(false) }
    )
  }

  function cancel() { setEditing(false) }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter')  { e.preventDefault(); save() }
    if (e.key === 'Escape') cancel()
  }

  return (
    <div>
      <p className="text-xs font-medium text-text-2 mb-1">{label}</p>
      {editing ? (
        <div className="flex items-center gap-1">
          <input
            ref={inputRef}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            className="field-input text-[13px] py-1 h-7 flex-1 min-w-0"
          />
          <button
            onClick={save}
            disabled={update.isPending}
            className="w-6 h-6 flex items-center justify-center rounded text-success hover:bg-success/10 transition-colors shrink-0 disabled:opacity-40"
            title="Spara (Enter)"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          </button>
          <button
            onClick={cancel}
            className="w-6 h-6 flex items-center justify-center rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors shrink-0"
            title="Avbryt (Escape)"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
      ) : (
        <div
          role={canEdit ? 'button' : undefined}
          tabIndex={canEdit ? 0 : undefined}
          onClick={startEdit}
          onKeyDown={e => { if (canEdit && (e.key === 'Enter' || e.key === ' ')) startEdit() }}
          className={clsx(
            'flex items-center gap-1.5 group min-h-[1.5rem]',
            canEdit && 'cursor-pointer rounded px-1 -mx-1 hover:bg-bg-hover transition-colors'
          )}
        >
          {display
            ? <p className="text-[13px] text-text-1">{display}</p>
            : <p className="text-[13px] text-text-3">—</p>
          }
          {canEdit && (
            <svg
              className="opacity-0 group-hover:opacity-40 transition-opacity shrink-0 text-text-2"
              width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            >
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          )}
          {masked && value && (
            <button
              type="button"
              onClick={e => { e.stopPropagation(); setRevealed(v => !v) }}
              className="text-[11px] text-text-3 hover:text-text-2 transition-colors"
            >
              {revealed ? 'Dölj' : 'Visa'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ── Section card ───────────────────────────────────────────────

function SectionCard({ title, action, children }: {
  title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <div className="bg-bg-card border border-subtle rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3">{title}</p>
        {action && <div>{action}</div>}
      </div>
      {children}
    </div>
  )
}

function GhostBtn({ children, onClick, disabled }: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="text-xs text-text-3 hover:text-text-1 transition-colors disabled:opacity-50 whitespace-nowrap">
      {children}
    </button>
  )
}

// ── Education row (timeline) ───────────────────────────────────

function EducationRow({ entry, isLast, dotColor }: {
  entry: Education; isLast: boolean; dotColor: string
}) {
  const [confirming, setConfirming] = useState(false)
  const del = useDeleteEducation()

  return (
    <div className="flex gap-4 relative pb-5 last:pb-0">
      {!isLast && (
        <div className="absolute left-[4px] top-4 bottom-0 w-px bg-border-subtle" />
      )}
      <div className={clsx(
        'w-2.5 h-2.5 rounded-full shrink-0 mt-1 z-10',
        'ring-[3px] ring-bg-card',
        dotColor
      )} />
      <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-medium text-text-1">{entry.institution}</p>
          <p className="text-[12px] text-text-2 mt-0.5">{entry.degree} · {entry.field}</p>
          <p className="text-[11px] text-text-3 mt-0.5">
            {entry.startYear} – {entry.endYear ?? 'pågående'}
          </p>
        </div>
        {confirming ? (
          <div className="flex items-center gap-2 shrink-0 mt-0.5">
            <button className="text-[11px] text-danger hover:underline"
              onClick={() => del.mutate(entry.id, { onSuccess: () => setConfirming(false) })}>
              {del.isPending ? '…' : 'Ta bort'}
            </button>
            <button className="text-[11px] text-text-3 hover:text-text-2"
              onClick={() => setConfirming(false)}>Avbryt</button>
          </div>
        ) : (
          <button onClick={() => setConfirming(true)}
            className="text-text-3 hover:text-danger transition-colors shrink-0 mt-0.5">
            ×
          </button>
        )}
      </div>
    </div>
  )
}

// ── Document row ───────────────────────────────────────────────

function DocumentRow({ name, fileData, isLoading, isPending, isAdmin, onUpload }: {
  name: string
  fileData: { downloadUrl: string } | null | undefined
  isLoading: boolean
  isPending: boolean
  isAdmin: boolean
  onUpload: (file: File) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const hasFile = !isLoading && !!fileData?.downloadUrl

  const openFile = async () => {
    if (!fileData?.downloadUrl) return
    const url = fileData.downloadUrl
    if (url.startsWith('http://') || url.startsWith('https://')) {
      window.open(url, '_blank', 'noopener,noreferrer')
    } else {
      const resp = await api.get<Blob>(url, { responseType: 'blob' })
      const blobUrl = URL.createObjectURL(resp.data)
      window.open(blobUrl, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div className="flex items-center gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
      <div className="w-8 h-8 rounded-lg bg-bg flex items-center justify-center shrink-0">
        <svg className="w-4 h-4 text-text-3" fill="currentColor" viewBox="0 0 24 24">
          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6zm-1 1.5L18.5 9H13V3.5zM8 13h8v1.5H8V13zm0 3h6v1.5H8V16zm0-6h3v1.5H8V10z" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-medium text-text-1">{name}</p>
        <p className="text-[11px] text-text-3">
          {isLoading ? 'Laddar…' : hasFile ? 'PDF-fil' : 'Inte uppladdad'}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {hasFile && <GhostBtn onClick={openFile}>Visa</GhostBtn>}
        {isAdmin && (
          <>
            <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) { onUpload(f); e.target.value = '' } }} />
            <GhostBtn onClick={() => fileInputRef.current?.click()} disabled={isPending}>
              {isPending ? '…' : hasFile ? 'Ersätt' : 'Ladda upp'}
            </GhostBtn>
          </>
        )}
      </div>
    </div>
  )
}

// ── Skills section ─────────────────────────────────────────────

function SkillsSection({ employeeId }: { employeeId: string }) {
  const { data: catalog = [] }       = useSkills()
  const { data: mySkills = [] }      = useEmployeeSkills(employeeId)
  const addSkills                    = useAddEmployeeSkills(employeeId)

  const [input,       setInput]      = useState('')
  const [open,        setOpen]       = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const inputRef                     = useRef<HTMLInputElement>(null)
  const dropdownRef                  = useRef<HTMLDivElement>(null)

  const existing = new Set(mySkills.map(s => s.name.toLowerCase()))

  const suggestions = catalog
    .filter(s => s.name.toLowerCase().includes(input.trim().toLowerCase()) && !existing.has(s.name.toLowerCase()))
    .slice(0, 8)

  const inputNorm = input.trim().toLowerCase()
  const canCreateNew = inputNorm.length > 1 && !catalog.some(s => s.name.toLowerCase() === inputNorm)

  useEffect(() => { setHighlighted(0) }, [input])

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (
        dropdownRef.current && !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current   && !inputRef.current.contains(e.target as Node)
      ) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  function add(name: string) {
    if (!name.trim() || existing.has(name.trim().toLowerCase())) return
    addSkills.mutate([name.trim()], { onSuccess: () => { setInput(''); setOpen(false) } })
  }

  const options = canCreateNew
    ? [...suggestions, { id: '__new__', name: input.trim() }]
    : suggestions

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || !options.length) {
      if (e.key === 'Enter') { e.preventDefault(); if (canCreateNew) add(input) }
      return
    }
    if (e.key === 'ArrowDown')  { e.preventDefault(); setHighlighted(h => Math.min(h + 1, options.length - 1)) }
    if (e.key === 'ArrowUp')    { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)) }
    if (e.key === 'Enter')      { e.preventDefault(); add(options[highlighted].name) }
    if (e.key === 'Escape')     { setOpen(false) }
  }

  return (
    <SectionCard title="Kompetenser">
      {mySkills.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-4">
          {mySkills.map(s => (
            <span key={s.id} className="px-2.5 py-1 rounded-full bg-purple-bg border border-purple/20 text-purple-light text-[12px] font-medium">
              {s.name}
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <input
          ref={inputRef}
          value={input}
          onChange={e => { setInput(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Lägg till kompetens…"
          className="field-input text-[13px] w-full"
          disabled={addSkills.isPending}
        />

        {open && input.trim().length > 0 && options.length > 0 && (
          <div
            ref={dropdownRef}
            className="absolute z-50 mt-1 w-full bg-bg-card border border-mild rounded-xl shadow-modal py-1 max-h-56 overflow-y-auto"
          >
            {options.map((opt, i) => (
              <button
                key={opt.id}
                type="button"
                onMouseDown={e => { e.preventDefault(); add(opt.name) }}
                onMouseEnter={() => setHighlighted(i)}
                className={clsx(
                  'w-full text-left px-3 py-2 text-[13px] transition-colors flex items-center gap-2',
                  i === highlighted ? 'bg-bg-hover text-text-1' : 'text-text-2'
                )}
              >
                {opt.id === '__new__' ? (
                  <>
                    <span className="text-purple-light text-[11px] font-medium shrink-0">Lägg till</span>
                    <span className="font-medium">{opt.name}</span>
                  </>
                ) : opt.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </SectionCard>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function ProfilePage() {
  const { employee: authEmployee, isAdmin } = useAuth()
  const qc = useQueryClient()

  const { data: me, isLoading } = useMe()
  const employee  = me ?? authEmployee
  const education = me?.education ?? []

  const { data: benefits }              = useBenefits(employee?.id ?? '')
  const upsertBenefits                  = useUpsertBenefits(employee?.id ?? '')
  const [editingBenefits, setEditingBenefits] = useState(false)
  const [benefitList,     setBenefitList]     = useState<Array<{ name: string; description: string }>>([])

  const { data: contractData, isLoading: contractLoading } = useContract(employee?.id ?? '')
  const { data: cvData,       isLoading: cvLoading }       = useCV(employee?.id ?? '')
  const uploadContract = useUploadContract(employee?.id ?? '')
  const uploadCV       = useUploadCV(employee?.id ?? '')

  const avatarInputRef = useRef<HTMLInputElement>(null)
  const avatarMutation = useUploadAvatar(employee?.id ?? '')

  const [editProfile, setEditProfile] = useState(false)
  const [addEdu,      setAddEdu]      = useState(false)

  if (isLoading && !employee) {
    return <div className="flex justify-center py-24"><Spinner size="lg" /></div>
  }
  if (!employee) return null

  const p        = employee.profile
  const fullName = p ? [p.firstName, p.lastName].filter(Boolean).join(' ') : employee.email

  const memberSince = p?.startDate
    ? format(new Date(p.startDate), 'MMMM yyyy', { locale: sv })
    : null

  const roleLabel = employee.role === 'SUPERADMIN' ? 'Superadmin'
                  : employee.role === 'ADMIN'       ? 'Admin'
                  : 'Anställd'

  const roleClass = employee.role === 'SUPERADMIN'
    ? 'badge-superadmin bg-purple text-white'
    : employee.role === 'ADMIN'
    ? 'bg-purple-bg text-purple-light border border-purple/20'
    : 'bg-bg-hover text-text-2 border border-subtle'

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    avatarMutation.mutate(file, {
      onSuccess: () => qc.invalidateQueries({ queryKey: ['employees', 'me'] }),
    })
    e.target.value = ''
  }

  const startEditBenefits = () => {
    setBenefitList((benefits ?? []).map(b => ({ name: b.name, description: b.description ?? '' })))
    setEditingBenefits(true)
  }

  const saveBenefits = () => {
    upsertBenefits.mutate(
      benefitList.filter(r => r.name.trim()).map(r => ({
        name: r.name.trim(), description: r.description.trim() || null
      })),
      { onSuccess: () => setEditingBenefits(false) }
    )
  }

  return (
    <>
      <motion.div
        className="max-w-5xl space-y-5"
        variants={stagger}
        initial="hidden"
        animate="show"
      >
        {/* ── Hero ────────────────────────────────────────────── */}
        <motion.div variants={fadeUp}>
          {/* Banner */}
          <div className="h-36 rounded-xl overflow-hidden relative"
            style={{ background: 'linear-gradient(135deg, #2e1e4a 0%, #1a1030 65%, #221c30 100%)' }}>
            {/* Dot grid */}
            <div className="absolute inset-0" style={{
              backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }} />
            {/* Glow blobs */}
            <div className="absolute -top-10 left-16 w-56 h-56 rounded-full blur-3xl pointer-events-none"
              style={{ background: 'rgba(124,58,237,0.22)' }} />
            <div className="absolute top-0 right-10 w-36 h-36 rounded-full blur-2xl pointer-events-none"
              style={{ background: 'rgba(157,95,245,0.1)' }} />
          </div>

          {/* Avatar — overlaps banner with negative margin */}
          <div className="px-6 -mt-10">
            <div
              className="w-20 h-20 rounded-full overflow-hidden cursor-pointer relative group"
              style={{ boxShadow: '0 0 0 3px var(--color-bg)' }}
              onClick={() => avatarInputRef.current?.click()}
              title="Byt profilbild"
            >
              <Avatar name={fullName} avatarUrl={p?.avatarUrl ?? null} size="xl" />
              <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-full">
                {avatarMutation.isPending ? (
                  <Spinner size="sm" />
                ) : (
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round"
                      d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round"
                      d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z"
                    />
                  </svg>
                )}
              </div>
              <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
            </div>
          </div>

          {/* Identity — fully below banner */}
          <div className="px-6 pt-3 pb-1">
            <h1 className="text-xl font-semibold text-text-1 leading-tight">{fullName}</h1>
            {p?.jobTitle && (
              <p className="text-sm text-text-2 mt-0.5">{p.jobTitle}</p>
            )}
            <span className={clsx(
              'text-[11px] px-2.5 py-0.5 rounded-full font-medium mt-2 inline-block',
              roleClass
            )}>
              {roleLabel}
            </span>
          </div>
        </motion.div>

        {/* ── Info chips ───────────────────────────────────────── */}
        <motion.div variants={fadeUp} className="flex items-center gap-2 flex-wrap">
          <InfoChip
            icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>}
            value={employee.email}
          />
          {p?.phone && (
            <InfoChip
              icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 8.81 19.79 19.79 0 01.01 2.19 2 2 0 012 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92z"/></svg>}
              value={p.phone}
            />
          )}
          {memberSince && (
            <InfoChip
              icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>}
              value={`Anställd sedan ${memberSince}`}
            />
          )}
          {p?.address && (
            <InfoChip
              icon={<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>}
              value={p.address}
            />
          )}
        </motion.div>

        {/* ── Personlig information ────────────────────────────── */}
        <motion.div variants={fadeUp}>
          <SectionCard
            title="Personlig information"
            action={<GhostBtn onClick={() => setEditProfile(true)}>Redigera</GhostBtn>}
          >
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-5">
              <InlineProfileField label="Förnamn"      value={p?.firstName}        fieldKey="firstName" />
              <InlineProfileField label="Efternamn"    value={p?.lastName}         fieldKey="lastName" />
              <InlineProfileField label="E-post"       value={employee.email} />
              <InlineProfileField label="Telefon"      value={p?.phone}                    fieldKey="phone" />
              <InlineProfileField label="Personnummer" value={p?.birthDate ?? null}         masked />
              <InlineProfileField label="Adress"       value={p?.address}                  fieldKey="address" />
              <InlineProfileField label="Nödkontakt"   value={p?.emergencyContact ?? null} fieldKey="emergencyContact" />
            </div>
          </SectionCard>
        </motion.div>

        {/* ── Förmåner + Dokument (50/50) ──────────────────────── */}
        <motion.div variants={fadeUp} className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">

          {/* Benefits */}
          <SectionCard
            title="Förmåner"
            action={
              isAdmin && !editingBenefits ? (
                <GhostBtn onClick={startEditBenefits}>
                  {(benefits?.length ?? 0) > 0 ? 'Redigera' : 'Lägg till'}
                </GhostBtn>
              ) : undefined
            }
          >
            {editingBenefits ? (
              <div className="space-y-2">
                <div className="flex gap-2 mb-1">
                  <p className="flex-1 text-[10px] font-medium text-text-3">Förmån</p>
                  <p className="flex-1 text-[10px] font-medium text-text-3">Värde / beskrivning</p>
                  <div className="w-4 shrink-0" />
                </div>
                {benefitList.map((row, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input className="field-input flex-1 text-xs py-1.5" aria-label="Förmån"
                      value={row.name}
                      onChange={e => setBenefitList(l => l.map((r, idx) => idx === i ? { ...r, name: e.target.value } : r))} />
                    <input className="field-input flex-1 text-xs py-1.5" aria-label="Värde / beskrivning"
                      value={row.description}
                      onChange={e => setBenefitList(l => l.map((r, idx) => idx === i ? { ...r, description: e.target.value } : r))} />
                    <button onClick={() => setBenefitList(l => l.filter((_, idx) => idx !== i))}
                      className="text-text-3 hover:text-danger transition-colors text-base leading-none w-4 shrink-0">×</button>
                  </div>
                ))}
                <button onClick={() => setBenefitList(l => [...l, { name: '', description: '' }])}
                  className="text-xs text-purple-light hover:underline">+ Lägg till förmån</button>
                <div className="flex gap-2 pt-1">
                  <button onClick={saveBenefits} disabled={upsertBenefits.isPending}
                    className="text-xs bg-purple text-white px-3 py-1.5 rounded-lg hover:bg-purple/90 transition-colors disabled:opacity-50">
                    {upsertBenefits.isPending ? 'Sparar…' : 'Spara'}
                  </button>
                  <GhostBtn onClick={() => setEditingBenefits(false)}>Avbryt</GhostBtn>
                </div>
              </div>
            ) : !benefits?.length ? (
              <p className="text-[13px] text-text-3">
                {isAdmin
                  ? 'Inga förmåner tillagda ännu.'
                  : 'Kontakta din administratör för information om förmåner.'}
              </p>
            ) : (
              <div className="space-y-3">
                {(benefits as BenefitDto[]).map(b => (
                  <div key={b.id} className="flex items-center gap-3">
                    <span className="w-7 h-7 flex items-center justify-center text-base shrink-0 bg-bg rounded-lg">
                      {benefitIcon(b.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-text-1">{b.name}</p>
                      {b.description && (
                        <p className="text-[11px] text-text-3 mt-0.5">{b.description}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* Documents */}
          <SectionCard title="Dokument">
            <DocumentRow
              name="Anställningsavtal"
              fileData={contractData}
              isLoading={contractLoading}
              isPending={uploadContract.isPending}
              isAdmin={isAdmin}
              onUpload={file => uploadContract.mutate(file)}
            />
            <DocumentRow
              name="CV"
              fileData={cvData}
              isLoading={cvLoading}
              isPending={uploadCV.isPending}
              isAdmin={isAdmin}
              onUpload={file => uploadCV.mutate(file)}
            />
          </SectionCard>

        </motion.div>

        {/* ── Utbildning ───────────────────────────────────────── */}
        <motion.div variants={fadeUp}>
          <SectionCard
            title="Utbildning"
            action={<GhostBtn onClick={() => setAddEdu(true)}>+ Lägg till</GhostBtn>}
          >
            {!education.length ? (
              <p className="text-[13px] text-text-3">Ingen utbildning tillagd ännu.</p>
            ) : (
              <div>
                {education.map((entry, i) => (
                  <EducationRow
                    key={entry.id}
                    entry={entry}
                    isLast={i === education.length - 1}
                    dotColor={EDU_COLORS[i % EDU_COLORS.length]}
                  />
                ))}
              </div>
            )}
          </SectionCard>
        </motion.div>

        {/* ── Kompetenser ──────────────────────────────────────── */}
        <motion.div variants={fadeUp}>
          <SkillsSection employeeId={employee.id} />
        </motion.div>

        {/* ── Hardware ─────────────────────────────────────────── */}
        <motion.div variants={fadeUp}>
          <HardwareSection employeeId={employee.id} canEdit={false} />
        </motion.div>

      </motion.div>

      {editProfile && (
        <EditProfileModal employee={employee} isAdmin={false} onClose={() => setEditProfile(false)} />
      )}
      {addEdu && <AddEducationModal onClose={() => setAddEdu(false)} />}
    </>
  )
}
