import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'

interface HolidayDto {
  date: string
  name: string
}

export function useHolidays(year: number) {
  return useQuery<HolidayDto[]>({
    queryKey: ['holidays', year],
    queryFn:  () =>
      api.get<{ data: HolidayDto[] }>(`/api/holidays/${year}`)
         .then(r => r.data.data),
    staleTime: Infinity,
  })
}
