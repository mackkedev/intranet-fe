import { useState, useRef, useEffect } from 'react'
import {
  useClientInterviews,
  useAddInterviewComment,
  useUpdateInterviewComment,
  useDeleteInterviewComment,
  useDeleteInterview,
  useUpdateInterview,
} from '@/hooks/useInterviews'
import { BookInterviewModal } from './BookInterviewModal'
import { CompleteInterviewModal } from './CompleteInterviewModal'
import { Avatar } from '@/components/ui/Avatar'
import { Button, Spinner, EmptyState, ConfirmModal } from '@/components/ui'
import { DatePicker } from '@/components/ui/DatePicker'
import { TimePicker } from '@/components/ui/TimePicker'
import { useToast } from '@/components/ui/Toast'
import type { InterviewDto, InterviewCommentDto } from '@/types'

// ── Helpers ────────────────────────────────────────────────────

const OUTCOME_LABELS: Record<string, { label: string; color: string }> = {
  SUCCESSFUL:          { label: 'Intervju klarad',   color: 'text-success'  },
  DECLINED_BY_CLIENT:  { label: 'Klienten avböjde',  color: 'text-danger'   },
  CONSULTANT_DECLINED: { label: 'Konsulten avböjde', color: 'text-warning'  },
  NO_RESPONSE:         { label: 'Inget svar',        color: 'text-text-3'   },
}

function StatusBadge({ status }: { status: InterviewDto['status'] }) {
  if (status === 'BOOKED')
    return <span className="badge-active">Bokad</span>
  if (status === 'AWAITING_FEEDBACK')
    return <span className="badge-ending">Väntar på utfall</span>
  return <span className="badge-ended">Avslutad</span>
}

// ── Three-dots menu ────────────────────────────────────────────

