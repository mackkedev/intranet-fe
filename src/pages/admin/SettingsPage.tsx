import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'
import clsx from 'clsx'
import { Button, Spinner, Modal } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useFortnoxStatus, useFortnoxAuthUrl, useFortnoxDisconnect } from '@/hooks/useFortnox'
import { useEmployees, useUpdateEmployeeRole, useSetEmployeeActive } from '@/hooks/useEmployees'
import { useAllEmployeeFeatures, useUpdateEmployeeFeatures } from '@/hooks/useFeatures'
import { useCategories, useCreateCategory, useUpdateCategory, useDeleteCategory } from '@/hooks/useCategories'
import { OnboardingTemplatePage } from '@/pages/admin/OnboardingTemplatePage'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import type { ThemePreference, Category, EmployeeFeatures, FeatureKey } from '@/types'
import { Avatar } from '@/components/ui/Avatar'
import { DeactivateEmployeeModal } from '@/components/employees/DeactivateEmployeeModal'
import { formatSwedishDate } from '@/lib/dateUtils'
import type { Employee, Role } from '@/types'

// ── Types ──────────────────────────────────────────────────────

type Section =
  | 'utseende'
  | 'kategorier'
  | 'onboarding'
  | 'integrationer'
  | 'användare'
  | 'funktioner'

// ── Constants ──────────────────────────────────────────────────

const OAUTH_STEPS    = ['Klicka Anslut', 'Logga in i Fortnox', 'Godkänn åtkomst', 'Klar']
const POLL_TIMEOUT   = 5 * 60 * 1000

// ── Helpers ────────────────────────────────────────────────────

function isExpiringSoon(dateStr: string | null): boolean {
  if (!dateStr) return false
  const expiry = new Date(dateStr)
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() + 7)
  return expiry < cutoff
}

// ── Settings card ──────────────────────────────────────────────

