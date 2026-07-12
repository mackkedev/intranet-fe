import { useState, useRef, KeyboardEvent, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { format } from 'date-fns'
import { sv } from 'date-fns/locale'
import {
  useEmployee,
  useContract,
  useUploadContract,
  useCV,
  useUploadCV,
  useBenefits,
  useUpsertBenefits,
  useUpdateEmployeeProfile,
  useRetryFortnoxCreate,
  useEmployeeOnboardingInfo,
} from '@/hooks/useEmployees'
import { useEndAssignment } from '@/hooks/usePlacements'
import { useToast } from '@/components/ui/Toast'
import { useSkills, useEmployeeSkills, useSetEmployeeSkills } from '@/hooks/useSkills'
import { AvatarUpload } from '@/components/employees/AvatarUpload'
import { Spinner, Button } from '@/components/ui'
import { EditProfileModal } from '@/components/employees/EditProfileModal'
import { EndAssignmentConfirmModal } from '@/components/placements/EndAssignmentConfirmModal'
import { AssignConsultantModal } from '@/components/placements/AssignConsultantModal'
import { OnboardingChecklist } from '@/components/employees/OnboardingChecklist'
import { HardwareSection } from '@/components/employees/HardwareSection'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'
import { useEmployeeInterviews } from '@/hooks/useInterviews'
import type { BenefitDto, AssignmentDto, UnplacedDto, InterviewDto } from '@/types'

type TabId = 'profil' | 'uppdrag' | 'intervjuer' | 'resurser' | 'admin'

// ── Design primitives ─────────────────────────────────────────

function SectionCard({
  title,
  action,
  children,
}: {
  title:    string
  action?:  React.ReactNode
  children: React.ReactNode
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

function GhostBtn({
  children,
  onClick,
  disabled,
  variant,
}: {
  children:  React.ReactNode
  onClick?:  () => void
  disabled?: boolean
  variant?:  'default' | 'danger'
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={[
        'text-xs transition-colors disabled:opacity-50 whitespace-nowrap',
        variant === 'danger'
          ? 'border border-danger/40 text-danger hover:bg-danger-bg px-2.5 py-1 rounded-lg'
          : 'text-text-3 hover:text-text-1',
      ].join(' ')}
    >
      {children}
    </button>
  )
}

function ProfileField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3 mb-1">{label}</p>
      {value
        ? <p className="text-[13px] text-text-1">{value}</p>
        : <p className="text-[13px] text-text-3">—</p>
      }
    </div>
  )
}

// ── Tab bar ───────────────────────────────────────────────────

function TabBar({
  active,
  onChange,
  tabs,
}: {
  active:   TabId
  onChange: (id: TabId) => void
  tabs:     { id: TabId; label: string }[]
}) {
  return (
    <div className="flex items-center border-b border-subtle gap-0.5">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={[
            'px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px',
            active === tab.id
              ? 'border-purple text-purple-light'
              : 'border-transparent text-text-3 hover:text-text-1',
          ].join(' ')}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

// ── Three-dot overflow menu ───────────────────────────────────

function ThreeDotsMenu({ items }: {
  items: { label: string; onClick: () => void; variant?: 'danger' }[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    if (open) document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-text-3 hover:bg-bg-hover hover:text-text-1 transition-colors text-lg leading-none select-none"
      >
        ···
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-20 bg-bg border border-subtle rounded-lg shadow-modal overflow-hidden min-w-[160px]">
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              onClick={() => { item.onClick(); setOpen(false) }}
              className={[
                'w-full text-left px-3 py-2 text-xs transition-colors',
                item.variant === 'danger'
                  ? 'text-danger hover:bg-danger-bg'
                  : 'text-text-1 hover:bg-bg-hover',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Constants ─────────────────────────────────────────────────

const EDU_COLORS = [
  'bg-purple', 'bg-emerald-500', 'bg-amber-500', 'bg-blue-500', 'bg-rose-500',
]

const BENEFIT_ICONS: Record<string, string> = {
  friskvård: '🏃', telefon: '📱', hörlurar: '🎧',
  försäkring: '🛡️', dator: '💻', pension: '🏦',
}

function benefitIcon(name: string): string {
  const key = name.toLowerCase()
  for (const [k, v] of Object.entries(BENEFIT_ICONS)) {
    if (key.includes(k)) return v
  }
  return '✦'
}

// ── Document row ──────────────────────────────────────────────

function DocumentRow({
  name, fileData, isLoading, isPending, onUpload,
}: {
  name:      string
  fileData:  { downloadUrl: string } | null | undefined
  isLoading: boolean
  isPending: boolean
  onUpload:  (file: File) => void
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
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={e => {
              const f = e.target.files?.[0]
              if (f) { onUpload(f); e.target.value = '' }
            }}
          />
          <GhostBtn onClick={() => fileInputRef.current?.click()} disabled={isPending}>
            {isPending ? '…' : hasFile ? 'Ersätt' : 'Ladda upp'}
          </GhostBtn>
        </>
      </div>
    </div>
  )
}

// ── Onboarding info ───────────────────────────────────────────

function OnboardingInfoSection({ employeeId }: { employeeId: string }) {
  const { data } = useEmployeeOnboardingInfo(employeeId)

  const rows: { icon: string; label: string; value: string; warning?: boolean }[] = []
  if (data?.tShirtSize)   rows.push({ icon: '👕', label: 'T-shirt',        value: data.tShirtSize })
  if (data?.hoodieSize)   rows.push({ icon: '🧥', label: 'Hoodie',         value: data.hoodieSize })
  if (data?.dietaryPrefs) rows.push({ icon: '🥗', label: 'Matpreferenser', value: data.dietaryPrefs })
  if (data?.allergies)    rows.push({ icon: '⚠️',  label: 'Allergier',      value: data.allergies, warning: true })
  if (data?.drinksAlcohol !== null && data?.drinksAlcohol !== undefined)
    rows.push({ icon: data.drinksAlcohol ? '🍷' : '🧃', label: 'Alkohol', value: data.drinksAlcohol ? 'Dricker alkohol' : 'Dricker ej alkohol' })

  return (
    <SectionCard title="Onboarding-info">
      {rows.length === 0 ? (
        <p className="text-[13px] text-text-3">Ingen info ifylld ännu.</p>
      ) : (
        <div className="space-y-3">
          {rows.map(row => (
            <div key={row.label} className="flex items-start gap-3">
              <div className={[
                'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-sm leading-none',
                row.warning ? 'bg-warning-bg border border-warning/20' : 'bg-bg',
              ].join(' ')}>
                {row.icon}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3">{row.label}</p>
                <p className="text-[13px] text-text-1 mt-0.5">{row.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

// ── Skills card ───────────────────────────────────────────────

function SkillsSection({ employeeId }: { employeeId: string }) {
  const [adding, setAdding] = useState(false)
  const [draft,  setDraft]  = useState<string[]>([])
  const [input,  setInput]  = useState('')
  const [error,  setError]  = useState<string | null>(null)
  const inputRef            = useRef<HTMLInputElement>(null)

  const { data: catalog = [] }   = useSkills()
  const { data: empSkills = [] } = useEmployeeSkills(employeeId)
  const mutation                 = useSetEmployeeSkills(employeeId)

  const currentNames = empSkills.map(s => s.name)
  const suggestions = input.trim()
    ? catalog.map(s => s.name).filter(n => n.includes(input.trim().toLowerCase()) && !draft.includes(n)).slice(0, 5)
    : []

  function openAdd() {
    setDraft(currentNames); setInput(''); setError(null); setAdding(true)
    setTimeout(() => inputRef.current?.focus(), 50)
  }
  function cancel() { setAdding(false); setInput(''); setDraft([]) }
  function addToDraft(name?: string) {
    const val = (name ?? input).trim().toLowerCase()
    setInput('')
    if (!val || draft.includes(val)) return
    setDraft(prev => [...prev, val])
    inputRef.current?.focus()
  }
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter')  { e.preventDefault(); addToDraft() }
    if (e.key === 'Escape') { cancel() }
  }
  function save() {
    setError(null)
    const pending = input.trim().toLowerCase()
    const next = pending && !draft.includes(pending) ? [...draft, pending] : draft
    mutation.mutate(next, {
      onSuccess: () => { setAdding(false); setInput(''); setDraft([]) },
      onError:   () => setError('Kunde inte spara kompetenserna. Försök igen.'),
    })
  }

  const displayed = adding ? draft : currentNames

  return (
    <SectionCard
      title="Kompetenser"
      action={!adding ? <GhostBtn onClick={openAdd}>Lägg till</GhostBtn> : undefined}
    >
      <div className="flex flex-wrap gap-1.5">
        {displayed.map(s => (
          <span key={s} className="flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full text-xs font-medium bg-purple-bg text-purple-light border border-purple/20">
            {s}
            {adding && (
              <button onClick={() => setDraft(prev => prev.filter(x => x !== s))} className="hover:text-danger transition-colors leading-none">×</button>
            )}
          </span>
        ))}
        {adding && (
          <div className="relative">
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="kompetens + Enter"
              className="px-2.5 py-0.5 rounded-full text-xs bg-bg-hover border border-subtle text-text-1 placeholder:text-text-3 outline-none w-40"
            />
            {suggestions.length > 0 && (
              <ul className="absolute top-full left-0 mt-1 z-10 bg-bg border border-subtle rounded-lg shadow-modal overflow-hidden min-w-[160px]">
                {suggestions.map(s => (
                  <li key={s}>
                    <button
                      onMouseDown={e => { e.preventDefault(); addToDraft(s) }}
                      className="w-full text-left px-3 py-1.5 text-xs text-text-1 hover:bg-bg-hover transition-colors"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {displayed.length === 0 && !adding && (
          <p className="text-[13px] text-text-3">Inga kompetenser tillagda ännu</p>
        )}
      </div>
      {adding && (
        <div className="flex gap-2 mt-3">
          <button
            onClick={save}
            disabled={mutation.isPending}
            className="text-xs bg-purple text-white px-3 py-1.5 rounded-lg hover:bg-purple/90 transition-colors disabled:opacity-50"
          >
            {mutation.isPending ? 'Sparar…' : 'Spara'}
          </button>
          <GhostBtn onClick={cancel}>Avbryt</GhostBtn>
        </div>
      )}
      {error && <p className="text-xs text-danger mt-2">{error}</p>}
    </SectionCard>
  )
}

// ── Fortnox section ───────────────────────────────────────────

function FortnoxSection({
  employeeId, fortnoxEmployeeId, fortnoxCreateError, isSuperAdmin,
}: {
  employeeId:         string
  fortnoxEmployeeId:  string | null | undefined
  fortnoxCreateError: string | null | undefined
  isSuperAdmin:       boolean
}) {
  const [editing, setEditing] = useState(false)
  const [value,   setValue]   = useState(fortnoxEmployeeId ?? '')
  const updateProfile         = useUpdateEmployeeProfile(employeeId)
  const retryFortnox          = useRetryFortnoxCreate(employeeId)
  const { showToast }         = useToast()

  useEffect(() => { setValue(fortnoxEmployeeId ?? '') }, [fortnoxEmployeeId])

  function save() {
    updateProfile.mutate(
      { fortnoxEmployeeId: value.trim() || null },
      { onSuccess: () => { setEditing(false); showToast('Fortnox anställd-ID sparat', 'success') } }
    )
  }

  function handleRetry() {
    retryFortnox.mutate(undefined, {
      onSuccess: () => showToast('Ansluten till Fortnox!', 'success'),
      onError: (err: unknown) => {
        const msg = (err as { message?: string })?.message ?? 'Okänt fel'
        showToast(`Fortnox-fel: ${msg}`, 'error')
      },
    })
  }

  return (
    <SectionCard title="Fortnox-integration">
      <div className="space-y-3">
        {fortnoxCreateError ? (
          <div className="rounded-lg bg-danger-bg border border-danger/30 px-3 py-3 space-y-2">
            <p className="text-[13px] text-danger flex items-center gap-1.5"><span>⚠</span> Kunde inte skapas i Fortnox automatiskt.</p>
            <p className="text-[11px] text-text-3">Kontrollera att Fortnox är anslutet och försök igen.</p>
            <button
              onClick={handleRetry}
              disabled={retryFortnox.isPending}
              className="text-xs bg-purple text-white px-3 py-1.5 rounded-lg hover:bg-purple/90 transition-colors disabled:opacity-50 flex items-center gap-1.5"
            >
              {retryFortnox.isPending && (
                <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                </svg>
              )}
              Försök igen
            </button>
          </div>
        ) : fortnoxEmployeeId ? (
          <div className="rounded-lg bg-success-bg border border-success/30 px-3 py-2.5 flex items-center gap-2">
            <span className="text-success text-sm">✓</span>
            <p className="text-[13px] text-success">Ansluten till Fortnox — EmployeeId: <span className="font-mono font-medium">{fortnoxEmployeeId}</span></p>
          </div>
        ) : (
          <div className="rounded-lg bg-warning-bg border border-warning/30 px-3 py-2.5 flex items-center gap-2">
            <span className="text-warning text-sm">◌</span>
            <p className="text-[13px] text-warning">Saknar Fortnox EmployeeId — kontakta administratören</p>
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-3 mb-1">Fortnox anställd-ID</p>
            {editing ? (
              <div className="space-y-1.5">
                <input value={value} onChange={e => setValue(e.target.value)} placeholder="t.ex. EL001" className="field-input text-xs py-1.5 w-48" />
                <p className="text-[11px] text-text-3">Hittas under Lön → Anställda i Fortnox.</p>
              </div>
            ) : (
              <p className={fortnoxEmployeeId ? 'text-[13px] text-text-1' : 'text-[13px] text-text-3'}>{fortnoxEmployeeId ?? '—'}</p>
            )}
          </div>
          {isSuperAdmin && (
            <div className="shrink-0">
              {editing ? (
                <div className="flex gap-1.5">
                  <button onClick={save} disabled={updateProfile.isPending} className="text-xs bg-purple text-white px-3 py-1.5 rounded-lg hover:bg-purple/90 transition-colors disabled:opacity-50">
                    {updateProfile.isPending ? 'Sparar…' : 'Spara'}
                  </button>
                  <GhostBtn onClick={() => { setEditing(false); setValue(fortnoxEmployeeId ?? '') }}>Avbryt</GhostBtn>
                </div>
              ) : (
                <GhostBtn onClick={() => setEditing(true)}>Redigera</GhostBtn>
              )}
            </div>
          )}
        </div>
      </div>
    </SectionCard>
  )
}

// ── Page ──────────────────────────────────────────────────────

export function EmployeeDetailPage() {
  const { isSuperAdmin, isAdmin } = useAuth()
  const { id }       = useParams<{ id: string }>()
  const navigate     = useNavigate()
  const { state }    = useLocation()
  const backLabel: string = state?.backLabel ?? 'Anställda'
  const backPath:  string = state?.backPath  ?? '/admin/employees'

  const [activeTab,     setActiveTab]     = useState<TabId>('profil')
  const [editProfile,   setEditProfile]   = useState(false)
  const [endAssignment, setEndAssignment] = useState(false)
  const [assignOpen,    setAssignOpen]    = useState(false)

  const { showToast } = useToast()
  const endMutation   = useEndAssignment()

  const { data: benefits }  = useBenefits(id ?? '')
  const upsertBenefits      = useUpsertBenefits(id ?? '')
  const [editingBenefits, setEditingBenefits] = useState(false)
  const [benefitList,     setBenefitList]     = useState<Array<{ name: string; description: string }>>([])

  const { data: contractData, isLoading: contractLoading } = useContract(id ?? '')
  const { data: cvData,       isLoading: cvLoading }       = useCV(id ?? '')
  const uploadContract = useUploadContract(id ?? '')
  const uploadCV       = useUploadCV(id ?? '')

  const { data, isLoading, error }          = useEmployee(id ?? '')
  const { data: interviews = [], isLoading: interviewsLoading } = useEmployeeInterviews(id ?? '')

  if (isLoading) {
    return <div className="flex items-center justify-center py-24"><Spinner size="lg" /></div>
  }

  if (error || !data) {
    return (
      <div className="text-center py-24">
        <p className="text-sm text-danger mb-4">Det gick inte att läsa in den anställde.</p>
        <Button variant="secondary" onClick={() => navigate(-1)}>Gå tillbaka</Button>
      </div>
    )
  }

  const p    = data.profile
  const name = p ? `${p.firstName} ${p.lastName}`.trim() : data.email

  const today = format(new Date(), 'yyyy-MM-dd')
  const isEffectivelyActive = data.isActive || (!!data.terminationDate && data.terminationDate >= today)
  const pendingTermination  = data.terminationDate && data.terminationDate >= today

  const roleLabel = data.role === 'SUPERADMIN' ? 'Superadmin'
                  : data.role === 'ADMIN'       ? 'Admin'
                  : 'Anställd'

  const roleClass = data.role === 'SUPERADMIN'
    ? 'badge-superadmin'
    : data.role === 'ADMIN'
    ? 'bg-purple-bg text-purple-light border border-purple/20'
    : 'bg-bg-hover text-text-2 border border-subtle'

  const tabs: { id: TabId; label: string }[] = [
    { id: 'profil',    label: 'Profil'     },
    { id: 'uppdrag',   label: 'Uppdrag'   },
    { id: 'intervjuer', label: 'Intervjuer' },
    { id: 'resurser',  label: 'Resurser'  },
    { id: 'admin',     label: 'Admin'     },
  ]

  const startEditBenefits = () => {
    setBenefitList((benefits ?? []).map(b => ({ name: b.name, description: b.description ?? '' })))
    setEditingBenefits(true)
  }
  const saveBenefits = () => {
    upsertBenefits.mutate(
      benefitList.filter(r => r.name.trim()).map(r => ({ name: r.name.trim(), description: r.description.trim() || null })),
      { onSuccess: () => setEditingBenefits(false) }
    )
  }

  return (
    <>
      <div className="max-w-4xl space-y-6">

        {/* Back */}
        <button
          onClick={() => navigate(backPath)}
          className="text-xs text-text-3 hover:text-text-1 transition-colors flex items-center gap-1"
        >
          ← {backLabel}
        </button>

        {/* ── Header ────────────────────────────────────────── */}
        <div className="flex items-start gap-5">
          <AvatarUpload employeeId={data.id} name={name} avatarUrl={p?.avatarUrl ?? null} />

          <div className="flex-1 min-w-0 pt-1">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-semibold text-text-1 leading-tight">{name}</h1>
                {p?.jobTitle && <p className="text-sm text-text-2 mt-0.5">{p.jobTitle}</p>}
                <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                  <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium ${roleClass}`}>
                    {roleLabel}
                  </span>
                  <span className={isEffectivelyActive ? 'badge-active' : 'badge-unplaced'}>
                    {isEffectivelyActive ? 'Aktiv' : 'Inaktiv'}
                  </span>
                  {pendingTermination && (
                    <span className="text-[11px] text-warning">
                      Avslutas {format(new Date(data.terminationDate! + 'T00:00:00'), 'd MMM yyyy', { locale: sv })}
                    </span>
                  )}
                </div>
              </div>

              <Button variant="secondary" size="sm" onClick={() => setEditProfile(true)}>
                Redigera profil
              </Button>
            </div>
          </div>
        </div>

        {/* ── Tabs ─────────────────────────────────────────── */}
        <div className="space-y-5">
          <TabBar active={activeTab} onChange={setActiveTab} tabs={tabs} />

          {/* ── Profil ─────────────────────────────────────── */}
          {activeTab === 'profil' && (
            <div className="space-y-4">
              <SectionCard title="Personlig information">
                <div className="grid grid-cols-2 gap-x-8 gap-y-5">
                  <ProfileField label="Förnamn"       value={p?.firstName} />
                  <ProfileField label="Efternamn"     value={p?.lastName} />
                  <ProfileField label="E-post"        value={data.email} />
                  <ProfileField label="Telefon"       value={p?.phone} />
                  <ProfileField label="Adress"        value={p?.address} />
                  <ProfileField label="Nödkontakt"    value={p?.emergencyContact} />
                  <ProfileField
                    label="Startdatum"
                    value={p?.startDate ? format(new Date(p.startDate), 'd MMM yyyy', { locale: sv }) : null}
                  />
                  <ProfileField
                    label="Födelsedatum"
                    value={p?.birthDate ? format(new Date(p.birthDate), 'd MMM yyyy', { locale: sv }) : null}
                  />
                  {(isSuperAdmin || isAdmin) && (
                    <ProfileField
                      label="Anställningsform"
                      value={data.salaryForm === 'MAN' ? 'Månadsanställd' : data.salaryForm === 'TIM' ? 'Timanställd' : null}
                    />
                  )}
                </div>
              </SectionCard>

              <div className="grid grid-cols-2 gap-4">
                <SkillsSection employeeId={data.id} />
                <OnboardingInfoSection employeeId={data.id} />
              </div>

              <SectionCard title="Utbildning">
                {!(data.education?.length) ? (
                  <p className="text-[13px] text-text-3">Ingen utbildning tillagd ännu.</p>
                ) : (
                  <div>
                    {data.education.map((e, i) => (
                      <div key={e.id} className="flex items-start gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
                        <div className={`w-2 h-2 rounded-full mt-[5px] shrink-0 ${EDU_COLORS[i % EDU_COLORS.length]}`} />
                        <div>
                          <p className="text-[13px] font-medium text-text-1">{e.institution}</p>
                          <p className="text-[12px] text-text-2 mt-0.5">{e.degree} · {e.field}</p>
                          <p className="text-[11px] text-text-3 mt-0.5">{e.startYear} – {e.endYear ?? 'pågående'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          )}

          {/* ── Uppdrag ────────────────────────────────────── */}
          {activeTab === 'uppdrag' && (
            <div className="space-y-4">
              <SectionCard
                title="Nuvarande uppdrag"
                action={!data.currentAssignment ? <GhostBtn onClick={() => setAssignOpen(true)}>Tilldela uppdrag</GhostBtn> : undefined}
              >
                {data.currentAssignment ? (() => {
                  const a = data.currentAssignment
                  const isEnded = a.status === 'ENDED'
                  return (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-medium text-text-1">{a.projectName}</p>
                        <p className="text-[12px] text-text-2 mt-0.5">{a.companyName}</p>
                        <p className="text-[11px] text-text-3 mt-0.5">
                          {a.startDate > today ? 'Startar' : 'Startade'}{' '}
                          {format(new Date(a.startDate + 'T00:00:00'), 'd MMM yyyy', { locale: sv })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={isEnded ? 'badge-ended' : 'badge-active'}>
                          {isEnded ? 'Avslutad' : 'Aktiv'}
                        </span>
                        {isEnded ? (
                          <GhostBtn
                            onClick={() => {
                              endMutation.mutate(
                                { id: a.id, endDate: a.endDate ?? format(new Date(), 'yyyy-MM-dd') },
                                { onSuccess: () => showToast('Konsulten är nu oplacerad', 'success') }
                              )
                            }}
                            disabled={endMutation.isPending}
                          >
                            Flytta till oplacerade
                          </GhostBtn>
                        ) : (
                          <ThreeDotsMenu items={[
                            { label: 'Avsluta uppdrag', onClick: () => setEndAssignment(true), variant: 'danger' },
                          ]} />
                        )}
                      </div>
                    </div>
                  )
                })() : (
                  <p className="text-[13px] text-text-3">Ingen aktiv placering</p>
                )}
              </SectionCard>

              <SectionCard title="Uppdragshistorik">
                {!(data.assignments?.length) ? (
                  <p className="text-[13px] text-text-3">Inga uppdrag ännu.</p>
                ) : (
                  <div>
                    {data.assignments.map(a => (
                      <div key={a.id} className="flex items-center justify-between gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
                        <div>
                          <p className="text-[13px] font-medium text-text-1">{a.projectName}</p>
                          <p className="text-[12px] text-text-2 mt-0.5">{a.companyName}</p>
                          <p className="text-[11px] text-text-3 mt-0.5">
                            {format(new Date(a.startDate), 'MMM yyyy')} –{' '}
                            {a.endDate ? format(new Date(a.endDate), 'MMM yyyy') : 'pågående'}
                          </p>
                        </div>
                        <span className={a.status === 'ACTIVE' ? 'badge-active' : 'badge-ended'}>
                          {a.status === 'ACTIVE' ? 'Aktiv' : 'Avslutad'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>
            </div>
          )}

          {/* ── Intervjuer ─────────────────────────────────── */}
          {activeTab === 'intervjuer' && (
            <div className="space-y-4">
              <SectionCard title={`Intervjuhistorik (${interviews.length})`}>
                {interviewsLoading ? (
                  <div className="flex justify-center py-4"><span className="text-xs text-text-3">Laddar…</span></div>
                ) : interviews.length === 0 ? (
                  <p className="text-[13px] text-text-3">Inga intervjuer registrerade.</p>
                ) : (
                  <div>
                    {interviews.map((iv: InterviewDto) => {
                      const d = new Date(iv.scheduledAt)
                      const dateStr = d.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', year: 'numeric' })
                      const timeStr = d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
                      const outcomeMap: Record<string, string> = {
                        SUCCESSFUL:          'Intervju klarad',
                        DECLINED_BY_CLIENT:  'Klienten avböjde',
                        CONSULTANT_DECLINED: 'Konsulten avböjde',
                        NO_RESPONSE:         'Inget svar',
                      }
                      const statusColor = iv.status === 'COMPLETED'
                        ? 'text-text-3'
                        : iv.status === 'AWAITING_FEEDBACK'
                        ? 'text-warning'
                        : 'text-purple-light'
                      return (
                        <div key={iv.id} className="flex items-start justify-between gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-text-1">{iv.clientName}</p>
                            {iv.position && (
                              <p className="text-[11px] text-text-3 mt-0.5">{iv.position}</p>
                            )}
                            <p className="text-[11px] text-text-3 mt-0.5">{dateStr} · {timeStr} · {iv.location}</p>
                            {iv.interviewerName && (
                              <p className="text-[11px] text-text-3 mt-0.5">
                                {iv.interviewerName}{iv.interviewerRole ? ` · ${iv.interviewerRole}` : ''}
                              </p>
                            )}
                            {iv.outcome && (
                              <p className="text-[11px] text-text-2 mt-0.5">{outcomeMap[iv.outcome] ?? iv.outcome}</p>
                            )}
                            {iv.comments.length > 0 && (
                              <div className="mt-1.5 space-y-1">
                                {iv.comments.map(c => (
                                  <p key={c.id} className="text-[11px] text-text-2">
                                    <span className="font-medium text-text-3">{c.authorName}: </span>
                                    <span className="whitespace-pre-wrap">{c.content}</span>
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                          <span className={`text-[11px] font-medium shrink-0 mt-0.5 ${statusColor}`}>
                            {iv.status === 'BOOKED' ? 'Bokad' : iv.status === 'AWAITING_FEEDBACK' ? 'Väntar' : 'Klar'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </SectionCard>
            </div>
          )}

          {/* ── Resurser ───────────────────────────────────── */}
          {activeTab === 'resurser' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">

                {/* Benefits */}
                <SectionCard
                  title="Förmåner"
                  action={
                    !editingBenefits ? (
                      <GhostBtn onClick={startEditBenefits}>
                        {(benefits?.length ?? 0) > 0 ? 'Redigera' : 'Lägg till'}
                      </GhostBtn>
                    ) : undefined
                  }
                >
                  {editingBenefits ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2 mb-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-text-3">Förmån</p>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-text-3">Värde</p>
                      </div>
                      {benefitList.map((row, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <input
                            className="field-input flex-1 text-xs py-1.5"
                            placeholder="t.ex. Friskvårdsbidrag"
                            value={row.name}
                            onChange={e => setBenefitList(l => l.map((r, idx) => idx === i ? { ...r, name: e.target.value } : r))}
                          />
                          <input
                            className="field-input flex-1 text-xs py-1.5"
                            placeholder="t.ex. 5 000 kr / år"
                            value={row.description}
                            onChange={e => setBenefitList(l => l.map((r, idx) => idx === i ? { ...r, description: e.target.value } : r))}
                          />
                          <button
                            onClick={() => setBenefitList(l => l.filter((_, idx) => idx !== i))}
                            className="text-text-3 hover:text-danger transition-colors text-base leading-none"
                          >×</button>
                        </div>
                      ))}
                      <button onClick={() => setBenefitList(l => [...l, { name: '', description: '' }])} className="text-xs text-purple-light hover:underline">
                        + Lägg till förmån
                      </button>
                      <div className="flex gap-2 pt-1">
                        <button
                          onClick={saveBenefits}
                          disabled={upsertBenefits.isPending}
                          className="text-xs bg-purple text-white px-3 py-1.5 rounded-lg hover:bg-purple/90 transition-colors disabled:opacity-50"
                        >
                          {upsertBenefits.isPending ? 'Sparar…' : 'Spara'}
                        </button>
                        <GhostBtn onClick={() => setEditingBenefits(false)}>Avbryt</GhostBtn>
                      </div>
                    </div>
                  ) : !benefits?.length ? (
                    <p className="text-[13px] text-text-3">Inga förmåner tillagda ännu.</p>
                  ) : (
                    <div className="space-y-3">
                      {(benefits as BenefitDto[]).map(b => (
                        <div key={b.id} className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-bg flex items-center justify-center shrink-0 text-base leading-none">
                            {benefitIcon(b.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-text-1">{b.name}</p>
                            {b.description && <p className="text-[11px] text-text-3">{b.description}</p>}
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
                    onUpload={file => uploadContract.mutate(file)}
                  />
                  <DocumentRow
                    name="CV"
                    fileData={cvData}
                    isLoading={cvLoading}
                    isPending={uploadCV.isPending}
                    onUpload={file => uploadCV.mutate(file)}
                  />
                </SectionCard>

              </div>

              <HardwareSection employeeId={data.id} canEdit={true} />
            </div>
          )}

          {/* ── Admin ──────────────────────────────────────── */}
          {activeTab === 'admin' && (
            <div className="space-y-4">
              <SectionCard title="Onboarding">
                <OnboardingChecklist employeeId={data.id} />
              </SectionCard>

              {isSuperAdmin && (
                <FortnoxSection
                  employeeId={data.id}
                  fortnoxEmployeeId={data.fortnoxEmployeeId}
                  fortnoxCreateError={data.fortnoxCreateError}
                  isSuperAdmin={isSuperAdmin}
                />
              )}
            </div>
          )}

        </div>
      </div>

      {editProfile && (
        <EditProfileModal employee={data} isAdmin={true} onClose={() => setEditProfile(false)} />
      )}

      {assignOpen && (() => {
        const initials = (p ? `${p.firstName[0]}${p.lastName[0]}` : name.slice(0, 2)).toUpperCase()
        const unplaced: UnplacedDto = {
          employeeId: data.id, fullName: name, initials,
          jobTitle: p?.jobTitle ?? null, avatarUrl: p?.avatarUrl ?? null,
          lastPlacedClient: null, lastPlacedDate: null,
        }
        return <AssignConsultantModal employee={unplaced} onClose={() => setAssignOpen(false)} />
      })()}

      {endAssignment && data.currentAssignment && (() => {
        const a = data.currentAssignment
        const initials = (p ? `${p.firstName[0]}${p.lastName[0]}` : name.slice(0, 2)).toUpperCase()
        const dto: AssignmentDto = {
          id: a.id, employeeId: a.employeeId, fullName: name, initials,
          jobTitle: p?.jobTitle ?? null, avatarUrl: p?.avatarUrl ?? null,
          clientId: a.clientId, companyName: a.companyName, projectName: a.projectName, hourlyRate: null,
          startDate: a.startDate, endDate: a.endDate, status: 'ACTIVE',
        }
        return <EndAssignmentConfirmModal assignment={dto} onClose={() => setEndAssignment(false)} />
      })()}
    </>
  )
}
