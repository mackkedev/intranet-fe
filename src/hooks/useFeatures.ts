import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { ApiResponse, EmployeeFeatures } from '@/types'

export interface EmployeeFeaturesDto extends EmployeeFeatures {
  employeeId: string
}

export function useAllEmployeeFeatures() {
  return useQuery({
    queryKey: ['features'],
    queryFn:  () =>
      api.get<ApiResponse<EmployeeFeaturesDto[]>>('/api/features')
         .then(r => r.data.data),
  })
}

export function useUpdateEmployeeFeatures(employeeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<EmployeeFeatures>) =>
      api.put<ApiResponse<void>>(`/api/features/${employeeId}`, patch).then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['features'] }),
  })
}
