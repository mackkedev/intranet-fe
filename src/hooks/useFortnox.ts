import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { FortnoxConnectionDto } from '@/types'

export function useFortnoxStatus(options?: { refetchInterval?: number | false }) {
  return useQuery<FortnoxConnectionDto>({
    queryKey: ['fortnox-status'],
    queryFn:  () =>
      api.get<{ data: FortnoxConnectionDto }>('/api/fortnox/status')
         .then(r => r.data.data),
    refetchInterval: options?.refetchInterval,
  })
}

export function useFortnoxAuthUrl() {
  return useQuery<string>({
    queryKey: ['fortnox-auth-url'],
    queryFn:  () =>
      api.get<{ data: string }>('/api/fortnox/auth-url')
         .then(r => r.data.data),
    enabled: false,
  })
}
