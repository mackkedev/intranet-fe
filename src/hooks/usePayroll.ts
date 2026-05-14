import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { MonthSummaryDto } from '@/types'

export function useMonthSummary(year: number, month: number) {
  return useQuery<MonthSummaryDto>({
    queryKey: ['payroll', year, month],
    queryFn:  () =>
      api.get<{ data: MonthSummaryDto }>(`/api/time-reports/${year}/${month}`)
         .then(r => r.data.data),
  })
}

export function useSubmitToFortnox() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (reportId: string) =>
      api.post(`/api/time-reports/${reportId}/submit-fortnox`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll'] }),
  })
}

export function useSubmitAllToFortnox(year: number, month: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api.post(`/api/time-reports/${year}/${month}/submit-all`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll', year, month] }),
  })
}

export function useRetrySalarySubmission() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (reportId: string) =>
      api.post(`/api/time-reports/${reportId}/retry-salary`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['payroll'] }),
  })
}