function SettingsCard({
  title,
  description,
  children,
  action,
}: {
  title:        string
  description?: string
  children:     React.ReactNode
  action?:      React.ReactNode
}) {
  return (
    <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
      <div className="px-5 py-4 flex items-start justify-between gap-4 border-b border-subtle">
        <div>
          <p className="text-sm font-semibold text-text-1">{title}</p>
          {description && <p className="text-xs text-text-3 mt-0.5">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}


// ── Role management ────────────────────────────────────────────

function RoleBadge({ role }: { role: Role }) {
  if (role === 'SUPERADMIN')
    return <span className="badge-superadmin">Superadmin</span>
  if (role === 'ADMIN')
    return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-purple-bg text-purple-light border border-purple/20">Admin</span>
  return <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-bg-hover text-text-2 border border-subtle">Anställd</span>
}

function ConfirmModal({ message, onConfirm, onClose, loading }: {
  message:   string
  onConfirm: () => void
  onClose:   () => void
  loading:   boolean
}) {
  return (
    <Modal
      title="Bekräfta ändring"
      onClose={onClose}
      disableBackdropClose
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Avbryt</Button>
          <Button onClick={onConfirm} loading={loading}>Bekräfta</Button>
        </>
      }
    >
      <p className="text-sm text-text-2">{message}</p>
    </Modal>
  )
}

function EmployeeRow({ emp, currentUserId, isSuperAdmin }: {
  emp:           Employee
  currentUserId: string
  isSuperAdmin:  boolean
}) {
  const { showToast } = useToast()
  const roleMut   = useUpdateEmployeeRole(emp.id)
  const activeMut = useSetEmployeeActive(emp.id)

  const [roleConfirm,    setRoleConfirm]    = useState<'ADMIN' | 'EMPLOYEE' | null>(null)
  const [activeConfirm,  setActiveConfirm]  = useState<boolean | null>(null)
  const [deactivateOpen, setDeactivateOpen] = useState(false)

  const isSelf = emp.id === currentUserId
  const name   = emp.profile ? `${emp.profile.firstName} ${emp.profile.lastName}` : emp.email

  function confirmRole() {
    if (roleConfirm === null) return
    roleMut.mutate(roleConfirm, {
      onSuccess: () => { showToast(`${name} är nu ${roleConfirm === 'ADMIN' ? 'Admin' : 'Anställd'}`, 'success'); setRoleConfirm(null) },
      onError:   () => { showToast('Något gick fel', 'error'); setRoleConfirm(null) },
    })
  }

  function confirmActive() {
    if (activeConfirm === null) return
    activeMut.mutate(activeConfirm, {
      onSuccess: () => { showToast(`${name} är nu ${activeConfirm ? 'aktiverad' : 'inaktiverad'}`, 'success'); setActiveConfirm(null) },
      onError:   () => { showToast('Något gick fel', 'error'); setActiveConfirm(null) },
    })
  }

  return (
    <>
      <tr className="border-b border-subtle last:border-0 hover:bg-bg-hover/50 transition-colors">
        <td className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Avatar name={name} avatarUrl={emp.profile?.avatarUrl ?? null} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-text-1 truncate">{name}</p>
              <p className="text-xs text-text-3 truncate">{emp.email}</p>
              {emp.employmentEndDate && (
                <p className="text-xs text-text-3 mt-0.5">
                  Avslutas {format(parseISO(emp.employmentEndDate), 'd MMM', { locale: sv })}
                </p>
              )}
            </div>
          </div>
        </td>
        <td className="px-4 py-3"><RoleBadge role={emp.role} /></td>
        <td className="px-4 py-3">
          <span className={emp.isActive ? 'badge-active' : 'badge-unplaced'}>
            {emp.isActive ? 'Aktiv' : 'Inaktiv'}
          </span>
        </td>
        <td className="px-4 py-3">
          {emp.role === 'SUPERADMIN' || isSelf ? (
            <span className="text-xs text-text-3">—</span>
          ) : emp.role === 'ADMIN' ? (
            <button onClick={() => setRoleConfirm('EMPLOYEE')} className="text-xs font-medium text-warning hover:underline">
              Degradera till Anställd
            </button>
          ) : (
            <button onClick={() => setRoleConfirm('ADMIN')} className="text-xs font-medium text-purple-light hover:underline">
              Promota till Admin
            </button>
          )}
        </td>
        <td className="px-4 py-3">
          {isSelf ? (
            <span className="text-xs text-text-3">—</span>
          ) : emp.isActive ? (
            isSuperAdmin ? (
              <button onClick={() => setDeactivateOpen(true)} className="text-xs font-medium text-danger hover:underline">
                Inaktivera
              </button>
            ) : (
              <span className="text-xs text-text-3">—</span>
            )
          ) : (
            <button onClick={() => setActiveConfirm(true)} className="text-xs font-medium text-success hover:underline">
              Aktivera
            </button>
          )}
        </td>
      </tr>

      {roleConfirm !== null && (
        <ConfirmModal
          message={roleConfirm === 'ADMIN'
            ? `Promota ${name} till Admin? De får tillgång till alla adminfunktioner.`
            : `Degradera ${name} till Anställd? De förlorar sina adminrättigheter.`}
          onConfirm={confirmRole}
          onClose={() => setRoleConfirm(null)}
          loading={roleMut.isPending}
        />
      )}
      {activeConfirm !== null && (
        <ConfirmModal
          message={`Aktivera ${name}? De kan då logga in igen.`}
          onConfirm={confirmActive}
          onClose={() => setActiveConfirm(null)}
          loading={activeMut.isPending}
        />
      )}
      <DeactivateEmployeeModal employee={emp} isOpen={deactivateOpen} onClose={() => setDeactivateOpen(false)} />
    </>
  )
}

// ── Category components ────────────────────────────────────────

function CategoryRow({ cat }: { cat: Category }) {
  const [editing,   setEditing]   = useState(false)
  const [editValue, setEditValue] = useState(cat.name)
  const [deleting,  setDeleting]  = useState(false)
  const { showToast } = useToast()
  const updateMut = useUpdateCategory(cat.id, cat.type)

  function handleSave() {
    const trimmed = editValue.trim()
    if (!trimmed) return
    updateMut.mutate(trimmed, {
      onSuccess: () => { showToast('Kategori uppdaterad', 'success'); setEditing(false) },
      onError:   () => showToast('Något gick fel', 'error'),
    })
  }

  return (
    <>
      <div className="flex items-center px-4 py-2.5 border-b border-subtle last:border-0 hover:bg-bg-hover/50 transition-colors">
        {editing ? (
          <>
            <input
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter')  handleSave()
                if (e.key === 'Escape') { setEditing(false); setEditValue(cat.name) }
              }}
              className="flex-1 text-sm bg-bg-input border border-subtle rounded px-2 py-1 text-text-1 focus:outline-none focus:border-purple/50"
              autoFocus
            />
            <button onClick={handleSave} disabled={updateMut.isPending} className="ml-2 p-1.5 text-success hover:bg-success-bg rounded transition-colors" title="Spara">
              <IconCheckSmall />
            </button>
            <button onClick={() => { setEditing(false); setEditValue(cat.name) }} className="p-1.5 text-text-3 hover:bg-bg-hover rounded transition-colors" title="Avbryt">
              <IconXSmall />
            </button>
          </>
        ) : (
          <>
            <span className="flex-1 text-text-1" style={{ fontSize: 13 }}>{cat.name}</span>
            <button onClick={() => { setEditValue(cat.name); setEditing(true) }} className="p-1.5 text-text-3 hover:text-text-1 hover:bg-bg-hover rounded transition-colors" title="Redigera">
              <IconPencilSmall />
            </button>
            <button onClick={() => setDeleting(true)} className="p-1.5 text-text-3 hover:text-danger hover:bg-danger-bg rounded transition-colors" title="Ta bort">
              <IconTrashSmall />
            </button>
          </>
        )}
      </div>
      {deleting && <CategoryDeleteDialog cat={cat} onClose={() => setDeleting(false)} />}
    </>
  )
}

