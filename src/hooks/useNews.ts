import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type {
  NewsListDto,
  NewsPostDetailDto,
  NewsPostDto,
  ApiResponse,
} from '@/types'

export function useNewsFeed(page: number = 0, size: number = 10) {
  return useQuery({
    queryKey: ['news', page, size],
    queryFn:  () =>
      api.get<ApiResponse<NewsListDto>>(`/api/news?page=${page}&size=${size}`)
         .then(r => r.data.data),
  })
}

export function useNewsPost(id: string) {
  return useQuery({
    queryKey: ['news', id],
    queryFn:  () =>
      api.get<ApiResponse<NewsPostDetailDto>>(`/api/news/${id}`)
         .then(r => r.data.data),
    enabled: !!id,
  })
}

export interface NewsPayload {
  title:           string
  body:            string
  pinned:          boolean
  published:       boolean
  category?:       string
  coverImageData?: string
  coverImageType?: string
}

export function useCreateNews() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: NewsPayload) =>
      api.post<ApiResponse<NewsPostDetailDto>>('/api/news', payload)
         .then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['news'] })
    },
  })
}

export function useUpdateNews(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: NewsPayload) =>
      api.put<ApiResponse<NewsPostDetailDto>>(`/api/news/${id}`, payload)
         .then(r => r.data.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['news', id] })
      qc.invalidateQueries({ queryKey: ['news'] })
    },
  })
}

export function usePublishNews(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api.put<ApiResponse<NewsPostDetailDto>>(`/api/news/${id}/publish`, { publish: true })
         .then(r => r.data.data),
    onSuccess: (updated) => {
      qc.setQueryData(['news', updated.id], updated)
      qc.invalidateQueries({ queryKey: ['news'] })
    },
  })
}

export function useNewsDrafts() {
  return useQuery({
    queryKey: ['news', 'drafts'],
    queryFn:  () =>
      api.get<ApiResponse<NewsPostDto[]>>('/api/news/drafts')
         .then(r => r.data.data),
  })
}

export function useDeleteNews() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/api/news/${id}`),
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: ['news', id] })
      qc.invalidateQueries({ queryKey: ['news'] })
    },
  })
}
