import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { OnboardingSettings, ApiResponse } from '@/types'

export function useOnboardingSettings() {
  return useQuery({
    queryKey: ['settings-onboarding'],
    queryFn:  () =>
      api.get<ApiResponse<OnboardingSettings>>('/api/settings/onboarding')
         .then(r => r.data.data),
  })
}

export function useUpdateOnboardingSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: OnboardingSettings) =>
      api.put<ApiResponse<OnboardingSettings>>('/api/settings/onboarding', data)
         .then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings-onboarding'] }),
  })
}
