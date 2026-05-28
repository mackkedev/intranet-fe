import React, { useState, useMemo } from 'react'
import clsx from 'clsx'
import { Spinner, Button, EmptyState, Modal } from '@/components/ui'
import { SubmitConfirmModal } from '@/components/timereport/SubmitConfirmModal'
import { useMonthSummary, useSubmitToFortnox, useSubmitAllToFortnox, useRetrySalarySubmission } from '@/hooks/usePayroll'
import { useToast } from '@/components/ui/Toast'
import { formatMonthYear } from '@/lib/dateUtils'
import type { PayrollSummaryDto } from '@/types'

function fmt(h: number | null) {
  if (h == null) return '—'
  return Number.isInteger(h) ? `${h}.0` : `${h}`
}


const STATUS_CONFIG: Record<string, { dot: string; text: string; label: string }> = {
  sent:     { dot: 'bg-purple-light', text: 'text-purple-light', label: 'Skickad till Fortnox' },
  LOCKED:   { dot: 'bg-success',      text: 'text-success',      label: 'Klarmarkerad'         },
  DRAFT:    { dot: 'bg-warning',      text: 'text-warning',      label: 'Påbörjad'             },
  MISSING:  { dot: 'bg-text-3',       text: 'text-text-3',       label: 'Ej påbörjad'          },
}

function StatusIndicator({ emp }: { emp: PayrollSummaryDto }) {
  const sent = !!emp.sentToFortnoxAt
  const key  = sent ? 'sent' : emp.status
  const cfg  = STATUS_CONFIG[key] ?? STATUS_CONFIG['MISSING']
  return (
    <div className="space-y-1">
      <span className="flex items-center gap-1.5">
        <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', cfg.dot)} />
        <span className={clsx('text-xs font-medium', cfg.text)}>{cfg.label}</span>
      </span>
      {emp.salarySubmitError && !emp.salarySubmittedAt && (
        <span className="flex items-center gap-1.5" title={emp.salarySubmitError}>
          <span className="w-1.5 h-1.5 rounded-full bg-danger shrink-0" />
          <span className="text-xs text-danger">Lönebilaga misslyckades</span>
        </span>
      )}
    </div>
  )
}

