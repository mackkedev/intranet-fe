import { useState, useRef, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Modal, Button } from '@/components/ui'
import { format, parseISO } from 'date-fns'
import { sv } from 'date-fns/locale'
import clsx from 'clsx'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/components/ui/Toast'
import api from '@/lib/api'
import {
  useBoards, useUpdateBoard, useDeleteBoard,
  useCreateColumn, useUpdateColumn, useDeleteColumn,
  useCreateCard, useUpdateCard, useDeleteCard,
  useCreateComment,
  useCardAttachments, useUploadCardAttachment, useDeleteCardAttachment,
  useCreateTask, useToggleTask, useDeleteTask,
} from '@/hooks/useBoards'
import { useEmployees } from '@/hooks/useEmployees'
import type { BoardDto, BoardColumn, BoardCard, BoardComment, CardAttachmentDto, AssigneeDto } from '@/hooks/useBoards'

// ── Local types ────────────────────────────────────────────────

type Board = BoardDto
type CardFormData = Pick<BoardCard, 'title' | 'text' | 'category' | 'url' | 'assignees' | 'tags'>

// ── Filters ────────────────────────────────────────────────────

interface BoardFilters { assigneeIds: string[]; tagQuery: string }

function filterCards(cards: BoardCard[], f: BoardFilters): BoardCard[] {
  return cards.filter(card => {
    const assigneeOk = f.assigneeIds.length === 0
      || card.assignees.some(a => f.assigneeIds.includes(a.id))
    const tagOk = !f.tagQuery
      || card.tags.some(t => t.toLowerCase().includes(f.tagQuery.toLowerCase()))
    return assigneeOk && tagOk
  })
}

// ── Column colour palette (från KandidatPipeline) ──────────────

const COLUMN_PALETTE = [
  { accent: 'text-text-2',       top: 'border-t-text-3/40'   },
  { accent: 'text-purple-light', top: 'border-t-purple'      },
  { accent: 'text-amber-300',    top: 'border-t-amber-400'   },
  { accent: 'text-sky-300',      top: 'border-t-sky-400'     },
  { accent: 'text-success',      top: 'border-t-success'     },
  { accent: 'text-emerald-300',  top: 'border-t-emerald-400' },
  { accent: 'text-rose-300',     top: 'border-t-rose-400'    },
  { accent: 'text-orange-300',   top: 'border-t-orange-400'  },
]

function colColor(colorIndex: number) {
  return COLUMN_PALETTE[colorIndex % COLUMN_PALETTE.length]
}

// ── Storage ────────────────────────────────────────────────────

const ACTIVE_KEY    = 'netler-boards-active'
const SETTINGS_KEY  = 'netler-board-card-settings'

// ── Card settings ──────────────────────────────────────────────

interface CardSettings {
  showDescription: boolean
  showTags:        boolean
  showComments:    boolean
}

const DEFAULT_SETTINGS: CardSettings = {
  showDescription: true,
  showTags:        true,
  showComments:    true,
}

function loadCardSettings(): CardSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS
  } catch { return DEFAULT_SETTINGS }
}

// ── Category accent colours ────────────────────────────────────

const CAT_ACCENTS = [
  'var(--entry-accent-vacation)',   // purple
  'var(--entry-accent-paternity)',  // sky blue
  'var(--entry-accent-vab)',        // amber
  'var(--entry-accent-normal)',     // green
  'var(--entry-accent-sick)',       // red
  'var(--entry-accent-permission)', // orange
  'var(--entry-accent-parental)',   // pink
]

function categoryAccent(cat: string): string {
  let h = 0
  for (let i = 0; i < cat.length; i++) h = (h * 31 + cat.charCodeAt(i)) % CAT_ACCENTS.length
  return CAT_ACCENTS[h]
}

// ── Helpers ────────────────────────────────────────────────────

function initials(name: string) {
  return name.split(' ').map(n => n[0] ?? '').join('').toUpperCase().slice(0, 2)
}


// ── Card Form Modal ────────────────────────────────────────────

// ── Multi-assignee dropdown ────────────────────────────────────