function CategoryDeleteDialog({ cat, onClose }: { cat: Category; onClose: () => void }) {
  const { showToast } = useToast()
  const deleteMut     = useDeleteCategory(cat.type)
  return (
    <Modal
      title="Ta bort kategori?"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleteMut.isPending}>Avbryt</Button>
          <Button variant="danger" loading={deleteMut.isPending} onClick={() => deleteMut.mutate(cat.id, { onSuccess: () => { showToast('Kategori borttagen', 'success'); onClose() }, onError: () => showToast('Något gick fel', 'error') })}>
            Ta bort
          </Button>
        </>
      }
    >
      <p className="text-sm text-text-2">
        Är du säker? Kategorin <span className="font-medium text-text-1">{cat.name}</span> tas bort från alla nyheter och event.
      </p>
    </Modal>
  )
}

type CatTab = 'NEWS' | 'FAQ'

function CategoryTabContent({ type }: { type: 'NEWS' | 'FAQ' }) {
  const [showAdd, setShowAdd] = useState(false)
  const [newName, setNewName] = useState('')
  const { showToast } = useToast()
  const { data: categories, isLoading } = useCategories(type)
  const createMut = useCreateCategory()

  function handleAdd() {
    const trimmed = newName.trim()
    if (!trimmed) return
    createMut.mutate({ name: trimmed, type }, {
      onSuccess: () => { showToast('Kategori skapad', 'success'); setNewName(''); setShowAdd(false) },
      onError:   () => showToast('Något gick fel', 'error'),
    })
  }

  return (
    <div className="rounded-lg border border-subtle overflow-hidden">
      {isLoading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <>
          {!categories?.length && !showAdd && (
            <p className="text-sm text-text-3 text-center py-6 border-b border-subtle">
              Inga kategorier ännu — lägg till den första
            </p>
          )}
          {categories?.map(cat => <CategoryRow key={cat.id} cat={cat} />)}
        </>
      )}
      {showAdd ? (
        <div className="flex items-center gap-2 px-4 py-2.5 border-t border-subtle">
          <input
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter')  handleAdd()
              if (e.key === 'Escape') { setShowAdd(false); setNewName('') }
            }}
            placeholder="Kategorinamn..."
            className="flex-1 text-sm bg-bg-input border border-subtle rounded px-2 py-1 text-text-1 focus:outline-none focus:border-purple/50"
            autoFocus
          />
          <button onClick={handleAdd} disabled={createMut.isPending} className="p-1.5 text-success hover:bg-success-bg rounded transition-colors"><IconCheckSmall /></button>
          <button onClick={() => { setShowAdd(false); setNewName('') }} className="p-1.5 text-text-3 hover:bg-bg-hover rounded transition-colors"><IconXSmall /></button>
        </div>
      ) : (
        <button
          onClick={() => setShowAdd(true)}
          className="w-full flex items-center gap-1.5 px-4 py-2.5 text-sm text-text-3 hover:text-text-1 hover:bg-bg-hover/50 transition-colors border-t border-subtle"
        >
          <span>+</span><span>Lägg till kategori</span>
        </button>
      )}
    </div>
  )
}