export function PayrollOverviewPage() {
  const today = new Date()
  const [year, setYear]   = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth() + 1)

  const { data: summary, isLoading, isError } = useMonthSummary(year, month)
  const submitOne  = useSubmitToFortnox()
  const submitAll  = useSubmitAllToFortnox(year, month)
  const retrySalary = useRetrySalarySubmission()
  const { showToast } = useToast()

  const [confirmOne, setConfirmOne] = useState<PayrollSummaryDto | null>(null)
  const [confirmAll, setConfirmAll] = useState(false)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  function toggleRow(id: string) {
    setExpandedRows(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function prevMonth() {
    if (month === 1) { setYear(y => y - 1); setMonth(12) }
    else setMonth(m => m - 1)
  }
  function nextMonth() {
    const now = new Date()
    if (year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1)) return
    if (month === 12) { setYear(y => y + 1); setMonth(1) }
    else setMonth(m => m + 1)
  }

  const isNextDisabled = useMemo(() => {
    const now = new Date()
    return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1)
  }, [year, month])

  const unsent = useMemo(
    () => summary?.employees.filter(e =>
      e.status === 'LOCKED' && !e.sentToFortnoxAt
    ) ?? [],
    [summary]
  )
  const totalUnsent    = unsent.reduce((s, e) => s + (e.totalAmount ?? 0), 0)
  const totalInternal  = useMemo(
    () => (summary?.employees ?? []).reduce((s, e) => s + (e.internalHours ?? 0), 0),
    [summary]
  )

  async function handleRetrySalary(emp: PayrollSummaryDto) {
    if (!emp.reportId) return
    await retrySalary.mutateAsync(emp.reportId, {
      onSuccess: () => showToast(`Lönebilaga för ${emp.fullName} skickad till Fortnox`, 'success'),
      onError:   () => showToast(`Misslyckades igen — kontrollera Fortnox-kopplingen`, 'error'),
    })
  }

  async function handleSubmitOne(emp: PayrollSummaryDto) {
    if (!emp.reportId) {
      showToast('Tidrapport-ID saknas — backendet måste returnera reportId i PayrollSummaryDto', 'error')
      return
    }
    await submitOne.mutateAsync(emp.reportId, {
      onSuccess: () => {
        setConfirmOne(null)
        showToast(`${emp.fullName}s tidrapport skickad till Fortnox`, 'success')
      },
    })
  }

  async function handleSubmitAll() {
    await submitAll.mutateAsync(undefined, {
      onSuccess: () => {
        setConfirmAll(false)
        showToast(`${summary?.lockedCount ?? 0} tidrapporter skickade till Fortnox`, 'success')
      },
    })
  }

  if (isLoading) return <div className="flex items-center justify-center py-24"><Spinner size="lg" /></div>
  if (isError || !summary) return <EmptyState title="Kunde inte ladda löneunderlag" description="Försök igen senare." />

  const hasPending = summary.missingCount > 0 || summary.draftCount > 0

  return (
    <div className="max-w-5xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-text-1">Löneunderlag &amp; tidrapporter</h1>
        <p className="text-sm text-text-3 mt-0.5">Granska och skicka tidrapporter till Fortnox per anställd</p>
      </div>

      {/* Nav + action */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={prevMonth}
            className="w-8 h-8 flex items-center justify-center rounded bg-bg-card border border-subtle text-text-2 hover:text-text-1 hover:bg-bg-hover transition-colors"
          >
            ←
          </button>
          <span className="text-sm font-medium text-text-1 min-w-[120px] text-center">
            {formatMonthYear(year, month)}
          </span>
          <button
            onClick={nextMonth}
            disabled={isNextDisabled}
            className="w-8 h-8 flex items-center justify-center rounded bg-bg-card border border-subtle text-text-2 hover:text-text-1 hover:bg-bg-hover transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            →
          </button>
        </div>
        <Button
          variant="primary"
          disabled={unsent.length === 0}
          onClick={() => setConfirmAll(true)}
        >
          Skicka alla låsta till Fortnox
        </Button>
      </div>

      {/* Warning */}
      {hasPending && (
        <div className="px-4 py-3 rounded bg-warning-bg border border-warning/30 text-sm text-warning">
          {summary.missingCount + summary.draftCount} anställda har inte klarmarkerat sin tidrapport ännu.
          Du kan ändå skicka de som är klara.
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <StatCard label="Klarmarkerade"          value={summary.lockedCount}                         accent="success" />
        <StatCard label="Påbörjade"              value={summary.draftCount}                          accent="warning" />
        <StatCard label="Ej påbörjade"           value={summary.missingCount}                        accent="text-3"  />
        <StatCard label="Totalt att fakturera"   value={totalUnsent.toLocaleString('sv-SE') + ' kr'} accent="purple"  />
        <StatCard label="Intern tid denna månad" value={`${totalInternal.toFixed(1)}h`}              accent="purple"  />
      </div>

      {/* Locked employees this month */}
      <div>
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-text-1">Klarmarkerade denna månad</h2>
          <p className="text-xs text-text-3 mt-0.5">
            {summary.lockedCount} av {summary.employees.length} har klarmarkerat
          </p>
        </div>

        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-subtle text-left">
                  <th className="px-4 py-3 text-xs text-text-3 font-medium w-8" />
                  <th className="px-4 py-3 text-xs text-text-3 font-medium">Anställd</th>
                  <th className="px-4 py-3 text-xs text-text-3 font-medium text-right">Fakturerat</th>
                  <th className="px-4 py-3 text-xs text-text-3 font-medium text-right">Belopp</th>
                  <th className="px-4 py-3 text-xs text-text-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-xs text-text-3 font-medium">Åtgärd</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {summary.lockedEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-text-3">
                      Ingen har klarmarkerat ännu
                    </td>
                  </tr>
                ) : summary.lockedEmployees.map(emp => {
                  const sent         = !!emp.sentToFortnoxAt
                  const canSend      = !sent
                  const salaryFailed = !!emp.salarySubmitError && !emp.salarySubmittedAt
                  const expanded     = expandedRows.has(emp.employeeId)
                  return (
                    <React.Fragment key={emp.employeeId}>
                      <tr className="hover:bg-bg-hover transition-colors">
                        <td className="pl-3 pr-1 py-3">
                          <button
                            onClick={() => toggleRow(emp.employeeId)}
                            className="w-5 h-5 flex items-center justify-center rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors"
                            title={expanded ? 'Dölj detaljer' : 'Visa detaljer'}
                          >
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={clsx('transition-transform', expanded && 'rotate-90')}>
                              <polyline points="9 18 15 12 9 6"/>
                            </svg>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-purple-bg border border-purple/30 flex items-center justify-center text-[10px] font-semibold text-purple-light shrink-0">
                              {emp.initials}
                            </div>
                            <div>
                              <p className="text-sm text-text-1 font-medium">{emp.fullName}</p>
                              {emp.jobTitle && <p className="text-xs text-text-3">{emp.jobTitle}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-text-2">{fmt(emp.billableHours)}h</td>
                        <td className="px-4 py-3 text-right text-text-1 font-medium">
                          {emp.totalAmount != null ? emp.totalAmount.toLocaleString('sv-SE') + ' kr' : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <StatusIndicator emp={emp} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1.5">
                            {canSend ? (
                              <Button
                                size="sm"
                                variant="primary"
                                loading={submitOne.isPending && confirmOne?.employeeId === emp.employeeId}
                                onClick={() => setConfirmOne(emp)}
                              >
                                Skicka till Fortnox
                              </Button>
                            ) : (
                              <span className="text-xs text-success font-medium">✓ Faktura skickad</span>
                            )}
                            {salaryFailed && (
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={retrySalary.isPending && retrySalary.variables === emp.reportId}
                                onClick={() => emp.reportId && handleRetrySalary(emp)}
                              >
                                Försök igen (lön)
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="expanded-row">
                          <td />
                          <td colSpan={5} className="px-4 py-3">
                            <div className="flex items-center gap-6 text-xs">
                              <div>
                                <span className="text-text-3 mr-1.5">Internt</span>
                                <span className={clsx('font-medium', (emp.internalHours ?? 0) === 0 ? 'text-text-3' : 'text-purple-light')}>
                                  {fmt(emp.internalHours)}h
                                </span>
                              </div>
                              <div>
                                <span className="text-text-3 mr-1.5">Frånvaro</span>
                                <span className={clsx('font-medium', (emp.totalAbsenceHours ?? 0) === 0 ? 'text-text-3' : 'text-danger')}>
                                  {fmt(emp.totalAbsenceHours)}h
                                </span>
                              </div>
                              <div>
                                <span className="text-text-3 mr-1.5">Timpris</span>
                                <span className="font-medium text-text-2">
                                  {emp.hourlyRate != null ? emp.hourlyRate.toLocaleString('sv-SE') + ' kr' : '—'}
                                </span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Table — only non-locked employees */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-subtle text-left">
                <th className="px-4 py-3 text-xs text-text-3 font-medium w-8" />
                <th className="px-4 py-3 text-xs text-text-3 font-medium">Anställd</th>
                <th className="px-4 py-3 text-xs text-text-3 font-medium text-right">Fakturerat</th>
                <th className="px-4 py-3 text-xs text-text-3 font-medium text-right">Belopp</th>
                <th className="px-4 py-3 text-xs text-text-3 font-medium">Status</th>
                <th className="px-4 py-3 text-xs text-text-3 font-medium">Åtgärd</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-subtle">
              {summary.employees.filter(e => e.status !== 'LOCKED').map(emp => {
                const sent        = !!emp.sentToFortnoxAt
                const locked      = emp.status === 'LOCKED'
                const canSend     = locked && !sent
                const salaryFailed = !!emp.salarySubmitError && !emp.salarySubmittedAt
                const expanded    = expandedRows.has(emp.employeeId)

                return (
                  <React.Fragment key={emp.employeeId}>
                    <tr key={emp.employeeId} className="hover:bg-bg-hover transition-colors">
                      <td className="pl-3 pr-1 py-3">
                        <button
                          onClick={() => toggleRow(emp.employeeId)}
                          className="w-5 h-5 flex items-center justify-center rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors"
                          title={expanded ? 'Dölj detaljer' : 'Visa detaljer'}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={clsx('transition-transform', expanded && 'rotate-90')}>
                            <polyline points="9 18 15 12 9 6"/>
                          </svg>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-purple-bg border border-purple/30 flex items-center justify-center text-[10px] font-semibold text-purple-light shrink-0">
                            {emp.initials}
                          </div>
                          <div>
                            <p className="text-sm text-text-1 font-medium">{emp.fullName}</p>
                            {emp.jobTitle && <p className="text-xs text-text-3">{emp.jobTitle}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-text-2">{fmt(emp.billableHours)}h</td>
                      <td className="px-4 py-3 text-right text-text-1 font-medium">
                        {emp.totalAmount != null ? emp.totalAmount.toLocaleString('sv-SE') + ' kr' : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusIndicator emp={emp} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1.5">
                          {canSend ? (
                            <Button
                              size="sm"
                              variant="primary"
                              loading={submitOne.isPending && confirmOne?.employeeId === emp.employeeId}
                              onClick={() => setConfirmOne(emp)}
                            >
                              Skicka till Fortnox
                            </Button>
                          ) : sent ? (
                            <span className="text-xs text-success font-medium">✓ Faktura skickad</span>
                          ) : (
                            <span className="text-xs text-text-3">—</span>
                          )}
                          {salaryFailed && (
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={retrySalary.isPending && retrySalary.variables === emp.reportId}
                              onClick={() => emp.reportId && handleRetrySalary(emp)}
                            >
                              Försök igen (lön)
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="expanded-row">
                        <td />
                        <td colSpan={5} className="px-4 py-3">
                          <div className="flex items-center gap-6 text-xs">
                            <div>
                              <span className="text-text-3 mr-1.5">Internt</span>
                              <span className={clsx('font-medium', (emp.internalHours ?? 0) === 0 ? 'text-text-3' : 'text-purple-light')}>
                                {fmt(emp.internalHours)}h
                              </span>
                            </div>
                            <div>
                              <span className="text-text-3 mr-1.5">Frånvaro</span>
                              <span className={clsx('font-medium', (emp.totalAbsenceHours ?? 0) === 0 ? 'text-text-3' : 'text-danger')}>
                                {fmt(emp.totalAbsenceHours)}h
                              </span>
                            </div>
                            <div>
                              <span className="text-text-3 mr-1.5">Timpris</span>
                              <span className="font-medium text-text-2">
                                {emp.hourlyRate != null ? emp.hourlyRate.toLocaleString('sv-SE') + ' kr' : '—'}
                              </span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>

          {summary.employees.filter(e => e.status !== 'LOCKED').length === 0 && (
            <div className="py-12 text-center text-sm text-text-3">Alla har klarmarkerat.</div>
          )}
        </div>
      </div>

      {/* Single submit modal */}
      {confirmOne && (
        <SubmitConfirmModal
          employeeName={confirmOne.fullName}
          amount={confirmOne.totalAmount}
          billableHours={confirmOne.billableHours}
          loading={submitOne.isPending}
          onClose={() => setConfirmOne(null)}
          onConfirm={() => handleSubmitOne(confirmOne)}
        />
      )}

      {/* Submit all modal */}
      {confirmAll && (
        <Modal
          title="Skicka alla till Fortnox"
          onClose={() => setConfirmAll(false)}
          disableBackdropClose={submitAll.isPending}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmAll(false)} disabled={submitAll.isPending}>Avbryt</Button>
              <Button variant="primary" onClick={handleSubmitAll} loading={submitAll.isPending}>Skicka</Button>
            </>
          }
        >
          <p className="text-sm text-text-2">
            Skicka alla klarmarkerade tidrapporter till Fortnox?
          </p>
          <p className="text-sm text-text-3 mt-1">
            Totalt <span className="text-text-2">{summary.lockedCount}</span> rapporter för{' '}
            <span className="text-text-2">{totalUnsent.toLocaleString('sv-SE')} kr</span>.
          </p>
        </Modal>
      )}
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: number | string; accent: string }) {
  const colorMap: Record<string, string> = {
    success: 'text-success',
    warning: 'text-warning',
    purple:  'text-purple-light',
    'text-3':'text-text-3',
  }
  return (
    <div className="card py-3 px-4">
      <p className="text-xs text-text-3 mb-1">{label}</p>
      <p className={clsx('text-xl font-semibold', colorMap[accent] ?? 'text-text-1')}>{value}</p>
    </div>
  )
}
