import { useState } from 'react'
import { useCompleteInterview } from '@/hooks/useInterviews'
import { Button } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import type { InterviewDto, InterviewOutcome } from '@/types'

interface Props {
  interview: InterviewDto
  onClose:   () => void
}

const OUTCOMES: { value: InterviewOutcome; label: string }[] = [
  { value: 'SUCCESSFUL',          label: 'Intervju klarad — konsulten går vidare' },
  { value: 'DECLINED_BY_CLIENT',  label: 'Klienten avböjde' },
  { value: 'CONSULTANT_DECLINED', label: 'Konsulten avböjde' },
  { value: 'NO_RESPONSE',         label: 'Inget svar' },
]

export function CompleteInterviewModal({ interview, onClose }: Props) {
  const { showToast } = useToast()
  const complete = useCompleteInterview(interview.id)

  const [outcome, setOutcome] = useState<InterviewOutcome | ''>('')
  const [comment, setComment] = useState('')
  const [error,   setError]   = useState<string | null>(null)

  const interviewDate = new Date(interview.scheduledAt).toLocaleDateString('sv-SE', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  function submit() {
    if (!outcome) { setError('Välj ett utfall.'); return }
    setError(null)
    complete.mutate(
      { outcome, comment },
      {
        onSuccess: () => { showToast('Intervju markerad som klar', 'success'); onClose() },
        onError:   () => setError('Kunde inte spara. Försök igen.'),
      }
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-bg-card border border-subtle rounded-2xl shadow-modal w-full max-w-md p-6 space-y-5">

        <div>
          <h2 className="text-base font-semibold text-text-1">Fyll i intervjuresultat</h2>
          <p className="text-xs text-text-3 mt-0.5">
            {interview.employeeName} hos {interview.clientName} · {interviewDate}
          </p>
        </div>

        {/* Outcome radio */}
        <div className="space-y-2">
          <p className="field-label">Utfall</p>
          <div className="space-y-2">
            {OUTCOMES.map(o => (
              <label key={o.value}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors select-none
                  border-subtle hover:border-purple/30 has-[:checked]:border-purple/50 has-[:checked]:bg-purple-bg/50">
                <input
                  type="radio"
                  name="outcome"
                  value={o.value}
                  checked={outcome === o.value}
                  onChange={() => setOutcome(o.value)}
                  className="accent-purple"
                />
                <span className="text-sm text-text-1">{o.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Optional comment */}
        <div className="space-y-1.5">
          <label className="field-label">Kommentar <span className="text-text-3 font-normal normal-case">(valfritt)</span></label>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Lägg till en notering om intervjun…"
            rows={3}
            className="field-input w-full resize-none"
          />
        </div>

        {error && <p className="text-xs text-danger">{error}</p>}

        <div className="flex justify-end gap-3 pt-1">
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button onClick={submit} disabled={complete.isPending || !outcome}>
            {complete.isPending ? 'Sparar…' : 'Spara utfall'}
          </Button>
        </div>
      </div>
    </div>
  )
}
