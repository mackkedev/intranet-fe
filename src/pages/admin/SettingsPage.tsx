import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'
import clsx from 'clsx'
import { Button, Spinner, Modal } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useFortnoxStatus, useFortnoxAuthUrl } from '@/hooks/useFortnox'
import { useEmployees, useUpdateEmployeeRole, useSetEmployeeActive } from '@/hooks/useEmployees'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/context/ThemeContext'
import type { ThemePreference } from '@/types'
import { Avatar } from '@/components/ui/Avatar'
import { DeactivateEmployeeModal } from '@/components/employees/DeactivateEmployeeModal'
import { formatSwedishDate } from '@/lib/dateUtils'
import type { Employee, Role } from '@/types'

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

// ── Role management components ────────────────────────────────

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

// ── Page ───────────────────────────────────────────────────────

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const qc            = useQueryClient()
  const { showToast } = useToast()
  const { employee, isSuperAdmin } = useAuth()

  const [oauthStep, setOauthStep] = useState(0)
  const [polling,   setPolling]   = useState(false)

  const { data: fortnox,   isLoading: fortnoxLoading } = useFortnoxStatus({ refetchInterval: polling ? 3000 : false })
  const { data: employees, isLoading: empLoading }      = useEmployees()
  const authUrlQuery = useFortnoxAuthUrl()

  // Polling — detect Fortnox connection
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

  // OAuth callback
  useEffect(() => {
    if (searchParams.get('fortnox') === 'connected') {
      qc.invalidateQueries({ queryKey: ['fortnox-status'] })
      showToast('Fortnox ansluten!', 'success')
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, qc, showToast, setSearchParams])

  async function handleOpenFortnox() {
    const result = await authUrlQuery.refetch()
    if (result.data) {
      window.open(result.data, '_blank', 'noopener,noreferrer')
      setOauthStep(2); setPolling(true)
    }
  }

  const activeStepIndex = oauthStep === 2 ? 1 : 0
  const { preference, setTheme } = useTheme()

  const sorted = [...(employees ?? [])].sort((a, b) => {
    const order: Record<Role, number> = { SUPERADMIN: 0, ADMIN: 1, EMPLOYEE: 2 }
    return order[a.role] - order[b.role]
  })

  return (
    <div className="max-w-4xl space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-text-1">Inställningar</h1>
        <p className="text-sm text-text-3 mt-0.5">Hantera integrationer, roller och kontostatus</p>
      </div>

      {/* ── Utseende ── */}
      <section>
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-text-1">Utseende</h2>
          <p className="text-xs text-text-3 mt-0.5">Välj hur appen ska se ut</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {([
            { value: 'LIGHT',  label: 'Ljust',          icon: <IconSun />     },
            { value: 'DARK',   label: 'Mörkt',          icon: <IconMoon />    },
            { value: 'SYSTEM', label: 'Följ systemet',  icon: <IconMonitor /> },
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
                    : 'border-subtle bg-bg-card hover:bg-bg-hover',
                ].join(' ')}
              >
                <span className={active ? 'text-purple-light' : 'text-text-3'}>
                  {opt.icon}
                </span>
                <span className={[
                  'text-[13px] font-medium',
                  active ? 'text-text-1' : 'text-text-2',
                ].join(' ')}>
                  {opt.label}
                </span>
              </button>
            )
          })}
        </div>
        {preference === 'SYSTEM' && (
          <p className="text-xs text-text-3 mt-2">
            Anpassar sig automatiskt efter ditt operativsystems inställning.
          </p>
        )}
      </section>

      {/* ── Integrationer ── */}
      <section>
        <div className="bg-bg-card border border-subtle rounded-xl overflow-hidden">
          <p className="section-label px-5 py-4 border-b border-subtle">Integrationer</p>

          <div>
            <div className="px-5 py-4 flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-warning-bg border border-warning/30 flex items-center justify-center shrink-0">
                <IconInvoice />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-text-1">Fortnox</p>
                {fortnoxLoading ? <Spinner size="sm" /> : fortnox?.connected ? (
                  <p className="text-xs text-text-3 mt-0.5">Löneunderlag skickas automatiskt när anställda klarmarkerar</p>
                ) : (
                  <p className="text-xs text-text-3 mt-0.5">Koppla ditt Fortnox-konto för att skicka löneunderlag automatiskt</p>
                )}
              </div>
              {!fortnoxLoading && (
                <div className="flex items-center gap-3 shrink-0">
                  {fortnox?.connected ? (
                    <>
                      <span className="badge-active">Ansluten</span>
                      <Button variant="secondary" size="sm" className="hover:text-danger hover:border-danger transition-colors">
                        Koppla från
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-bg-hover text-text-3 border border-subtle">Ej ansluten</span>
                      <Button variant="primary" size="sm" onClick={() => setOauthStep(o => o === 0 ? 1 : 0)}>
                        Anslut Fortnox
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>

            {fortnox?.connected && (
              <div className="mx-5 mb-4 px-4 py-3 rounded-lg bg-bg border border-subtle text-xs space-y-1.5">
                {fortnox.organisationName && <InfoRow label="Organisation" value={fortnox.organisationName} />}
                {fortnox.connectedAt      && <InfoRow label="Ansluten"     value={formatSwedishDate(fortnox.connectedAt)} />}
                {fortnox.tokenExpiresAt   && (
                  <InfoRow label="Token går ut" value={formatSwedishDate(fortnox.tokenExpiresAt)} warn={isExpiringSoon(fortnox.tokenExpiresAt)} />
                )}
              </div>
            )}

            {oauthStep > 0 && !fortnox?.connected && (
              <div className="mx-5 mb-4 border border-subtle rounded-lg p-5 bg-bg space-y-5">
                <div className="flex items-start gap-0">
                  {OAUTH_STEPS.map((label, i) => {
                    const done = i < activeStepIndex, current = i === activeStepIndex
                    return (
                      <div key={i} className="flex items-center flex-1 last:flex-none">
                        <div className="flex flex-col items-center gap-1.5">
                          <div className={clsx(
                            'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                            done ? 'bg-success-bg text-success border border-success/30'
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
          </div>
        </div>
      </section>

      {/* ── Användarhantering ── */}
      <section>
        <h2 className="text-sm font-semibold text-text-1 mb-3">Användarhantering</h2>
        {empLoading ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : (
          <div className="card p-0 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-subtle text-left">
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
      </section>
    </div>
  )
}

// ── Small components ───────────────────────────────────────────

function InfoRow({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-text-3 w-28 shrink-0">{label}</span>
      <span className={warn ? 'text-warning' : 'text-text-2'}>{value}</span>
      {warn && <span className="text-warning text-[10px]">⚠ Snart utgånget</span>}
    </div>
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

function IconMonitor() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <path d="M8 21h8M12 17v4"/>
    </svg>
  )
}

function IconInvoice() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-warning">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  )
}
