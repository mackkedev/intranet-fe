import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ThemePreference } from '@/types'

export function useUpdateTheme() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (theme: ThemePreference) =>
      api.put('/api/employees/me/theme', { theme }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees', 'me'] })
    },
    onError: (err) => {
      console.error('Theme update failed:', err)
    },
  })
}
