import { useQuery, useMutation } from '@tanstack/react-query'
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
  return useMutation({
    mutationFn: (data: OnboardingInfo) =>
      api.put<ApiResponse<OnboardingInfo>>('/api/employees/me/onboarding-info', data)
         .then(r => r.data),
  })
}