// ── Feature access ─────────────────────────────────────────────

const FEATURES: { key: FeatureKey; label: string }[] = [
  { key: 'vacation',   label: 'Ledighet'   },
  { key: 'timeReport', label: 'Tidrapport' },
]

function FeatureToggle({ enabled, disabled, onToggle }: {
  enabled:  boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      disabled={disabled}
      onClick={onToggle}
      className={[
        'relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none',
        disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
        enabled  ? 'bg-purple' : 'bg-bg-hover border border-subtle',
      ].join(' ')}
    >
      <span className={[
        'pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform',
        enabled ? 'translate-x-4' : 'translate-x-0',
      ].join(' ')} />
    </button>
  )
}

function FeatureRow({ emp, featureMap, onError }: {
  emp:        Employee
  featureMap: Map<string, EmployeeFeatures>
  onError:    () => void
}) {
  const serverState = featureMap.get(emp.id) ?? { vacation: false, timeReport: false }
  const [local, setLocal] = useState<EmployeeFeatures>(serverState)
  const mut  = useUpdateEmployeeFeatures(emp.id)
  const name = emp.profile ? `${emp.profile.firstName} ${emp.profile.lastName}` : emp.email

  useEffect(() => {
    setLocal(serverState)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverState.vacation, serverState.timeReport])

  function toggle(key: FeatureKey) {
    const next = !local[key]
    setLocal(prev => ({ ...prev, [key]: next }))
    mut.mutate({ [key]: next }, {
      onError: () => { setLocal(prev => ({ ...prev, [key]: !next })); onError() },
    })
  }

  return (
    <tr className="border-b border-subtle last:border-0 hover:bg-bg-hover/50 transition-colors">
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <Avatar name={name} avatarUrl={emp.profile?.avatarUrl ?? null} size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-text-1 truncate">{name}</p>
            <p className="text-xs text-text-3 truncate">{emp.email}</p>
          </div>
        </div>
      </td>
      {FEATURES.map(f => (
        <td key={f.key} className="px-4 py-3 text-center">
          <FeatureToggle enabled={local[f.key]} disabled={mut.isPending} onToggle={() => toggle(f.key)} />
        </td>
      ))}
    </tr>
  )
}

// ── Info row ───────────────────────────────────────────────────

function InfoRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-text-3 w-28 shrink-0 text-xs">{label}</span>
      <span className={clsx('text-xs', warn ? 'text-warning' : 'text-text-2')}>{value}</span>
      {warn && <span className="text-warning text-[10px]">⚠ Snart utgånget</span>}
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const qc            = useQueryClient()
  const { showToast } = useToast()
  const { employee, isSuperAdmin, isAdmin } = useAuth()

  const [activeSection,    setActiveSection]    = useState<Section>(isSuperAdmin ? 'användare' : 'kategorier')
  const [catTab,           setCatTab]           = useState<CatTab>('NEWS')
  const [oauthStep,        setOauthStep]        = useState(0)
  const [polling,          setPolling]          = useState(false)
  const [disconnectConfirm, setDisconnectConfirm] = useState(false)

  const { data: fortnox,   isLoading: fortnoxLoading } = useFortnoxStatus({ refetchInterval: polling ? 3000 : false })
  const { data: employees, isLoading: empLoading }      = useEmployees()
  const { data: allFeatures }                           = useAllEmployeeFeatures()
  const authUrlQuery   = useFortnoxAuthUrl()
  const disconnectMut  = useFortnoxDisconnect()

  useEffect(() => {
    if (polling && fortnox?.connected) {
      setPolling(false); setOauthStep(0)
      showToast('Fortnox ansluten!', 'success')
      qc.invalidateQueries({ queryKey: ['fortnox-status'] })
    }
  }, [polling, fortnox?.connected, qc, showToast])

  useEffect(() => {
    if (!polling) return
    const t = setTimeout(() => {
      setPolling(false); setOauthStep(1)
      showToast('Timeout — kunde inte verifiera anslutning. Försök igen.', 'error')
    }, POLL_TIMEOUT)
    return () => clearTimeout(t)
  }, [polling, showToast])

  useEffect(() => {
    if (searchParams.get('fortnox') === 'connected') {
      qc.invalidateQueries({ queryKey: ['fortnox-status'] })
      showToast('Fortnox ansluten!', 'success')
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, qc, showToast, setSearchParams])

  async function handleOpenFortnox() {
    // Open a blank tab immediately (must happen synchronously in the click handler
    // or browsers will block it as a popup). Then navigate it once we have the URL.
    const win = window.open('about:blank', '_blank')
    const result = await authUrlQuery.refetch()
    if (result.data && win) {
      win.location.href = result.data
      setOauthStep(2); setPolling(true)
    } else {
      win?.close()
    }
  }

  const { preference, setTheme } = useTheme()

  const sorted = [...(employees ?? [])].sort((a, b) => {
    const order: Record<Role, number> = { SUPERADMIN: 0, ADMIN: 1, EMPLOYEE: 2 }
    return order[a.role] - order[b.role]
  })

  const featureMap = new Map<string, EmployeeFeatures>(
    (allFeatures ?? []).map(f => [f.employeeId, { vacation: f.vacation, timeReport: f.timeReport }])
  )

  const activeStepIndex = oauthStep === 2 ? 1 : 0

  const tabs: { id: Section; label: string; show: boolean }[] = [
    { id: 'användare',     label: 'Användare',        show: isSuperAdmin },
    { id: 'funktioner',    label: 'Funktionsåtkomst', show: isSuperAdmin },
    { id: 'kategorier',    label: 'Kategorier',       show: isAdmin || isSuperAdmin },
    { id: 'onboarding',    label: 'Onboarding',       show: isAdmin || isSuperAdmin },
    { id: 'integrationer', label: 'Integrationer',    show: isSuperAdmin },
    { id: 'utseende',      label: 'Utseende',         show: true },
  ]

  return (
    <div className="max-w-4xl">

      {/* Header */}
      <div className="mb-5">
        <h1 className="text-xl font-semibold text-text-1">Inställningar</h1>
        <p className="text-sm text-text-3 mt-0.5">Hantera integrationer, roller och kontostatus</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-subtle mb-6">
        {tabs.filter(t => t.show).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSection(tab.id)}
            className={[
              'px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
              activeSection === tab.id
                ? 'border-purple text-purple-light'
                : 'border-transparent text-text-3 hover:text-text-1',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="space-y-4">

          {/* Utseende */}
          {activeSection === 'utseende' && (
            <SettingsCard title="Utseende" description="Välj hur appen ska se ut">
              <div className="grid grid-cols-3 gap-3">
                {([
                  { value: 'LIGHT',  label: 'Ljust',         icon: <IconSun />     },
                  { value: 'DARK',   label: 'Mörkt',         icon: <IconMoon />    },
                  { value: 'SYSTEM', label: 'Följ systemet', icon: <IconMonitorLg />},
                ] as { value: ThemePreference; label: string; icon: React.ReactNode }[]).map(opt => {
                  const active = preference === opt.value
                  return (
                    <button
                      key={opt.value}
                      onClick={() => setTheme(opt.value)}
                      className={[
                        'flex flex-col items-center gap-3 rounded-xl border px-4 py-5 transition-colors',
                        active
                          ? 'border-purple/50 bg-purple-bg'
                          : 'border-subtle bg-bg hover:bg-bg-hover',
                      ].join(' ')}
                    >
                      <span className={active ? 'text-purple-light' : 'text-text-3'}>{opt.icon}</span>
                      <span className={['text-[13px] font-medium', active ? 'text-text-1' : 'text-text-2'].join(' ')}>
                        {opt.label}
                      </span>
                    </button>
                  )
                })}
              </div>
              {preference === 'SYSTEM' && (
                <p className="text-xs text-text-3 mt-3">Anpassar sig automatiskt efter ditt operativsystems inställning.</p>
              )}
            </SettingsCard>
          )}

          {/* Kategorier */}
          {activeSection === 'kategorier' && (
            <SettingsCard title="Kategorier" description="Hantera kategorier för nyheter och FAQ">
              <div className="flex gap-1 border-b border-subtle mb-4 -mx-5 px-5">
                {([{ key: 'NEWS' as CatTab, label: 'Nyheter' }, { key: 'FAQ' as CatTab, label: 'FAQ' }]).map(t => (
                  <button
                    key={t.key}
                    onClick={() => setCatTab(t.key)}
                    className={[
                      'px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
                      catTab === t.key
                        ? 'border-purple text-purple-light'
                        : 'border-transparent text-text-3 hover:text-text-1',
                    ].join(' ')}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <CategoryTabContent type={catTab} />
            </SettingsCard>
          )}

          {/* Onboarding */}
          {activeSection === 'onboarding' && (
            <SettingsCard title="Onboarding-mall" description="Välkomstmeddelande och checklista för nya anställda">
              <OnboardingTemplatePage />
            </SettingsCard>
          )}

          {/* Integrationer */}
          {activeSection === 'integrationer' && isSuperAdmin && (
            <SettingsCard
              title="Fortnox"
              description={fortnox?.connected
                ? 'Löneunderlag skickas automatiskt när anställda klarmarkerar'
                : 'Koppla ditt Fortnox-konto för att skicka löneunderlag automatiskt'}
              action={
                fortnoxLoading ? <Spinner size="sm" /> : fortnox?.connected ? (
                  <div className="flex items-center gap-2">
                    <span className="badge-active">Ansluten</span>
                    <Button variant="secondary" size="sm" onClick={() => setDisconnectConfirm(true)}>
                      Koppla från
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-bg-hover text-text-3 border border-subtle">Ej ansluten</span>
                    <Button variant="primary" size="sm" onClick={() => setOauthStep(o => o === 0 ? 1 : 0)}>
                      Anslut Fortnox
                    </Button>
                  </div>
                )
              }
            >
              {fortnox?.connected && (
                <div className="rounded-lg bg-bg border border-subtle px-4 py-3 space-y-2 mb-4">
                  {fortnox.organisationName && <InfoRow label="Organisation" value={fortnox.organisationName} />}
                  {fortnox.connectedAt      && <InfoRow label="Ansluten"     value={formatSwedishDate(fortnox.connectedAt)} />}
                  {fortnox.tokenExpiresAt   && (
                    <InfoRow label="Token går ut" value={formatSwedishDate(fortnox.tokenExpiresAt)} warn={isExpiringSoon(fortnox.tokenExpiresAt)} />
                  )}
                  {fortnox.scope && <InfoRow label="Scope" value={fortnox.scope} />}
                </div>
              )}

              {oauthStep > 0 && !fortnox?.connected && (
                <div className="border border-subtle rounded-lg p-5 bg-bg space-y-5">
                  <div className="flex items-start gap-0">
                    {OAUTH_STEPS.map((label, i) => {
                      const done = i < activeStepIndex, current = i === activeStepIndex
                      return (
                        <div key={i} className="flex items-center flex-1 last:flex-none">
                          <div className="flex flex-col items-center gap-1.5">
                            <div className={clsx(
                              'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                              done    ? 'bg-success-bg text-success border border-success/30'
                              : current ? 'bg-purple-bg text-purple-light border border-purple/40'
                              : 'bg-bg-hover text-text-3 border border-subtle'
                            )}>
                              {done ? '✓' : i + 1}
                            </div>
                            <span className={clsx('text-[10px] text-center leading-tight max-w-[56px]', done ? 'text-success' : current ? 'text-text-2' : 'text-text-3')}>
                              {label}
                            </span>
                          </div>
                          {i < OAUTH_STEPS.length - 1 && (
                            <div className={clsx('h-px flex-1 mx-1 mb-4', done ? 'bg-success/40' : 'bg-subtle')} />
                          )}
                        </div>
                      )
                    })}
                  </div>
                  <p className="text-xs text-text-3">
                    Ett nytt fönster öppnas där du loggar in på Fortnox och godkänner att intranätet får registrera löneunderlag åt dig.
                  </p>
                  {oauthStep === 2 && (
                    <div className="flex items-center gap-2 text-xs text-warning">
                      <Spinner size="sm" /><span>Väntar på bekräftelse från Fortnox...</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Button variant="primary" size="sm" loading={authUrlQuery.isFetching} onClick={handleOpenFortnox}>
                      {oauthStep === 2 ? 'Öppna igen →' : 'Öppna Fortnox →'}
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => { setOauthStep(0); setPolling(false) }}>
                      Avbryt
                    </Button>
                  </div>
                </div>
              )}

              {!oauthStep && !fortnox?.connected && (
                <p className="text-[13px] text-text-3">Klicka på "Anslut Fortnox" för att starta OAuth-flödet.</p>
              )}
            </SettingsCard>
          )}

          {disconnectConfirm && (
            <ConfirmModal
              message="Koppla från Fortnox? Löneunderlag kan inte längre skickas automatiskt. Du kan återansluta när som helst."
              onConfirm={() => {
                disconnectMut.mutate(undefined, {
                  onSuccess: () => {
                    showToast('Fortnox frånkopplat', 'success')
                    setDisconnectConfirm(false)
                    setOauthStep(0)
                    setPolling(false)
                  },
                  onError: () => {
                    showToast('Något gick fel', 'error')
                    setDisconnectConfirm(false)
                  },
                })
              }}
              onClose={() => setDisconnectConfirm(false)}
              loading={disconnectMut.isPending}
            />
          )}

          {/* Användare */}
          {activeSection === 'användare' && isSuperAdmin && (
            <SettingsCard title="Användarhantering" description="Hantera roller och kontostatus för alla anställda">
              {empLoading ? (
                <div className="flex justify-center py-12"><Spinner /></div>
              ) : (
                <div className="-mx-5 -mb-5 rounded-b-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-subtle text-left bg-bg/50">
                        <th className="px-4 py-3 text-xs font-medium text-text-3">Anställd</th>
                        <th className="px-4 py-3 text-xs font-medium text-text-3">Roll</th>
                        <th className="px-4 py-3 text-xs font-medium text-text-3">Status</th>
                        <th className="px-4 py-3 text-xs font-medium text-text-3">Rollbyte</th>
                        <th className="px-4 py-3 text-xs font-medium text-text-3">Konto</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sorted.map(emp => (
                        <EmployeeRow
                          key={emp.id}
                          emp={emp}
                          currentUserId={employee?.id ?? ''}
                          isSuperAdmin={isSuperAdmin}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SettingsCard>
          )}

          {/* Funktioner */}
          {activeSection === 'funktioner' && isSuperAdmin && !empLoading && (
            <SettingsCard title="Funktionsåtkomst" description="Styr vilka funktioner varje anställd kan använda">
              <div className="-mx-5 -mb-5 rounded-b-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-subtle text-left bg-bg/50">
                      <th className="px-4 py-3 text-xs font-medium text-text-3">Anställd</th>
                      {FEATURES.map(f => (
                        <th key={f.key} className="px-4 py-3 text-xs font-medium text-text-3 text-center">{f.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.filter(e => e.isActive).map(emp => (
                      <FeatureRow
                        key={emp.id}
                        emp={emp}
                        featureMap={featureMap}
                        onError={() => showToast('Något gick fel', 'error')}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </SettingsCard>
          )}

      </div>
    </div>
  )
}

// ── Icons ──────────────────────────────────────────────────────

function IconPencilSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11.5 2.5a1.5 1.5 0 0 1 2.121 2.121L5 13.243 2 14l.757-3L11.5 2.5z"/>
    </svg>
  )
}
function IconTrashSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="2 4 14 4"/>
      <path d="M13 4l-.867 9.534A1 1 0 0 1 11.138 14H4.862a1 1 0 0 1-.995-.466L3 4"/>
      <path d="M6.5 4V2.5h3V4"/>
    </svg>
  )
}
function IconCheckSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="2 8 6 12 14 4"/>
    </svg>
  )
}
function IconXSmall() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="3" y1="3" x2="13" y2="13"/>
      <line x1="13" y1="3" x2="3" y2="13"/>
    </svg>
  )
}
function IconSun() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="12" cy="12" r="4"/>
      <line x1="12" y1="2"  x2="12" y2="4"/>
      <line x1="12" y1="20" x2="12" y2="22"/>
      <line x1="4.22" y1="4.22"  x2="5.64" y2="5.64"/>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="2"  y1="12" x2="4"  y2="12"/>
      <line x1="20" y1="12" x2="22" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
      <line x1="18.36" y1="5.64"  x2="19.78" y2="4.22"/>
    </svg>
  )
}
function IconMoon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  )
}
function IconMonitorLg() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <path d="M8 21h8M12 17v4"/>
    </svg>
  )
}

