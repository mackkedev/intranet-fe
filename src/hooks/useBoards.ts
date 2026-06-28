import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse } from '@/types'

// ── Types ──────────────────────────────────────────────────────

export interface BoardComment {
  id:         string
  text:       string
  authorName: string
  createdAt:  string
}

export interface TaskDto {
  id:        string
  title:     string
  completed: boolean
  createdAt: string
  cardId:    string
}

export interface AssigneeDto {
  id:       string
  fullName: string
}

export interface BoardCard {
  id:              string
  title:           string
  text:            string
  category:        string
  url:             string | null
  assignees:       AssigneeDto[]
  tags:            string[]
  position:        number
  createdAt:       string
  comments:        BoardComment[]
  attachmentCount: number
  tasks:           TaskDto[]
}

export interface CardAttachmentDto {
  id:          string
  downloadUrl: string
  contentType: string
  fileName:    string
}

export interface BoardColumn {
  id:         string
  title:      string
  colorIndex: number
  position:   number
  cards:      BoardCard[]
}

export interface BoardDto {
  id:      string
  name:    string
  columns: BoardColumn[]
}

// ── Queries ────────────────────────────────────────────────────

export function useBoards() {
  return useQuery({
    queryKey: ['boards'],
    queryFn:  () =>
      api.get<ApiResponse<BoardDto[]>>('/api/boards').then(r => r.data.data),
  })
}

// ── Board mutations ────────────────────────────────────────────

export function useCreateBoard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (name: string) =>
      api.post<ApiResponse<BoardDto>>('/api/boards', { name }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useUpdateBoard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      api.put<ApiResponse<BoardDto>>(`/api/boards/${id}`, { name }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useDeleteBoard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/boards/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

// ── Column mutations ───────────────────────────────────────────

export function useCreateColumn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ boardId, title, colorIndex, position }: { boardId: string; title: string; colorIndex: number; position: number }) =>
      api.post<ApiResponse<BoardColumn>>(`/api/boards/${boardId}/columns`, { title, colorIndex, position }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useUpdateColumn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ boardId, columnId, title, colorIndex, position }: { boardId: string; columnId: string; title: string; colorIndex: number; position: number }) =>
      api.put<ApiResponse<BoardColumn>>(`/api/boards/${boardId}/columns/${columnId}`, { title, colorIndex, position }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useDeleteColumn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ boardId, columnId }: { boardId: string; columnId: string }) =>
      api.delete(`/api/boards/${boardId}/columns/${columnId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

// ── Card mutations ─────────────────────────────────────────────

export function useCreateCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ columnId, title, text, category, url, assigneeIds, tags, position }: {
      columnId: string; title: string; text: string; category: string; url: string | null
      assigneeIds: string[]; tags: string[]; position: number
    }) =>
      api.post<ApiResponse<BoardCard>>(`/api/columns/${columnId}/cards`, {
        title, text, category, url, assigneeIds, tags, position,
      }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useUpdateCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ columnId, cardId, title, text, category, url, assigneeIds, tags, position, targetColumnId }: {
      columnId: string; cardId: string; title: string; text: string
      category: string; url: string | null; assigneeIds: string[]; tags: string[]
      position: number; targetColumnId?: string
    }) =>
      api.put<ApiResponse<BoardCard>>(`/api/columns/${columnId}/cards/${cardId}`, {
        title, text, category, url, assigneeIds, tags, position,
        columnId: targetColumnId ?? columnId,
      }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useDeleteCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ columnId, cardId }: { columnId: string; cardId: string }) =>
      api.delete(`/api/columns/${columnId}/cards/${cardId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

// ── Attachment hooks ───────────────────────────────────────────

export function useCardAttachments(cardId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['cards', cardId, 'attachments'],
    queryFn:  () =>
      api.get<ApiResponse<CardAttachmentDto[]>>(`/api/cards/${cardId}/attachments`)
         .then(r => r.data.data),
    enabled: enabled && !!cardId,
    retry: false,
  })
}

export function useUploadCardAttachment(cardId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData()
      formData.append('file', file)
      return api.post<ApiResponse<CardAttachmentDto>>(
        `/api/cards/${cardId}/attachments`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      ).then(r => r.data.data)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cards', cardId, 'attachments'] })
      qc.invalidateQueries({ queryKey: ['boards'] })
    },
  })
}

export function useDeleteCardAttachment(cardId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (attachmentId: string) =>
      api.delete(`/api/cards/${cardId}/attachments/${attachmentId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cards', cardId, 'attachments'] })
      qc.invalidateQueries({ queryKey: ['boards'] })
    },
  })
}

// ── Comment mutations ──────────────────────────────────────────

export function useCreateComment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cardId, text }: { cardId: string; text: string }) =>
      api.post<ApiResponse<BoardComment>>(`/api/cards/${cardId}/comments`, { text }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

// ── Task mutations ─────────────────────────────────────────────

export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cardId, title }: { cardId: string; title: string }) =>
      api.post<ApiResponse<TaskDto>>(`/api/cards/${cardId}/tasks`, { title }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useToggleTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cardId, taskId, completed }: { cardId: string; taskId: string; completed: boolean }) =>
      api.patch<ApiResponse<TaskDto>>(`/api/cards/${cardId}/tasks/${taskId}`, { completed }).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}

export function useDeleteTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ cardId, taskId }: { cardId: string; taskId: string }) =>
      api.delete(`/api/cards/${cardId}/tasks/${taskId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['boards'] }),
  })
}
