import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse, OnboardingInfo } from '@/types'

export function useOnboardingInfo() {
  return useQuery({
    queryKey: ['onboarding-info'],
    queryFn:  () =>
      api.get<ApiResponse<OnboardingInfo | null>>('/api/employees/me/onboarding-info')
         .then(r => r.data.data),
  })
}

export function useSubmitOnboardingInfo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: OnboardingInfo) =>
      api.put<ApiResponse<OnboardingInfo>>('/api/employees/me/onboarding-info', data)
         .then(r => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['onboarding-info'] })
    },
  })
}
