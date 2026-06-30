import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  ApiResponse,
  YearPlanActivityDto,
  CreateYearPlanActivityRequest,
  UpdateYearPlanActivityRequest,
} from '@/types'

export function useYearPlan(year: number) {
  return useQuery({
    queryKey: ['year-plan', year],
    queryFn: () =>
      api
        .get<ApiResponse<YearPlanActivityDto[]>>(`/api/year-plan?year=${year}`)
        .then(r => r.data.data ?? []),
  })
}

export function useCreateYearPlanActivity(year: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateYearPlanActivityRequest) =>
      api
        .post<ApiResponse<YearPlanActivityDto>>('/api/year-plan', data)
        .then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['year-plan', year] }),
  })
}

export function useUpdateYearPlanActivity(year: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }: UpdateYearPlanActivityRequest & { id: string }) =>
      api
        .patch<ApiResponse<YearPlanActivityDto>>(`/api/year-plan/${id}`, data)
        .then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['year-plan', year] }),
  })
}

export function useDeleteYearPlanActivity(year: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/year-plan/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['year-plan', year] }),
  })
}
