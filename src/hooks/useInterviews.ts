import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  ApiResponse,
  InterviewDto,
  CreateInterviewRequest,
  UpdateInterviewRequest,
  CompleteInterviewRequest,
  AddInterviewCommentRequest,
} from '@/types'

export function useClientInterviews(clientId: string) {
  return useQuery({
    queryKey: ['interviews', 'client', clientId],
    queryFn:  () =>
      api.get<ApiResponse<InterviewDto[]>>(`/api/clients/${clientId}/interviews`)
        .then(r => r.data.data),
    enabled: !!clientId,
  })
}

export function useEmployeeInterviews(employeeId: string) {
  return useQuery({
    queryKey: ['interviews', 'employee', employeeId],
    queryFn:  () =>
      api.get<ApiResponse<InterviewDto[]>>(`/api/employees/${employeeId}/interviews`)
        .then(r => r.data.data),
    enabled: !!employeeId,
  })
}

export function useCreateInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: CreateInterviewRequest) =>
      api.post<ApiResponse<InterviewDto>>('/api/interviews', req).then(r => r.data.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', data.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', data.employeeId] })
    },
  })
}

export function useCompleteInterview(interviewId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: CompleteInterviewRequest) =>
      api.post<ApiResponse<InterviewDto>>(`/api/interviews/${interviewId}/complete`, req)
        .then(r => r.data.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', data.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', data.employeeId] })
    },
  })
}

export function useAddInterviewComment(interviewId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: AddInterviewCommentRequest) =>
      api.post<ApiResponse<InterviewDto>>(`/api/interviews/${interviewId}/comments`, req)
        .then(r => r.data.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', data.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', data.employeeId] })
    },
  })
}

export function useUpdateInterview(interviewId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (req: UpdateInterviewRequest) =>
      api.patch<ApiResponse<InterviewDto>>(`/api/interviews/${interviewId}`, req)
        .then(r => r.data.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', data.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', data.employeeId] })
    },
  })
}

export function useUpdateInterviewComment(interviewId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ commentId, content }: { commentId: string; content: string }) =>
      api.patch<ApiResponse<InterviewDto>>(
        `/api/interviews/${interviewId}/comments/${commentId}`,
        { content }
      ).then(r => r.data.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', data.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', data.employeeId] })
    },
  })
}

export function useDeleteInterviewComment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ interviewId, commentId }: {
      interviewId: string; commentId: string; clientId: string; employeeId: string
    }) =>
      api.delete<ApiResponse<InterviewDto>>(`/api/interviews/${interviewId}/comments/${commentId}`)
        .then(r => r.data.data),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', data.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', data.employeeId] })
    },
  })
}

export function useDeleteInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: { id: string; clientId: string; employeeId: string }) =>
      api.delete(`/api/interviews/${id}`),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['interviews', 'client', vars.clientId] })
      qc.invalidateQueries({ queryKey: ['interviews', 'employee', vars.employeeId] })
    },
  })
}
