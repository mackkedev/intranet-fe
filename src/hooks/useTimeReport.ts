import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { TimeReportDto, UpdateEntriesRequest } from '@/types'

export function useTimeReport(year: number, month: number) {
  return useQuery<TimeReportDto>({
    queryKey: ['time-report', 'me', year, month],
    queryFn:  () =>
      api.get<{ data: TimeReportDto }>(`/api/time-reports/me/${year}/${month}`)
         .then(r => r.data.data),
  })
}

export function useUpdateEntries(reportId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateEntriesRequest) =>
      api.put(`/api/time-reports/me/${reportId}/entries`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['time-report', 'me'] }),
  })
}

export function useLockReport(reportId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post(`/api/time-reports/me/${reportId}/lock`),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['time-report', 'me'] }),
  })
}
