import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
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

export function useFortnoxDisconnect() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete('/api/fortnox/disconnect'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['fortnox-status'] })
    },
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