function CardMenu({ items }: {
  items: { label: string; onClick: () => void; danger?: boolean }[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handle(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-6 h-6 flex items-center justify-center text-text-3 hover:text-text-1 transition-colors text-base leading-none select-none"
      >
        ···
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-20 bg-bg-card border border-subtle rounded-lg shadow-modal overflow-hidden min-w-[160px]">
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              onClick={() => { item.onClick(); setOpen(false) }}
              className={[
                'w-full text-left px-3 py-2 text-xs transition-colors',
                item.danger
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

// ── Comment row ────────────────────────────────────────────────

function CommentRow({
  comment, interviewId, clientId, employeeId,
}: {
  comment:     InterviewCommentDto
  interviewId: string
  clientId:    string
  employeeId:  string
}) {
  const { showToast } = useToast()
  const [editing, setEditing] = useState(false)
  const [draft,   setDraft]   = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const updateComment = useUpdateInterviewComment(interviewId)
  const deleteComment = useDeleteInterviewComment()

  function saveEdit() {
    if (!draft.trim() || draft.trim() === comment.content) { setEditing(false); return }
    updateComment.mutate(
      { commentId: comment.id, content: draft.trim() },
      {
        onSuccess: () => { setEditing(false); showToast('Kommentar uppdaterad', 'success') },
        onError:   () => showToast('Kunde inte spara', 'error'),
      }
    )
  }

  function handleDelete() {
    deleteComment.mutate(
      { interviewId, commentId: comment.id, clientId, employeeId },
      {
        onSuccess: () => setConfirmingDelete(false),
        onError:   () => showToast('Kunde inte ta bort kommentaren', 'error'),
      }
    )
  }

  if (editing) {
    return (
      <div className="space-y-1.5">
        <textarea
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          rows={2}
          className="field-input w-full text-xs resize-none"
        />
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={saveEdit}
            disabled={!draft.trim() || updateComment.isPending}
            className="text-xs font-medium text-success hover:opacity-70 disabled:opacity-40 transition-opacity"
          >
            {updateComment.isPending ? 'Sparar…' : 'Spara'}
          </button>
          <button type="button" onClick={() => setEditing(false)}
            className="text-xs text-text-3 hover:text-text-1 transition-colors">
            Avbryt
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-2 group/comment">
      <div className="min-w-0">
        <span className="text-[11px] font-medium text-text-3">{comment.authorName}: </span>
        <span className="text-xs text-text-2 whitespace-pre-wrap">{comment.content}</span>
      </div>
      <div className="flex items-center gap-1.5 opacity-0 group-hover/comment:opacity-100 transition-opacity shrink-0">
        <button
          type="button"
          onClick={() => { setDraft(comment.content); setEditing(true) }}
          className="text-text-3 hover:text-purple-light transition-colors"
          aria-label="Redigera kommentar"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
            <path d="M11.013 1.427a1.75 1.75 0 0 1 2.474 0l1.086 1.086a1.75 1.75 0 0 1 0 2.474l-8.61 8.61c-.21.21-.47.364-.756.445l-3.251.93a.75.75 0 0 1-.927-.928l.929-3.25c.081-.286.235-.547.445-.758l8.61-8.61Zm1.414 1.06a.25.25 0 0 0-.354 0L10.811 3.75l1.439 1.44 1.263-1.263a.25.25 0 0 0 0-.354l-1.086-1.086ZM11.189 6.25 9.75 4.81 3.23 11.33a.25.25 0 0 0-.064.108l-.578 2.023 2.023-.579a.25.25 0 0 0 .108-.063l6.52-6.52Z"/>
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setConfirmingDelete(true)}
          disabled={deleteComment.isPending}
          className="text-text-3 hover:text-danger transition-colors"
          aria-label="Ta bort kommentar"
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
            <path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.749.749 0 0 1 1.275.326.749.749 0 0 1-.215.734L9.06 8l3.22 3.22a.749.749 0 0 1-.326 1.275.749.749 0 0 1-.734-.215L8 9.06l-3.22 3.22a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"/>
          </svg>
        </button>
      </div>
      {confirmingDelete && (
        <ConfirmModal
          title="Ta bort kommentar?"
          message="Kommentaren tas bort permanent."
          loading={deleteComment.isPending}
          onConfirm={handleDelete}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
    </div>
  )
}

// ── Interview row ──────────────────────────────────────────────

function InterviewRow({
  interview,
  onComplete,
}: {
  interview:  InterviewDto
  onComplete: (i: InterviewDto) => void
}) {
  const { showToast } = useToast()

  const [expanded,         setExpanded]         = useState(false)
  const [commenting,       setCommenting]       = useState(false)
  const [comment,          setComment]          = useState('')
  const [editingInterview,    setEditingInterview]    = useState(false)
  const [editDate,            setEditDate]            = useState('')
  const [editTime,            setEditTime]            = useState('')
  const [editLocation,        setEditLocation]        = useState('')
  const [editPosition,        setEditPosition]        = useState('')
  const [editInterviewerName, setEditInterviewerName] = useState('')
  const [editInterviewerRole, setEditInterviewerRole] = useState('')
  const [confirmingDelete,    setConfirmingDelete]    = useState(false)

  const addComment      = useAddInterviewComment(interview.id)
  const updateInterview = useUpdateInterview(interview.id)
  const deleteInterview = useDeleteInterview()

  const scheduledDate = new Date(interview.scheduledAt)
  const dateStr = scheduledDate.toLocaleDateString('sv-SE', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  })
  const timeStr = scheduledDate.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
  const outcome = interview.outcome ? OUTCOME_LABELS[interview.outcome] : null
  const canEdit = interview.status !== 'COMPLETED'

  function startEditInterview() {
    const d  = scheduledDate
    const mm = String(d.getMinutes()).padStart(2, '0')
    const hh = String(d.getHours()).padStart(2, '0')
    setEditDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
    setEditTime(`${hh}:${mm}`)
    setEditLocation(interview.location)
    setEditPosition(interview.position ?? '')
    setEditInterviewerName(interview.interviewerName ?? '')
    setEditInterviewerRole(interview.interviewerRole ?? '')
    setEditingInterview(true)
    setExpanded(true)
  }

  function saveInterviewEdit() {
    if (!editDate || !editTime) return
    const scheduledAt = new Date(`${editDate}T${editTime}:00`).toISOString()
    updateInterview.mutate(
      {
        scheduledAt,
        location: editLocation.trim() || interview.location,
        position: editPosition.trim() || interview.position || undefined,
        interviewerName: editInterviewerName.trim() || interview.interviewerName || undefined,
        interviewerRole: editInterviewerRole.trim() || interview.interviewerRole || undefined,
      },
      {
        onSuccess: () => { setEditingInterview(false); showToast('Intervju uppdaterad', 'success') },
        onError:   () => showToast('Kunde inte spara', 'error'),
      }
    )
  }

  function submitComment() {
    if (!comment.trim()) return
    addComment.mutate(
      { content: comment.trim() },
      {
        onSuccess: () => { setComment(''); setCommenting(false); showToast('Kommentar sparad', 'success') },
        onError:   () => showToast('Kunde inte spara kommentar', 'error'),
      }
    )
  }

  function handleDelete() {
    deleteInterview.mutate(
      { id: interview.id, clientId: interview.clientId, employeeId: interview.employeeId },
      {
        onSuccess: () => { setConfirmingDelete(false); showToast('Intervju borttagen', 'success') },
        onError:   () => showToast('Kunde inte ta bort intervjun', 'error'),
      }
    )
  }

  const commentCount = interview.comments.length
  const firstComment = interview.comments[0]

  return (
    <li className="flex items-start justify-between gap-3 py-3 border-b border-subtle last:border-0 last:pb-0 first:pt-0">
      {/* Left: avatar + info */}
      <div className="flex items-start gap-2.5 min-w-0">
        <Avatar name={interview.employeeName} avatarUrl={interview.employeeAvatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-1">{interview.employeeName}</p>
          {interview.employeeJobTitle && (
            <p className="text-xs text-text-3">{interview.employeeJobTitle}</p>
          )}
          <p className="text-xs text-text-2 mt-0.5">{dateStr} · {timeStr}</p>
          <p className="text-xs text-text-3 mt-0.5">{interview.location}</p>
          {interview.position && (
            <p className="text-xs text-text-3 mt-0.5">{interview.position}</p>
          )}
          {interview.interviewerName && (
            <p className="text-xs text-text-3 mt-0.5">
              {interview.interviewerName}{interview.interviewerRole ? ` · ${interview.interviewerRole}` : ''}
            </p>
          )}
          {outcome && (
            <p className={`text-xs font-medium mt-0.5 ${outcome.color}`}>{outcome.label}</p>
          )}

          {/* Expand toggle */}
          {expanded ? (
            commentCount > 1 && (
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="text-[11px] text-text-3 hover:text-purple-light transition-colors mt-1"
              >
                Dölj
              </button>
            )
          ) : firstComment ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="block text-left mt-1 max-w-full group/first"
            >
              <p className="text-[11px] text-text-2 truncate group-hover/first:text-text-1 transition-colors">
                <span className="font-medium text-text-3">{firstComment.authorName}: </span>
                {firstComment.content}
              </p>
              {commentCount > 1 && (
                <span className="text-[11px] text-text-3 group-hover/first:text-purple-light transition-colors">
                  +{commentCount - 1} till
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setExpanded(true); setCommenting(true) }}
              className="text-[11px] text-text-3 hover:text-purple-light transition-colors mt-1"
            >
              + Lägg till kommentar
            </button>
          )}

          {/* Inline expanded content */}
          {expanded && (
            <div className="mt-2 space-y-2">
              {/* Edit interview form */}
              {editingInterview && (
                <div className="space-y-2 pt-1 pb-2 border-t border-subtle">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="field-label">Datum</label>
                      <DatePicker value={editDate} onChange={setEditDate} placeholder="Välj datum" />
                    </div>
                    <div className="space-y-1">
                      <label className="field-label">Tid</label>
                      <TimePicker value={editTime} onChange={setEditTime} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="field-label">Plats</label>
                    <input
                      type="text"
                      value={editLocation}
                      onChange={e => setEditLocation(e.target.value)}
                      className="field-input w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="field-label">Tjänst</label>
                    <input
                      type="text"
                      value={editPosition}
                      onChange={e => setEditPosition(e.target.value)}
                      className="field-input w-full"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="field-label">Kontaktperson</label>
                      <input
                        type="text"
                        value={editInterviewerName}
                        onChange={e => setEditInterviewerName(e.target.value)}
                        className="field-input w-full"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="field-label">Roll</label>
                      <input
                        type="text"
                        value={editInterviewerRole}
                        onChange={e => setEditInterviewerRole(e.target.value)}
                        className="field-input w-full"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={saveInterviewEdit}
                      disabled={!editDate || !editTime || updateInterview.isPending}
                      className="text-xs font-medium text-success hover:opacity-70 disabled:opacity-40 transition-opacity"
                    >
                      {updateInterview.isPending ? 'Sparar…' : 'Spara ändringar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingInterview(false)}
                      className="text-xs text-text-3 hover:text-text-1 transition-colors"
                    >
                      Avbryt
                    </button>
                  </div>
                </div>
              )}

              {/* Comments */}
              {interview.comments.map(c => (
                <CommentRow
                  key={c.id}
                  comment={c}
                  interviewId={interview.id}
                  clientId={interview.clientId}
                  employeeId={interview.employeeId}
                />
              ))}

              {/* Add comment */}
              {!commenting && !editingInterview && (
                <button
                  type="button"
                  onClick={() => setCommenting(true)}
                  className="text-[11px] text-text-3 hover:text-purple-light transition-colors"
                >
                  + Lägg till kommentar
                </button>
              )}
              {commenting && (
                <div className="space-y-1.5">
                  <textarea
                    autoFocus
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder="Skriv en kommentar…"
                    rows={2}
                    className="field-input w-full text-xs resize-none"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={submitComment}
                      disabled={!comment.trim() || addComment.isPending}
                      className="text-xs font-medium text-success hover:opacity-70 disabled:opacity-40 transition-opacity"
                    >
                      {addComment.isPending ? 'Sparar…' : 'Spara'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setCommenting(false); setComment('') }}
                      className="text-xs text-text-3 hover:text-text-1 transition-colors"
                    >
                      Avbryt
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: status + actions */}
      <div className="flex flex-col items-end gap-1.5 shrink-0">
        <StatusBadge status={interview.status} />
        <div className="flex items-center gap-1">
          {interview.status === 'AWAITING_FEEDBACK' && (
            <button
              type="button"
              onClick={() => onComplete(interview)}
              className="text-[11px] font-medium text-purple-light hover:underline whitespace-nowrap"
            >
              Fyll i utfall
            </button>
          )}
          <CardMenu items={[
            ...(canEdit ? [{ label: 'Redigera intervju', onClick: startEditInterview }] : []),
            { label: 'Ta bort intervju', onClick: () => setConfirmingDelete(true), danger: true },
          ]} />
        </div>
      </div>

      {confirmingDelete && (
        <ConfirmModal
          title="Ta bort intervju?"
          message="Intervjun och alla dess kommentarer tas bort permanent."
          loading={deleteInterview.isPending}
          onConfirm={handleDelete}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
    </li>
  )
}

// ── Tab ────────────────────────────────────────────────────────

interface Props {
  clientId:   string
  clientName: string
}

export function InterviewTab({ clientId, clientName }: Props) {
  const { data: interviews = [], isLoading } = useClientInterviews(clientId)
  const [booking,    setBooking]    = useState(false)
  const [completing, setCompleting] = useState<InterviewDto | null>(null)

  const active    = interviews.filter(i => i.status !== 'COMPLETED')
  const completed = interviews.filter(i => i.status === 'COMPLETED')

  if (isLoading) return <div className="flex justify-center py-8"><Spinner /></div>

  return (
    <div className="space-y-1 pt-2">
      <div className="flex items-start justify-between mb-3">
        <p className="section-label">Intervjuer ({interviews.length})</p>
        <Button variant="secondary" size="sm" onClick={() => setBooking(true)}>
          Boka intervju
        </Button>
      </div>

      {interviews.length === 0 ? (
        <EmptyState title="Inga intervjuer bokade" />
      ) : (
        <div className="space-y-6">
          {active.length > 0 && (
            <ul>
              {active.map(i => (
                <InterviewRow key={i.id} interview={i} onComplete={setCompleting} />
              ))}
            </ul>
          )}
          {completed.length > 0 && (
            <div>
              <p className="section-label mb-3">Avslutade</p>
              <ul>
                {completed.map(i => (
                  <InterviewRow key={i.id} interview={i} onComplete={setCompleting} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {booking && (
        <BookInterviewModal
          clientId={clientId}
          clientName={clientName}
          onClose={() => setBooking(false)}
        />
      )}
      {completing && (
        <CompleteInterviewModal
          interview={completing}
          onClose={() => setCompleting(null)}
        />
      )}
    </div>
  )
}