function MultiAssigneeDropdown({
  value,
  options,
  onChange,
}: {
  value: AssigneeDto[]
  options: { id: string; name: string }[]
  onChange: (next: AssigneeDto[]) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  const toggle = (o: { id: string; name: string }) => {
    const exists = value.some(a => a.id === o.id)
    onChange(exists ? value.filter(a => a.id !== o.id) : [...value, { id: o.id, fullName: o.name }])
  }

  return (
    <div ref={ref} className="relative">
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-1.5">
          {value.map(a => (
            <span key={a.id} className="inline-flex items-center gap-1 text-xs bg-purple-bg text-purple-light border border-purple/20 rounded-full px-2 py-0.5">
              {a.fullName}
              <button type="button" onClick={() => onChange(value.filter(x => x.id !== a.id))} className="hover:text-danger transition-colors leading-none">×</button>
            </span>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="field-input flex items-center justify-between gap-2 text-left w-full"
      >
        <span className="text-text-3 text-sm">{value.length === 0 ? '— Välj ansvariga —' : `${value.length} vald${value.length > 1 ? 'a' : ''}`}</span>
        <svg
          className={`w-4 h-4 text-text-3 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full bg-bg-card border border-subtle rounded-lg shadow-modal overflow-hidden">
          <div className="max-h-52 overflow-y-auto py-1">
            {options.length === 0 && (
              <p className="px-3 py-2 text-sm text-text-3">Inga administratörer hittades</p>
            )}
            {options.map(o => {
              const selected = value.some(a => a.id === o.id)
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => toggle(o)}
                  className={`w-full text-left px-3 py-2 text-sm transition-colors hover:bg-bg-hover flex items-center gap-2 ${selected ? 'text-purple-light' : 'text-text-1'}`}
                >
                  <span className={`w-3.5 h-3.5 shrink-0 rounded border flex items-center justify-center ${selected ? 'bg-purple border-purple' : 'border-subtle'}`}>
                    {selected && (
                      <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                  {o.name}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Tag input ──────────────────────────────────────────────────

function TagInput({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const [input, setInput] = useState('')

  const addTag = (raw: string) => {
    const tag = raw.trim()
    if (tag && !value.includes(tag)) onChange([...value, tag])
    setInput('')
  }

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(input) }
    if (e.key === 'Backspace' && !input && value.length) onChange(value.slice(0, -1))
  }

  return (
    <div className="w-full px-3 py-2 bg-bg-input border-0 rounded flex flex-wrap gap-1.5 min-h-[38px] cursor-text" onClick={e => (e.currentTarget.querySelector('input') as HTMLInputElement)?.focus()}>
      {value.map(t => (
        <span key={t} className="inline-flex items-center gap-1 text-xs bg-bg-hover border border-subtle rounded-full px-2 py-0.5 text-text-2">
          {t}
          <button type="button" onClick={() => onChange(value.filter(x => x !== t))} className="hover:text-danger transition-colors leading-none">×</button>
        </span>
      ))}
      <input
        className="flex-1 min-w-[80px] bg-transparent outline-none border-0 text-sm text-text-1 placeholder:text-text-3"
        value={input}
        onChange={e => setInput(e.target.value)}
        onKeyDown={handleKey}
        onBlur={() => input && addTag(input)}
        placeholder={value.length ? '' : 'Lägg till tagg...'}
      />
    </div>
  )
}

function CardFormModal({
  existing,
  onSave,
  onClose,
}: {
  existing?: BoardCard
  onSave: (data: CardFormData) => void
  onClose: () => void
}) {
  const [title,     setTitle]     = useState(existing?.title    ?? '')
  const [text,      setText]      = useState(existing?.text     ?? '')
  const [category,  setCategory]  = useState(existing?.category ?? '')
  const [url,       setUrl]       = useState(existing?.url      ?? '')
  const [assignees, setAssignees] = useState<AssigneeDto[]>(existing?.assignees ?? [])
  const [tags,      setTags]      = useState<string[]>(existing?.tags ?? [])
  const [err,       setErr]       = useState('')

  const { data: employees } = useEmployees()
  const admins = (employees ?? [])
    .filter(e => (e.role === 'ADMIN' || e.role === 'SUPERADMIN') && e.isActive && e.profile)
    .map(e => ({ id: e.id, name: `${e.profile!.firstName} ${e.profile!.lastName}`.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name, 'sv'))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) { setErr('Titel krävs'); return }
    onSave({ title: title.trim(), text, category, url: url.trim() || null, assignees, tags })
  }

  return (
    <Modal
      title={existing ? 'Redigera kort' : 'Nytt kort'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button onClick={handleSubmit}>{existing ? 'Spara' : 'Lägg till'}</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="field-label">Titel *</label>
          <input
            autoFocus
            className="field-input"
            value={title}
            onChange={e => { setTitle(e.target.value); setErr('') }}
            placeholder="Kortets titel..."
          />
          {err && <p className="text-xs text-danger mt-1">{err}</p>}
        </div>
        <div>
          <label className="field-label">Beskrivning</label>
          <textarea
            className="field-input min-h-[80px] resize-none"
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="Valfri beskrivning..."
          />
        </div>
        <div>
          <label className="field-label">Kategori</label>
          <input
            className="field-input"
            value={category}
            onChange={e => setCategory(e.target.value)}
            placeholder="t.ex. Design, Dev..."
          />
        </div>
        <div>
          <label className="field-label">Länk</label>
          <input
            className="field-input"
            type="url"
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://linkedin.com/in/..."
          />
        </div>
        <div>
          <label className="field-label">Taggar</label>
          <TagInput value={tags} onChange={setTags} />
          <p className="text-[10px] text-text-3 mt-1">Tryck Enter eller komma för att lägga till</p>
        </div>
        <div>
          <label className="field-label">Tilldelade</label>
          <MultiAssigneeDropdown value={assignees} options={admins} onChange={setAssignees} />
        </div>
      </form>
    </Modal>
  )
}

// ── Attachment Preview Modal ───────────────────────────────────

function AttachmentPreviewModal({
  attachment,
  onClose,
}: {
  attachment: CardAttachmentDto
  onClose: () => void
}) {
  const isImage = attachment.contentType.startsWith('image/')

  const handleDownload = () => {
    const a = document.createElement('a')
    a.href     = attachment.downloadUrl
    a.target   = '_blank'
    a.download = attachment.fileName
    a.click()
  }

  return (
    <div
      className="fixed inset-0 bg-black/80 flex items-center justify-center z-[60] p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-bg-card border border-mild rounded-xl w-full max-w-4xl flex flex-col shadow-modal"
           style={{ maxHeight: 'calc(100vh - 4rem)' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-subtle shrink-0">
          <span className="text-sm font-medium text-text-1 truncate pr-4">{attachment.fileName}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 text-xs text-text-2 hover:text-text-1 transition-colors px-2.5 py-1.5 rounded bg-bg-hover border border-subtle"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Ladda ner
            </button>
            <button
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center rounded bg-bg-hover text-text-2 hover:text-text-1 text-lg leading-none transition-colors"
            >
              ×
            </button>
          </div>
        </div>
        {/* Content */}
        <div className="flex-1 overflow-auto p-4 flex items-center justify-center min-h-0">
          {isImage ? (
            <img src={attachment.downloadUrl} alt={attachment.fileName} className="max-w-full max-h-full object-contain rounded" />
          ) : (
            <iframe
              src={attachment.downloadUrl}
              title={attachment.fileName}
              className="w-full rounded border border-subtle"
              style={{ height: 'calc(100vh - 12rem)' }}
            />
          )}
        </div>
      </div>
    </div>
  )
}

// ── Card Detail Modal (wide, two-column) ───────────────────────

const prefersReduced =
  typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false

function renderCommentText(text: string) {
  return text.split(/(@[\p{L}-]+(?: [\p{L}-]+){0,2})/u).map((part, i) =>
    /^@[\p{L}-]+(?: [\p{L}-]+){0,2}$/u.test(part)
      ? <span key={i} className="text-purple-light font-medium">{part}</span>
      : <span key={i}>{part}</span>
  )
}

function CardDetailModal({
  card,
  authorName,
  authorInitials,
  onAddComment,
  onEdit,
  onDelete,
  onClose,
}: {
  card: BoardCard
  authorName: string
  authorInitials: string
  onAddComment: (text: string) => void
  onEdit: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const [commentText,   setCommentText]   = useState('')
  const [mentionQuery,  setMentionQuery]  = useState<string | null>(null)
  const commentRef = useRef<HTMLTextAreaElement>(null)

  const { data: employees } = useEmployees()
  const mentionOptions = (employees ?? [])
    .filter(e => (e.role === 'ADMIN' || e.role === 'SUPERADMIN') && e.isActive && e.profile)
    .map(e => ({ id: e.id, name: `${e.profile!.firstName} ${e.profile!.lastName}`.trim() }))
    .filter(e => mentionQuery === null ? false : e.name.toLowerCase().includes(mentionQuery.toLowerCase()))

  const handleCommentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value
    setCommentText(val)
    const cursor = e.target.selectionStart ?? val.length
    const before = val.slice(0, cursor)
    const m = before.match(/@([\p{L}\- ]*)$/u)
    setMentionQuery(m ? m[1] : null)
  }

  const insertMention = (name: string) => {
    const cursor = commentRef.current?.selectionStart ?? commentText.length
    const before = commentText.slice(0, cursor).replace(/@[\p{L}\- ]*$/u, `@${name} `)
    const after  = commentText.slice(cursor)
    setCommentText(before + after)
    setMentionQuery(null)
    setTimeout(() => { commentRef.current?.focus(); commentRef.current?.setSelectionRange(before.length, before.length) }, 0)
  }
  const [previewAtt,  setPreviewAtt]  = useState<CardAttachmentDto | null>(null)
  const [staged,        setStaged]        = useState<File[]>([])
  const [uploading,     setUploading]     = useState(false)
  const [fileInputKey,  setFileInputKey]  = useState(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [localTasks,    setLocalTasks]    = useState(() => card.tasks ?? [])
  const doneCount  = localTasks.filter(t => t.completed).length
  const [addingTask,    setAddingTask]    = useState(false)
  const [newTaskTitle,  setNewTaskTitle]  = useState('')
  const createTaskMut = useCreateTask()
  const toggleTaskMut = useToggleTask()
  const deleteTaskMut = useDeleteTask()

  const handleAddTask = () => {
    const title = newTaskTitle.trim()
    if (!title) return
    createTaskMut.mutate({ cardId: card.id, title }, {
      onSuccess: task => {
        setLocalTasks(prev => [...prev, task])
        setNewTaskTitle('')
        setAddingTask(false)
      },
    })
  }

  const handleToggleTask = (taskId: string, completed: boolean) => {
    setLocalTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed } : t))
    toggleTaskMut.mutate({ cardId: card.id, taskId, completed })
  }

  const handleDeleteTask = (taskId: string) => {
    setLocalTasks(prev => prev.filter(t => t.id !== taskId))
    deleteTaskMut.mutate({ cardId: card.id, taskId })
  }

  const hasExisting = card.attachmentCount > 0 || false
  const { data: attachments = [], isLoading: loadingAttachments, refetch } =
    useCardAttachments(card.id, hasExisting)
  const uploadMutation = useUploadCardAttachment(card.id)
  const deleteMutation = useDeleteCardAttachment(card.id)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return
    setStaged(prev => [...prev, ...Array.from(e.target.files!)])
    setFileInputKey(k => k + 1)
  }

  const removeStaged = (index: number) =>
    setStaged(prev => prev.filter((_, i) => i !== index))

  const handleUploadAll = async () => {
    if (!staged.length) return
    setUploading(true)
    for (const file of staged) {
      await uploadMutation.mutateAsync(file)
    }
    setStaged([])
    setUploading(false)
    refetch()
  }

  const handleDeleteAttachment = (attachmentId: string) =>
    deleteMutation.mutate(attachmentId)

  const handleDownload = (att: CardAttachmentDto) => {
    const a = document.createElement('a')
    a.href     = att.downloadUrl
    a.target   = '_blank'
    a.download = att.fileName
    a.click()
  }
  const createdStr = card.createdAt
    ? format(parseISO(card.createdAt), 'd MMM yyyy', { locale: sv })
    : null
  const comments = card.comments ?? []

  const handleSendComment = () => {
    const t = commentText.trim()
    if (!t) return
    onAddComment(t)
    setCommentText('')
  }

  return (
  <>
    <motion.div
      className="fixed inset-0 bg-black/60 flex items-start justify-center pt-12 px-4 z-50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReduced ? 0 : 0.15 }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="bg-bg-card border border-mild rounded-xl w-full max-w-3xl shadow-modal flex flex-col"
        style={{ maxHeight: 'calc(100vh - 6rem)' }}
        initial={{ opacity: 0, scale: 0.96, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: prefersReduced ? 0 : 0.18, ease: 'easeOut' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-subtle shrink-0">
          <h2 className="text-sm font-semibold text-text-1 truncate pr-4">{card.title}</h2>
          <button
            onClick={onClose}
            className="w-6 h-6 shrink-0 flex items-center justify-center rounded bg-bg-hover text-text-2 hover:text-text-1 text-lg leading-none transition-colors"
          >
            ×
          </button>
        </div>

        {/* Body — two columns */}
        <div className="flex flex-1 overflow-hidden min-h-0">

          {/* Left: card details */}
          <div className="flex-1 px-5 py-5 overflow-y-auto space-y-5 border-r border-subtle">
            {card.text ? (
              <div>
                <p className="field-label mb-1.5">Beskrivning</p>
                <p className="text-sm text-text-2 leading-relaxed whitespace-pre-wrap">{card.text}</p>
              </div>
            ) : (
              <p className="text-sm text-text-3 italic">Ingen beskrivning</p>
            )}

            {card.category && (
              <div>
                <p className="field-label mb-1.5">Kategori</p>
                <span className="inline-block text-xs font-medium bg-purple-bg text-purple-light border border-purple/20 rounded px-2 py-0.5">
                  {card.category}
                </span>
              </div>
            )}

            {card.url && (
              <div>
                <p className="field-label mb-1.5">Länk</p>
                <a
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-purple-light hover:underline break-all"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                    <polyline points="15 3 21 3 21 9"/>
                    <line x1="10" y1="14" x2="21" y2="3"/>
                  </svg>
                  {card.url}
                </a>
              </div>
            )}

            {/* Attachments */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="field-label">Bilagor</p>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1 text-xs text-text-2 hover:text-text-1 transition-colors"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                  Lägg till
                </button>
              </div>

              {/* Existing attachments */}
              {loadingAttachments ? (
                <div className="space-y-2">
                  {Array.from({ length: card.attachmentCount }).map((_, i) => (
                    <div key={i} className="animate-pulse h-10 bg-bg-hover rounded-lg" />
                  ))}
                </div>
              ) : attachments.length > 0 && (
                <div className="space-y-1.5 mb-3">
                  {attachments.map(att => (
                    <div key={att.id} className="flex items-center gap-2 rounded-lg border border-subtle overflow-hidden">
                      {att.contentType.startsWith('image/') ? (
                        <button onClick={() => setPreviewAtt(att)} className="shrink-0">
                          <img
                            src={att.downloadUrl}
                            alt={att.fileName}
                            className="w-12 h-10 object-cover"
                          />
                        </button>
                      ) : (
                        <button
                          onClick={() => setPreviewAtt(att)}
                          className="shrink-0 w-12 h-10 flex items-center justify-center bg-bg-hover hover:bg-bg-card transition-colors"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-red-400">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                            <polyline points="14 2 14 8 20 8"/>
                          </svg>
                        </button>
                      )}
                      <span
                        className="flex-1 text-xs text-text-2 truncate cursor-pointer hover:text-text-1 transition-colors"
                        onClick={() => setPreviewAtt(att)}
                      >
                        {att.fileName}
                      </span>
                      <div className="flex items-center gap-1 pr-2 shrink-0">
                        <button
                          onClick={() => handleDownload(att)}
                          className="p-1 text-text-3 hover:text-text-1 transition-colors"
                          title="Ladda ner"
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7 10 12 15 17 10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteAttachment(att.id)}
                          disabled={deleteMutation.isPending}
                          className="p-1 text-text-3 hover:text-danger transition-colors disabled:opacity-40"
                          title="Ta bort"
                        >
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Staged (not yet uploaded) files */}
              {staged.length > 0 && (
                <div className="space-y-1.5 mb-3">
                  {staged.map((file, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-lg border border-dashed border-mild px-3 py-2">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-text-3 shrink-0">
                        {file.type.startsWith('image/') ? (
                          <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></>
                        ) : (
                          <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></>
                        )}
                      </svg>
                      <span className="flex-1 text-xs text-text-2 truncate">{file.name}</span>
                      <span className="text-[10px] text-text-3 shrink-0">Ej sparad</span>
                      <button
                        onClick={() => removeStaged(i)}
                        className="p-1 text-text-3 hover:text-danger transition-colors shrink-0"
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </button>
                    </div>
                  ))}
                  <Button size="sm" loading={uploading} onClick={handleUploadAll} className="w-full">
                    Ladda upp {staged.length} {staged.length === 1 ? 'fil' : 'filer'}
                  </Button>
                </div>
              )}

              {/* Empty state */}
              {!loadingAttachments && attachments.length === 0 && staged.length === 0 && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full border-2 border-dashed border-subtle rounded-lg p-4 text-center hover:border-mild hover:bg-bg-hover transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-text-3 mx-auto mb-1.5">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                  </svg>
                  <p className="text-xs text-text-3">Klicka för att lägga till bild eller PDF</p>
                </button>
              )}

              <input
                key={fileInputKey}
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {/* Tasks / checklist */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="field-label">Uppgifter</p>
                {localTasks.length > 0 && (
                  <span className="text-[10px] text-text-3">{doneCount} av {localTasks.length} klara</span>
                )}
              </div>

              {localTasks.length > 0 && (
                <div className="h-1 rounded-full bg-bg-hover overflow-hidden mb-3">
                  <div
                    className="h-full bg-success rounded-full transition-all"
                    style={{ width: `${Math.round((doneCount / localTasks.length) * 100)}%` }}
                  />
                </div>
              )}

              {localTasks.length > 0 && (
                <div className="space-y-0.5 mb-2">
                  {localTasks.map(task => (
                    <div key={task.id} className="flex items-center gap-2 group/task py-1 rounded hover:bg-bg-hover px-1 -mx-1">
                      <button
                        onClick={() => handleToggleTask(task.id, !task.completed)}
                        className={clsx(
                          'w-4 h-4 shrink-0 rounded border transition-colors flex items-center justify-center',
                          task.completed
                            ? 'bg-success border-success text-white'
                            : 'border-mild bg-transparent hover:border-success/60'
                        )}
                      >
                        {task.completed && (
                          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                          </svg>
                        )}
                      </button>
                      <span className={clsx('flex-1 text-xs', task.completed ? 'line-through text-text-3' : 'text-text-2')}>
                        {task.title}
                      </span>
                      <button
                        onClick={() => handleDeleteTask(task.id)}
                        className="opacity-0 group-hover/task:opacity-100 p-0.5 text-text-3 hover:text-danger transition-all"
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {addingTask ? (
                <div className="space-y-1.5">
                  <input
                    autoFocus
                    value={newTaskTitle}
                    onChange={e => setNewTaskTitle(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') handleAddTask()
                      if (e.key === 'Escape') { setAddingTask(false); setNewTaskTitle('') }
                    }}
                    placeholder="Uppgiftens titel..."
                    className="field-input text-xs w-full"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleAddTask}
                      disabled={!newTaskTitle.trim() || createTaskMut.isPending}
                      className="text-xs font-medium text-success hover:opacity-70 disabled:opacity-40 transition-opacity"
                    >
                      {createTaskMut.isPending ? 'Sparar…' : 'Lägg till'}
                    </button>
                    <button
                      onClick={() => { setAddingTask(false); setNewTaskTitle('') }}
                      className="text-xs text-text-3 hover:text-text-1 transition-colors"
                    >
                      Avbryt
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setAddingTask(true)}
                  className="flex items-center gap-1 text-xs text-text-3 hover:text-text-1 transition-colors"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                  </svg>
                  Lägg till uppgift
                </button>
              )}
            </div>

            {card.tags.length > 0 && (
              <div>
                <p className="field-label mb-1.5">Taggar</p>
                <div className="flex flex-wrap gap-1">
                  {card.tags.map(t => (
                    <span key={t} className="text-[10px] font-medium bg-bg-hover text-text-2 border border-subtle rounded-full px-2 py-0.5">{t}</span>
                  ))}
                </div>
              </div>
            )}

            {card.assignees.length > 0 && (
              <div>
                <p className="field-label mb-1.5">Tilldelade</p>
                <div className="flex flex-wrap gap-1.5">
                  {card.assignees.map(a => (
                    <span key={a.id} className="flex items-center gap-1.5 text-[10px] text-text-2">
                      <div className="w-5 h-5 rounded-full bg-purple-bg border border-purple/30 flex items-center justify-center text-[8px] font-bold text-purple-light shrink-0">
                        {initials(a.fullName)}
                      </div>
                      {a.fullName}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {createdStr && (
              <div className="pt-3 border-t border-subtle">
                <p className="text-[10px] text-text-3">Skapad {createdStr}</p>
              </div>
            )}
          </div>

          {/* Right: activity / comments */}
          <div className="w-72 shrink-0 flex flex-col bg-bg overflow-hidden">
            {/* Section header */}
            <div className="px-4 py-3 border-b border-subtle shrink-0">
              <div className="flex items-center gap-2 text-text-3">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
                <span className="text-xs font-medium">Kommentera på aktivitet</span>
              </div>
            </div>

            {/* Comment input */}
            <div className="px-4 py-3 border-b border-subtle shrink-0">
              <div className="flex gap-2">
                <div title={authorName} className="w-6 h-6 rounded-full bg-purple-bg border border-purple/30 flex items-center justify-center text-[9px] font-bold text-purple-light shrink-0 mt-0.5">
                  {authorInitials}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="relative">
                  <textarea
                    ref={commentRef}
                    value={commentText}
                    onChange={handleCommentChange}
                    onKeyDown={e => {
                      if (e.key === 'Escape') { setMentionQuery(null); return }
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleSendComment()
                    }}
                    placeholder="Skriv en kommentar... @ för att nämna någon"
                    className="field-input text-xs min-h-[56px] resize-none w-full"
                  />
                  {mentionQuery !== null && mentionOptions.length > 0 && (
                    <div className="absolute z-50 left-0 right-0 top-full -mt-1 bg-bg-card border border-subtle rounded-lg shadow-modal overflow-hidden">
                      {mentionOptions.map(o => (
                        <button
                          key={o.id}
                          type="button"
                          onMouseDown={e => { e.preventDefault(); insertMention(o.name) }}
                          className="w-full text-left px-3 py-2 text-xs text-text-1 hover:bg-bg-hover transition-colors flex items-center gap-2"
                        >
                          <span className="w-5 h-5 rounded-full bg-purple-bg border border-purple/30 flex items-center justify-center text-[8px] font-bold text-purple-light shrink-0">
                            {initials(o.name)}
                          </span>
                          {o.name}
                        </button>
                      ))}
                    </div>
                  )}
                  </div>
                  {commentText.trim() && (
                    <Button size="sm" onClick={handleSendComment}>Skicka</Button>
                  )}
                </div>
              </div>
            </div>

            {/* Comment history */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
              {comments.length === 0 ? (
                <p className="text-[11px] text-text-3/60 text-center pt-4">Inga kommentarer än</p>
              ) : (
                [...comments].reverse().map(c => {
                  const cDate = format(parseISO(c.createdAt), 'd MMM, HH:mm', { locale: sv })
                  const cInit = initials(c.authorName)
                  return (
                    <div key={c.id} className="flex gap-2">
                      <div className="w-6 h-6 rounded-full bg-bg-card border border-subtle flex items-center justify-center text-[9px] font-bold text-text-2 shrink-0 mt-0.5">
                        {cInit}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold text-text-1">{c.authorName}</span>
                          <span className="text-[10px] text-text-3">{cDate}</span>
                        </div>
                        <p className="text-xs text-text-2 mt-0.5 leading-relaxed break-words">{renderCommentText(c.text)}</p>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-subtle flex items-center gap-2 shrink-0">
          <Button variant="danger" size="sm" onClick={onDelete}>Ta bort</Button>
          <span className="flex-1" />
          <Button variant="secondary" onClick={onClose}>Stäng</Button>
          <Button onClick={onEdit}>Redigera</Button>
        </div>
      </motion.div>
    </motion.div>

    {previewAtt && (
      <AttachmentPreviewModal attachment={previewAtt} onClose={() => setPreviewAtt(null)} />
    )}
  </>
  )
}

// ── Single-Input Modal (board name) ───────────────────────────

function NameModal({
  title,
  label,
  defaultValue,
  placeholder,
  onSave,
  onClose,
}: {
  title: string
  label: string
  defaultValue?: string
  placeholder?: string
  onSave: (name: string) => void
  onClose: () => void
}) {
  const [value, setValue] = useState(defaultValue ?? '')
  const [err,   setErr]   = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!value.trim()) { setErr(`${label} krävs`); return }
    onSave(value.trim())
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button onClick={handleSubmit}>Spara</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit}>
        <label className="field-label">{label}</label>
        <input
          autoFocus
          className="field-input"
          value={value}
          onChange={e => { setValue(e.target.value); setErr('') }}
          placeholder={placeholder}
        />
        {err && <p className="text-xs text-danger mt-1">{err}</p>}
      </form>
    </Modal>
  )
}

// ── Confirm Delete Modal ───────────────────────────────────────

function ConfirmDeleteModal({
  message,
  onConfirm,
  onClose,
}: {
  message: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal
      title="Bekräfta borttagning"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Avbryt</Button>
          <Button variant="danger" onClick={onConfirm}>Ta bort</Button>
        </>
      }
    >
      <p className="text-sm text-text-2">{message}</p>
    </Modal>
  )
}

// ── Kanban Card ────────────────────────────────────────────────

function KanbanCard({
  card,
  settings,
  onDetail,
  onDragStart,
  isDragging,
}: {
  card: BoardCard
  settings: CardSettings
  onDetail: () => void
  onDragStart: (e: React.DragEvent) => void
  isDragging: boolean
}) {
  const commentCount = (card.comments ?? []).length
  const cardTasks    = card.tasks ?? []
  const accent = card.category ? categoryAccent(card.category) : 'transparent'
  const hasFooter = card.assignees.length > 0
    || (settings.showComments && (commentCount > 0 || card.attachmentCount > 0))
    || cardTasks.length > 0

  return (
    <div
      draggable
      onDragStart={e => { e.stopPropagation(); onDragStart(e) }}
      onClick={onDetail}
      style={{ borderLeft: `3px solid ${accent}` }}
      className={clsx(
        'group bg-bg border border-subtle rounded-lg cursor-pointer select-none overflow-hidden',
        'hover:border-mild hover:shadow-sm transition-all',
        isDragging && 'opacity-40 scale-95'
      )}
    >
      {/* Main content */}
      <div className="px-3 pt-3 pb-2.5 space-y-1.5">
        {card.category && (
          <p className="text-[9px] font-semibold uppercase tracking-wider leading-none" style={{ color: accent }}>
            {card.category}
          </p>
        )}

        <p className="text-sm font-medium text-text-1 leading-snug">{card.title}</p>

        {settings.showDescription && card.text && (
          <p className="text-xs text-text-3 leading-relaxed line-clamp-2">{card.text}</p>
        )}

        {settings.showTags && card.tags.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap pt-0.5">
            {card.tags.slice(0, 2).map(t => (
              <span key={t} className="text-[10px] bg-bg-hover text-text-3 border border-subtle rounded-full px-1.5 py-0.5">
                {t}
              </span>
            ))}
            {card.tags.length > 2 && (
              <span className="text-[10px] text-text-3">+{card.tags.length - 2}</span>
            )}
          </div>
        )}

        {card.url && (
          <a
            href={card.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            className="inline-flex items-center gap-1 text-[10px] text-purple-light/80 hover:text-purple-light transition-colors truncate max-w-full mt-0.5"
          >
            <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
              <polyline points="15 3 21 3 21 9"/>
              <line x1="10" y1="14" x2="21" y2="3"/>
            </svg>
            {card.url}
          </a>
        )}
      </div>

      {/* Footer: assignees left, meta icons right */}
      {hasFooter && (
        <div className="flex items-center justify-between px-3 pb-2.5 gap-2">
          {card.assignees.length > 0 ? (
            <div className="flex items-center shrink-0">
              {card.assignees.slice(0, 3).map((a, i) => (
                <div
                  key={a.id}
                  title={a.fullName}
                  style={{ marginLeft: i > 0 ? '-5px' : 0 }}
                  className="w-5 h-5 rounded-full bg-purple-bg border-2 border-bg flex items-center justify-center text-[7px] font-bold text-purple-light"
                >
                  {initials(a.fullName)}
                </div>
              ))}
              {card.assignees.length > 3 && (
                <span className="text-[9px] text-text-3 ml-1.5">+{card.assignees.length - 3}</span>
              )}
            </div>
          ) : <span />}

          <div className="flex items-center gap-2 ml-auto">
            {cardTasks.length > 0 && (
              <span className="text-[10px] text-text-3 flex items-center gap-0.5" title="Uppgifter">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 11 12 14 22 4"/>
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                </svg>
                {cardTasks.filter(t => t.completed).length}/{cardTasks.length}
              </span>
            )}
            {settings.showComments && (
              <>
                {card.attachmentCount > 0 && (
                  <span className="text-[10px] text-text-3 flex items-center gap-0.5" title="Bilagor">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                    </svg>
                    {card.attachmentCount}
                  </span>
                )}
                {commentCount > 0 && (
                  <span className="text-[10px] text-text-3 flex items-center gap-0.5">
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                    </svg>
                    {commentCount}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Kanban Column ──────────────────────────────────────────────

function KanbanColumn({
  column,
  colorIndex,
  settings,
  onAddCard,
  onCardDetail,
  onDeleteColumn,
  onRenameColumn,
  onCardDragStart,
  onColDragStart,
  onDragOver,
  onDrop,
  onDragLeave,
  isCardDragOver,
  isColDragOver,
  draggingCardId,
}: {
  column: BoardColumn
  colorIndex: number
  settings: CardSettings
  onAddCard: () => void
  onCardDetail: (card: BoardCard) => void
  onDeleteColumn: () => void
  onRenameColumn: (title: string) => void
  onCardDragStart: (e: React.DragEvent, cardId: string) => void
  onColDragStart: (e: React.DragEvent) => void
  onDragOver: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
  onDragLeave: () => void
  isCardDragOver: boolean
  isColDragOver: boolean
  draggingCardId: string | null
}) {
  const [editing,     setEditing]     = useState(false)
  const [titleValue,  setTitleValue]  = useState(column.title)
  const [menuOpen,    setMenuOpen]    = useState(false)
  const menuRef  = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const colRef   = useRef<HTMLDivElement>(null)

  const color = colColor(colorIndex)

  // Sync title if column prop changes
  useEffect(() => { setTitleValue(column.title) }, [column.title])

  // Close menu on outside click
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const commitTitle = () => {
    const t = titleValue.trim()
    if (t && t !== column.title) onRenameColumn(t)
    else setTitleValue(column.title)
    setEditing(false)
  }

  const startEdit = () => {
    setEditing(true)
    setTimeout(() => inputRef.current?.select(), 0)
  }

  return (
    <div className="w-72 flex-shrink-0 flex flex-col">
      <div
        ref={colRef}
        className={clsx(
          'flex flex-col flex-1 bg-bg-card rounded-xl border border-subtle border-t-2 overflow-hidden transition-colors',
          color.top,
          isCardDragOver && 'border-purple/50',
          isColDragOver  && 'ring-2 ring-purple/60 ring-offset-1 ring-offset-bg scale-[1.01]'
        )}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        {/* Column header */}
        <div className="flex items-center gap-1.5 px-3 py-3 border-b border-subtle">
          {/* Grip handle for column drag */}
          <div
            draggable
            onDragStart={e => {
              e.stopPropagation()
              if (colRef.current) {
                e.dataTransfer.setDragImage(colRef.current, 20, 20)
              }
              onColDragStart(e)
            }}
            className="cursor-grab active:cursor-grabbing p-0.5 text-text-3/40 hover:text-text-3 transition-colors shrink-0"
            title="Dra för att flytta kolumn"
          >
            <svg width="10" height="14" viewBox="0 0 10 16" fill="currentColor">
              <circle cx="3" cy="2"  r="1.5"/>
              <circle cx="7" cy="2"  r="1.5"/>
              <circle cx="3" cy="7"  r="1.5"/>
              <circle cx="7" cy="7"  r="1.5"/>
              <circle cx="3" cy="12" r="1.5"/>
              <circle cx="7" cy="12" r="1.5"/>
            </svg>
          </div>

          {/* Inline-editable title */}
          {editing ? (
            <input
              ref={inputRef}
              autoFocus
              value={titleValue}
              onChange={e => setTitleValue(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={e => {
                if (e.key === 'Enter')  { e.preventDefault(); commitTitle() }
                if (e.key === 'Escape') { setTitleValue(column.title); setEditing(false) }
              }}
              className="flex-1 bg-transparent text-sm font-semibold outline-none border-b border-purple pb-0.5 min-w-0"
            />
          ) : (
            <button
              onClick={startEdit}
              title="Klicka för att byta namn"
              className={clsx('flex-1 text-left text-sm font-semibold truncate hover:opacity-80 transition-opacity', color.accent)}
            >
              {column.title}
            </button>
          )}

          {/* Card count */}
          <span className="text-xs text-text-3 bg-bg-hover px-1.5 py-0.5 rounded-full font-medium shrink-0">
            {column.cards.length}
          </span>

          {/* Delete menu */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              onClick={() => setMenuOpen(v => !v)}
              title="Kolumnalternativ"
              className="w-6 h-6 flex items-center justify-center rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-sm font-bold leading-none tracking-tighter"
            >
              •••
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-7 w-40 bg-bg-card border border-subtle rounded-lg shadow-modal z-20 overflow-hidden">
                <button
                  onClick={() => { setMenuOpen(false); onDeleteColumn() }}
                  className="w-full text-left px-3 py-2 text-sm text-danger hover:bg-danger-bg transition-colors"
                >
                  Ta bort kolumn
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Cards */}
        <div
          className={clsx(
            'flex flex-col gap-2 p-2.5 flex-1 min-h-[60px] transition-colors',
            isCardDragOver && 'bg-purple-bg/10'
          )}
        >
          {column.cards.map(card => (
            <KanbanCard
              key={card.id}
              card={card}
              settings={settings}
              onDetail={() => onCardDetail(card)}
              onDragStart={e => onCardDragStart(e, card.id)}
              isDragging={draggingCardId === card.id}
            />
          ))}
        </div>

        {/* Add card */}
        <button
          onClick={onAddCard}
          className="flex items-center gap-1.5 px-3 py-2.5 text-xs text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors border-t border-subtle"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Lägg till ett kort
        </button>
      </div>
    </div>
  )
}

// ── Add Column button ──────────────────────────────────────────

function AddColumnButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="w-72 flex-shrink-0">
      <button
        onClick={onClick}
        className="w-full h-12 flex items-center justify-center gap-2 rounded-xl border border-dashed border-subtle text-sm text-text-3 hover:text-text-1 hover:border-mild hover:bg-bg-card transition-all"
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        Lägg till kolumn
      </button>
    </div>
  )
}

// ── Page ───────────────────────────────────────────────────────

type CardModal =
  | { mode: 'add'; columnId: string }
  | { mode: 'edit'; columnId: string; card: BoardCard }

type DeleteTarget =
  | { type: 'card'; columnId: string; card: BoardCard }
  | { type: 'column'; column: BoardColumn }
  | { type: 'board'; boardId: string }

export function BoardsPage() {
  const { employee } = useAuth()
  const { showToast } = useToast()
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const authorName = employee?.profile
    ? `${employee.profile.firstName} ${employee.profile.lastName}`
    : (employee?.email ?? 'Okänd')
  const authorInits = initials(authorName)

  const { data: serverBoards, isLoading: boardsLoading } = useBoards()

  const [boards,        setBoards]        = useState<Board[]>([])
  const [activeBoardId, setActiveBoardId] = useState<string>('')

  // Sync from server
  useEffect(() => {
    if (!serverBoards) return
    setBoards(serverBoards)
    setActiveBoardId(prev => {
      if (prev && serverBoards.find(b => b.id === prev)) return prev
      const stored = localStorage.getItem(ACTIVE_KEY)
      const valid  = serverBoards.find(b => b.id === stored)
      return valid ? stored! : serverBoards[0]?.id ?? ''
    })
  }, [serverBoards])


  // Mutations
  const updateBoardMut  = useUpdateBoard()
  const deleteBoardMut  = useDeleteBoard()
  const createColumnMut = useCreateColumn()
  const updateColumnMut = useUpdateColumn()
  const deleteColumnMut = useDeleteColumn()
  const createCardMut   = useCreateCard()
  const updateCardMut   = useUpdateCard()
  const deleteCardMut   = useDeleteCard()
  const createCommentMut = useCreateComment()

  // Modal states
  const [cardModal,     setCardModal]     = useState<CardModal | null>(null)
  const [cardDetail,    setCardDetail]    = useState<{ columnId: string; card: BoardCard } | null>(null)
  const [newBoardOpen,  setNewBoardOpen]  = useState(false)
  const [renameBoardId, setRenameBoardId] = useState<string | null>(null)
  const [deleteTarget,  setDeleteTarget]  = useState<DeleteTarget | null>(null)
  const [addMenuOpen,   setAddMenuOpen]   = useState(false)
  const [copySourceId,  setCopySourceId]  = useState<string | null>(null)
  const addMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!addMenuOpen) return
    const handler = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [addMenuOpen])

  // Deep-link: ?card=<id> from mention email — auto-open that card
  useEffect(() => {
    const cardId = searchParams.get('card')
    if (!cardId || !boards.length) return
    for (const board of boards) {
      for (const col of board.columns) {
        const card = col.cards.find(c => c.id === cardId)
        if (card) {
          setActiveBoardId(board.id)
          localStorage.setItem(ACTIVE_KEY, board.id)
          setCardDetail({ columnId: col.id, card })
          setSearchParams({}, { replace: true })
          return
        }
      }
    }
  }, [boards, searchParams])

  // Filter state
  const [filters, setFilters] = useState<BoardFilters>({ assigneeIds: [], tagQuery: '' })

  // Card display settings
  const [settings,     setSettings]     = useState<CardSettings>(loadCardSettings)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!settingsOpen) return
    const h = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) setSettingsOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [settingsOpen])

  const toggleSetting = (key: keyof CardSettings) => {
    setSettings(prev => {
      const next = { ...prev, [key]: !prev[key] }
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      return next
    })
  }

  const { data: employees } = useEmployees()
  const filterAdmins = (employees ?? [])
    .filter(e => (e.role === 'ADMIN' || e.role === 'SUPERADMIN') && e.isActive && e.profile)
    .map(e => ({ id: e.id, name: `${e.profile!.firstName} ${e.profile!.lastName}`.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name, 'sv'))

  const toggleFilterAssignee = (id: string) =>
    setFilters(f => ({
      ...f,
      assigneeIds: f.assigneeIds.includes(id)
        ? f.assigneeIds.filter(x => x !== id)
        : [...f.assigneeIds, id],
    }))

  const hasActiveFilters = filters.assigneeIds.length > 0 || !!filters.tagQuery

  // Drag state
  const [cardDrag,      setCardDrag]      = useState<{ cardId: string; fromColumnId: string } | null>(null)
  const [cardDragOver,  setCardDragOver]  = useState<string | null>(null)
  const [colDragId,     setColDragId]     = useState<string | null>(null)
  const [colDragOver,   setColDragOver]   = useState<string | null>(null)

  // Refs for immediate drag-mode check in event handlers
  const cardDragRef = useRef<typeof cardDrag>(null)
  const colDragRef  = useRef<string | null>(null)

  const activeBoard = boards.find(b => b.id === activeBoardId) ?? boards[0]

  // Optimistic local update helper
  const updateLocal = (next: Board[]) => setBoards(next)

  const switchBoard = (id: string) => {
    setActiveBoardId(id)
    localStorage.setItem(ACTIVE_KEY, id)
  }

  // ── Board actions ──────────────────────────────────────────

  const addBoard = async (name: string) => {
    try {
      const newBoard = await api.post<{ success: boolean; data: Board }>('/api/boards', { name }).then(r => r.data.data)
      await Promise.all([
        api.post(`/api/boards/${newBoard.id}/columns`, { title: 'Att göra', colorIndex: 0, position: 0 }),
        api.post(`/api/boards/${newBoard.id}/columns`, { title: 'Pågående', colorIndex: 1, position: 1 }),
        api.post(`/api/boards/${newBoard.id}/columns`, { title: 'Klart',    colorIndex: 4, position: 2 }),
      ])
      await qc.invalidateQueries({ queryKey: ['boards'] })
      switchBoard(newBoard.id)
      setNewBoardOpen(false)
    } catch {
      showToast('Kunde inte skapa board', 'error')
    }
  }

  const copyBoard = async (sourceBoardId: string, name: string) => {
    const source = boards.find(b => b.id === sourceBoardId)
    if (!source) return
    try {
      const newBoard = await api.post<{ success: boolean; data: Board }>('/api/boards', { name }).then(r => r.data.data)
      await Promise.all(
        source.columns.map((c, i) =>
          api.post(`/api/boards/${newBoard.id}/columns`, { title: c.title, colorIndex: c.colorIndex, position: i })
        )
      )
      await qc.invalidateQueries({ queryKey: ['boards'] })
      switchBoard(newBoard.id)
      setCopySourceId(null)
    } catch {
      showToast('Kunde inte kopiera board', 'error')
    }
  }

  const renameBoard = (id: string, name: string) => {
    updateLocal(boards.map(b => b.id === id ? { ...b, name } : b))
    updateBoardMut.mutate({ id, name })
    setRenameBoardId(null)
  }

  const deleteBoard = (id: string) => {
    const next = boards.filter(b => b.id !== id)
    if (activeBoardId === id) switchBoard(next[0]?.id ?? '')
    updateLocal(next)
    deleteBoardMut.mutate(id)
    setDeleteTarget(null)
  }

  // ── Column actions ─────────────────────────────────────────

  const addColumn = () => {
    if (!activeBoard) return
    const colorIndex = activeBoard.columns.length % COLUMN_PALETTE.length
    const position   = activeBoard.columns.length
    createColumnMut.mutate({ boardId: activeBoard.id, title: 'Ny kolumn', colorIndex, position })
  }

  const renameColumnAction = (columnId: string, title: string) => {
    if (!activeBoard) return
    const col = activeBoard.columns.find(c => c.id === columnId)
    if (!col) return
    updateLocal(boards.map(b =>
      b.id !== activeBoard.id ? b
        : { ...b, columns: b.columns.map(c => c.id === columnId ? { ...c, title } : c) }
    ))
    updateColumnMut.mutate({ boardId: activeBoard.id, columnId, title, colorIndex: col.colorIndex, position: col.position })
  }

  const deleteColumnAction = (columnId: string) => {
    if (!activeBoard) return
    updateLocal(boards.map(b =>
      b.id !== activeBoard.id ? b
        : { ...b, columns: b.columns.filter(c => c.id !== columnId) }
    ))
    deleteColumnMut.mutate({ boardId: activeBoard.id, columnId })
    setDeleteTarget(null)
  }

  // ── Card actions ───────────────────────────────────────────

  const addCard = (columnId: string, data: CardFormData) => {
    if (!activeBoard) return
    const position   = activeBoard.columns.find(c => c.id === columnId)?.cards.length ?? 0
    const assigneeIds = data.assignees.map(a => a.id)
    createCardMut.mutate({ columnId, title: data.title, text: data.text, category: data.category, url: data.url, assigneeIds, tags: data.tags, position })
    setCardModal(null)
  }

  const editCard = (columnId: string, cardId: string, data: CardFormData) => {
    if (!activeBoard) return
    const col  = activeBoard.columns.find(c => c.id === columnId)
    const card = col?.cards.find(c => c.id === cardId)
    if (!card) return
    updateLocal(boards.map(b =>
      b.id !== activeBoard.id ? b : {
        ...b,
        columns: b.columns.map(c =>
          c.id !== columnId ? c : {
            ...c,
            cards: c.cards.map(cd => cd.id !== cardId ? cd : { ...cd, ...data }),
          }
        ),
      }
    ))
    const assigneeIds = data.assignees.map(a => a.id)
    updateCardMut.mutate({ columnId, cardId, title: data.title, text: data.text, category: data.category, url: data.url, assigneeIds, tags: data.tags, position: card.position })
    setCardModal(null)
    setCardDetail(prev =>
      prev?.card.id === cardId ? { ...prev, card: { ...prev.card, ...data } } : prev
    )
  }

  const deleteCard = (columnId: string, cardId: string) => {
    if (!activeBoard) return
    updateLocal(boards.map(b =>
      b.id !== activeBoard.id ? b : {
        ...b,
        columns: b.columns.map(c =>
          c.id !== columnId ? c : { ...c, cards: c.cards.filter(cd => cd.id !== cardId) }
        ),
      }
    ))
    deleteCardMut.mutate({ columnId, cardId })
    setDeleteTarget(null)
    setCardDetail(null)
  }

  const addComment = (_columnId: string, cardId: string, text: string) => {
    createCommentMut.mutate({ cardId, text }, {
      onSuccess: (comment: BoardComment) => {
        setCardDetail(prev =>
          prev?.card.id === cardId
            ? { ...prev, card: { ...prev.card, comments: [...(prev.card.comments ?? []), comment] } }
            : prev
        )
      },
    })
  }

  // ── Drag & Drop ────────────────────────────────────────────

  // Card drag
  const handleCardDragStart = (e: React.DragEvent, cardId: string, fromColumnId: string) => {
    cardDragRef.current = { cardId, fromColumnId }
    colDragRef.current  = null
    setCardDrag({ cardId, fromColumnId })
    setColDragId(null)
    e.dataTransfer.effectAllowed = 'move'
  }

  // Column drag
  const handleColDragStart = (e: React.DragEvent, colId: string) => {
    colDragRef.current  = colId
    cardDragRef.current = null
    setColDragId(colId)
    setCardDrag(null)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (colDragRef.current) setColDragOver(targetId)
    else                    setCardDragOver(targetId)
  }

  const handleDragLeave = () => {
    setCardDragOver(null)
    setColDragOver(null)
  }

  const handleDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault()
    setCardDragOver(null)
    setColDragOver(null)

    // Column reorder
    if (colDragRef.current && activeBoard) {
      const fromId = colDragRef.current
      if (fromId !== targetColId) {
        const cols  = [...activeBoard.columns]
        const fromI = cols.findIndex(c => c.id === fromId)
        const toI   = cols.findIndex(c => c.id === targetColId)
        if (fromI !== -1 && toI !== -1) {
          const [moved] = cols.splice(fromI, 1)
          cols.splice(toI, 0, moved)
          const reordered = cols.map((c, i) => ({ ...c, position: i }))
          updateLocal(boards.map(b => b.id === activeBoard.id ? { ...b, columns: reordered } : b))
          // Sync all column positions to server
          reordered.forEach(c =>
            updateColumnMut.mutate({ boardId: activeBoard.id, columnId: c.id, title: c.title, colorIndex: c.colorIndex, position: c.position })
          )
        }
      }
      colDragRef.current = null
      setColDragId(null)
      return
    }

    // Card move
    if (cardDragRef.current && activeBoard) {
      const { cardId, fromColumnId } = cardDragRef.current
      if (fromColumnId !== targetColId) {
        const fromCol = activeBoard.columns.find(c => c.id === fromColumnId)
        const card    = fromCol?.cards.find(c => c.id === cardId)
        if (card) {
          const targetCol  = activeBoard.columns.find(c => c.id === targetColId)
          const newPosition = targetCol?.cards.length ?? 0
          updateLocal(boards.map(b => {
            if (b.id !== activeBoard.id) return b
            return {
              ...b,
              columns: b.columns.map(col => {
                if (col.id === fromColumnId) return { ...col, cards: col.cards.filter(c => c.id !== cardId) }
                if (col.id === targetColId)  return { ...col, cards: [...col.cards, card] }
                return col
              }),
            }
          }))
          updateCardMut.mutate({
            columnId: fromColumnId, cardId,
            title: card.title, text: card.text, category: card.category, url: card.url,
            assigneeIds: card.assignees.map(a => a.id), tags: card.tags,
            position: newPosition, targetColumnId: targetColId,
          })
        }
      }
      cardDragRef.current = null
      setCardDrag(null)
    }
  }

  const handleDragEnd = () => {
    cardDragRef.current = null
    colDragRef.current  = null
    setCardDrag(null)
    setColDragId(null)
    setCardDragOver(null)
    setColDragOver(null)
  }

  // ── Render ─────────────────────────────────────────────────

  if (boardsLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-6 w-24 bg-bg-hover rounded" />
        <div className="flex gap-4">
          {[1,2,3].map(i => (
            <div key={i} className="w-72 flex-shrink-0 bg-bg-card border border-subtle rounded-xl p-3 space-y-2">
              <div className="h-4 w-20 bg-bg-hover rounded" />
              {[1,2].map(j => <div key={j} className="h-16 bg-bg-hover rounded-lg" />)}
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (!activeBoard) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold text-text-1">Boards</h1>
          <button
            onClick={() => setNewBoardOpen(true)}
            className="w-6 h-6 flex items-center justify-center rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-lg leading-none"
            title="Ny board"
          >+</button>
        </div>
        <p className="text-sm text-text-3">Inga boards ännu. Skapa ett för att komma igång.</p>
        {newBoardOpen && (
          <NameModal title="Ny board" label="Namn" placeholder="t.ex. Sprint 1, Design..." onSave={addBoard} onClose={() => setNewBoardOpen(false)} />
        )}
      </div>
    )
  }

  const renamingBoard = renameBoardId ? boards.find(b => b.id === renameBoardId) : null

  return (
    <>
      <div className="flex flex-col h-full space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2 shrink-0">
          <h1 className="text-xl font-semibold text-text-1">Boards</h1>
          <div className="relative" ref={addMenuRef}>
            <button
              onClick={() => setAddMenuOpen(v => !v)}
              className="w-6 h-6 flex items-center justify-center rounded text-text-3 hover:text-text-1 hover:bg-bg-hover transition-colors text-lg leading-none"
              title="Lägg till board"
            >+</button>
            {addMenuOpen && (
              <div className="absolute left-0 top-8 z-50 bg-bg-card border border-subtle rounded-lg shadow-lg py-1 min-w-[180px]">
                <button
                  onClick={() => { setAddMenuOpen(false); setNewBoardOpen(true) }}
                  className="w-full text-left px-3 py-2 text-sm text-text-1 hover:bg-bg-hover transition-colors"
                >
                  Ny board
                </button>
                {boards.length > 0 && (
                  <>
                    <div className="border-t border-subtle my-1" />
                    <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-3">Kopiera från</p>
                    {boards.map(b => (
                      <button
                        key={b.id}
                        onClick={() => { setAddMenuOpen(false); setCopySourceId(b.id) }}
                        className="w-full text-left px-3 py-2 text-sm text-text-2 hover:bg-bg-hover transition-colors truncate"
                      >
                        {b.name}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Board tabs */}
        <div className="flex items-end border-b border-subtle shrink-0">
          {boards.map(board => (
            <div key={board.id} className="relative group flex items-center shrink-0">
              <button
                onClick={() => switchBoard(board.id)}
                className={clsx(
                  'px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
                  activeBoardId === board.id
                    ? 'border-purple text-purple-light'
                    : 'border-transparent text-text-2 hover:text-text-1 hover:border-subtle'
                )}
              >
                {board.name}
              </button>
              <div className={clsx(
                'flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity pr-1',
                activeBoardId === board.id && 'opacity-100'
              )}>
                <button
                  onClick={() => setRenameBoardId(board.id)}
                  title="Byt namn"
                  className="w-5 h-5 flex items-center justify-center text-text-3 hover:text-text-1 transition-colors"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </button>
                {boards.length > 1 && (
                  <button
                    onClick={() => setDeleteTarget({ type: 'board', boardId: board.id })}
                    title="Ta bort board"
                    className="w-5 h-5 flex items-center justify-center text-text-3 hover:text-danger transition-colors"
                  >
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/>
                      <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-1 shrink-0">
          {filterAdmins.map(a => (
            <button
              key={a.id}
              onClick={() => toggleFilterAssignee(a.id)}
              className={clsx(
                'text-[11px] px-2.5 py-1 rounded-md transition-colors whitespace-nowrap',
                filters.assigneeIds.includes(a.id)
                  ? 'bg-purple-bg text-purple-light'
                  : 'text-text-3 hover:text-text-2 hover:bg-bg-hover'
              )}
            >
              {a.name}
            </button>
          ))}

          <div className="relative ml-1">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-3 pointer-events-none">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              className="field-input pl-8 pr-7 py-1.5 text-xs w-40"
              placeholder="Sök på tagg..."
              value={filters.tagQuery}
              onChange={e => setFilters(f => ({ ...f, tagQuery: e.target.value }))}
            />
            {filters.tagQuery && (
              <button
                onClick={() => setFilters(f => ({ ...f, tagQuery: '' }))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-3 hover:text-text-1 transition-colors leading-none text-base"
              >
                ×
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              onClick={() => setFilters({ assigneeIds: [], tagQuery: '' })}
              className="text-[11px] text-text-3 hover:text-text-1 transition-colors ml-1"
            >
              Rensa
            </button>
          )}

          {/* Card settings gear */}
          <div ref={settingsRef} className="relative ml-auto shrink-0">
            <button
              onClick={() => setSettingsOpen(v => !v)}
              title="Kortinställningar"
              className={clsx(
                'w-7 h-7 flex items-center justify-center rounded transition-colors',
                settingsOpen
                  ? 'bg-bg-hover text-text-1'
                  : 'text-text-3 hover:text-text-1 hover:bg-bg-hover'
              )}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
            </button>

            {settingsOpen && (
              <div className="absolute right-0 top-9 z-50 w-52 bg-bg-card border border-subtle rounded-xl shadow-modal py-3 px-4 space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-text-3 mb-1">Visa på kort</p>

                {([ ['showDescription', 'Beskrivning'], ['showTags', 'Taggar'], ['showComments', 'Aktivitet'] ] as [keyof CardSettings, string][]).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-3 cursor-pointer group/toggle">
                    <span className="text-sm text-text-2 group-hover/toggle:text-text-1 transition-colors select-none">{label}</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings[key]}
                      onClick={() => toggleSetting(key)}
                      className={clsx(
                        'w-8 h-[18px] rounded-full transition-colors shrink-0 relative',
                        settings[key] ? 'bg-purple' : 'bg-bg-hover border border-subtle'
                      )}
                    >
                      <span className={clsx(
                        'absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all',
                        settings[key] ? 'right-0.5' : 'left-0.5'
                      )} />
                    </button>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Kanban board */}
        <div className="overflow-x-auto pb-4 -mx-1 px-1 flex-1" onDragEnd={handleDragEnd}>
          <div
            className="flex gap-3 h-full"
            style={{ minWidth: `${activeBoard.columns.length * 288 + activeBoard.columns.length * 12}px` }}
          >
            {activeBoard.columns.map((column, idx) => {
              const filteredColumn = hasActiveFilters
                ? { ...column, cards: filterCards(column.cards, filters) }
                : column

              return (
                <KanbanColumn
                  key={column.id}
                  column={filteredColumn}
                  colorIndex={column.colorIndex ?? idx}
                  settings={settings}
                  onAddCard={() => setCardModal({ mode: 'add', columnId: column.id })}
                  onCardDetail={card => setCardDetail({ columnId: column.id, card })}
                  onDeleteColumn={() => setDeleteTarget({ type: 'column', column })}
                  onRenameColumn={title => renameColumnAction(column.id, title)}
                  onCardDragStart={(e, cardId) => handleCardDragStart(e, cardId, column.id)}
                  onColDragStart={e => handleColDragStart(e, column.id)}
                  onDragOver={e => handleDragOver(e, column.id)}
                  onDrop={e => handleDrop(e, column.id)}
                  onDragLeave={handleDragLeave}
                  isCardDragOver={cardDragOver === column.id}
                  isColDragOver={colDragOver === column.id && colDragId !== column.id}
                  draggingCardId={cardDrag?.fromColumnId === column.id ? cardDrag.cardId : null}
                />
              )
            })}
            <AddColumnButton onClick={addColumn} />
          </div>
        </div>
      </div>

      {/* ── Modals ── */}

      {newBoardOpen && (
        <NameModal title="Ny board" label="Namn" placeholder="t.ex. Sprint 1, Design..." onSave={addBoard} onClose={() => setNewBoardOpen(false)} />
      )}

      {copySourceId && (
        <NameModal
          title={`Kopiera "${boards.find(b => b.id === copySourceId)?.name ?? ''}"`}
          label="Namn på ny board"
          placeholder="t.ex. Sprint 2, Kopia..."
          onSave={name => { copyBoard(copySourceId, name); setCopySourceId(null) }}
          onClose={() => setCopySourceId(null)}
        />
      )}

      {renamingBoard && (
        <NameModal
          title="Byt namn på board"
          label="Namn"
          defaultValue={renamingBoard.name}
          onSave={name => renameBoard(renamingBoard.id, name)}
          onClose={() => setRenameBoardId(null)}
        />
      )}

      {cardModal?.mode === 'add' && (
        <CardFormModal onSave={data => addCard(cardModal.columnId, data)} onClose={() => setCardModal(null)} />
      )}

      {cardModal?.mode === 'edit' && (
        <CardFormModal
          existing={cardModal.card}
          onSave={data => editCard(cardModal.columnId, cardModal.card.id, data)}
          onClose={() => setCardModal(null)}
        />
      )}

      {cardDetail && (
        <CardDetailModal
          card={cardDetail.card}
          authorName={authorName}
          authorInitials={authorInits}
          onAddComment={text => addComment(cardDetail.columnId, cardDetail.card.id, text)}
          onEdit={() => {
            setCardModal({ mode: 'edit', columnId: cardDetail.columnId, card: cardDetail.card })
            setCardDetail(null)
          }}
          onDelete={() => {
            setDeleteTarget({ type: 'card', columnId: cardDetail.columnId, card: cardDetail.card })
            setCardDetail(null)
          }}
          onClose={() => setCardDetail(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          message={
            deleteTarget.type === 'card'
              ? `Kortet "${deleteTarget.card.title}" tas bort permanent.`
              : deleteTarget.type === 'column'
              ? `Kolumnen "${deleteTarget.column.title}" och alla dess kort tas bort permanent.`
              : `Boardet "${boards.find(b => b.id === deleteTarget.boardId)?.name}" och allt innehåll tas bort permanent.`
          }
          onConfirm={() => {
            if (deleteTarget.type === 'card')   deleteCard(deleteTarget.columnId, deleteTarget.card.id)
            if (deleteTarget.type === 'column') deleteColumnAction(deleteTarget.column.id)
            if (deleteTarget.type === 'board')  deleteBoard(deleteTarget.boardId)
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </>
  )
}
