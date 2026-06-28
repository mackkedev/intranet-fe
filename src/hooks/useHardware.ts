import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { EmployeeHardware, CreateHardwareRequest, ApiResponse } from '@/types'

export function useEmployeeHardware(employeeId: string) {
  return useQuery({
    queryKey: ['hardware', employeeId],
    queryFn:  () =>
      api.get<ApiResponse<EmployeeHardware[]>>(`/api/employees/${employeeId}/hardware`)
         .then(r => r.data.data),
    enabled: !!employeeId,
  })
}

export function useAddHardware(employeeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateHardwareRequest) =>
      api.post<ApiResponse<EmployeeHardware>>(`/api/employees/${employeeId}/hardware`, data)
         .then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hardware', employeeId] }),
  })
}

export function useUpdateHardware(employeeId: string, hardwareId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateHardwareRequest) =>
      api.put<ApiResponse<EmployeeHardware>>(
        `/api/employees/${employeeId}/hardware/${hardwareId}`,
        data,
      ).then(r => r.data.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hardware', employeeId] }),
  })
}

export function useDeleteHardware(employeeId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (hardwareId: string) =>
      api.delete(`/api/employees/${employeeId}/hardware/${hardwareId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hardware', employeeId] }),
  })
}
