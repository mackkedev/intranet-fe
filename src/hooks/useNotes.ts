import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { NoteDto, CreateNoteRequest, ApiResponse } from '@/types'

export function useNotes(entityType: 'CLIENT' | 'EMPLOYEE', entityId: string) {
  return useQuery({
    queryKey: ['notes', entityType, entityId],
    queryFn:  () =>
      api.get<ApiResponse<NoteDto[]>>(
        `/api/notes?entityType=${entityType}&entityId=${entityId}`
      ).then(r => r.data.data),
    enabled: !!entityId,
  })
}

export function useCreateNote(entityType: 'CLIENT' | 'EMPLOYEE', entityId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateNoteRequest) =>
      api.post<ApiResponse<NoteDto>>('/api/notes', data).then(r => r.data.data),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['notes', entityType, entityId] }),
  })
}
