// TanStack Query hooks: one place for cache keys and invalidation rules.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'
import type {
  BookedRange,
  Category,
  Dashboard,
  Item,
  ItemInput,
  ItemPage,
  Loan,
  LoanAction,
  LoanStatus,
  Review,
  UserMe,
  UserProfile,
} from './types'

export interface ItemFilters {
  q?: string
  category?: string
  owner_id?: number
  available?: boolean
  page?: number
  size?: number
}

export const keys = {
  me: ['me'] as const,
  categories: ['categories'] as const,
  items: (f: ItemFilters) => ['items', f] as const,
  item: (id: number) => ['item', id] as const,
  availability: (id: number) => ['item', id, 'availability'] as const,
  loans: (role: string, status?: string) => ['loans', role, status ?? 'all'] as const,
  dashboard: ['dashboard'] as const,
  profile: (id: number) => ['profile', id] as const,
  reviews: (id: number) => ['profile', id, 'reviews'] as const,
}

export const useMe = (enabled: boolean) =>
  useQuery({ queryKey: keys.me, queryFn: () => api<UserMe>('/auth/me'), enabled, retry: false })

export const useCategories = () =>
  useQuery({
    queryKey: keys.categories,
    queryFn: () => api<Category[]>('/categories'),
    staleTime: 60_000,
  })

export const useItems = (filters: ItemFilters) =>
  useQuery({
    queryKey: keys.items(filters),
    queryFn: () => api<ItemPage>('/items', { params: { ...filters } }),
    placeholderData: (prev) => prev,
  })

export const useItem = (id: number, enabled = true) =>
  useQuery({ queryKey: keys.item(id), queryFn: () => api<Item>(`/items/${id}`), enabled })

export const useAvailability = (id: number) =>
  useQuery({
    queryKey: keys.availability(id),
    queryFn: () => api<BookedRange[]>(`/items/${id}/availability`),
  })

export const useLoans = (role: 'borrower' | 'lender' | 'all', status?: LoanStatus) =>
  useQuery({
    queryKey: keys.loans(role, status),
    queryFn: () => api<Loan[]>('/loans', { params: { role, status } }),
  })

export const useDashboard = () =>
  useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard') })

export const useProfile = (id: number) =>
  useQuery({ queryKey: keys.profile(id), queryFn: () => api<UserProfile>(`/users/${id}`) })

export const useReviews = (id: number) =>
  useQuery({ queryKey: keys.reviews(id), queryFn: () => api<Review[]>(`/users/${id}/reviews`) })

export function useSaveItem(id?: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ItemInput) =>
      id
        ? api<Item>(`/items/${id}`, { method: 'PATCH', body: input })
        : api<Item>('/items', { method: 'POST', body: input }),
    onSuccess: (item) => {
      qc.setQueryData(keys.item(item.id), item)
      qc.invalidateQueries({ queryKey: ['items'] })
      qc.invalidateQueries({ queryKey: keys.categories })
      qc.invalidateQueries({ queryKey: keys.dashboard })
    },
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/items/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items'] })
      qc.invalidateQueries({ queryKey: keys.categories })
      qc.invalidateQueries({ queryKey: keys.dashboard })
    },
  })
}

function invalidateLoanData(qc: ReturnType<typeof useQueryClient>, itemId?: number) {
  qc.invalidateQueries({ queryKey: ['loans'] })
  qc.invalidateQueries({ queryKey: keys.dashboard })
  if (itemId) qc.invalidateQueries({ queryKey: keys.availability(itemId) })
}

export function useRequestLoan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      item_id: number
      start_date: string
      end_date: string
      message: string
    }) => api<Loan>('/loans', { method: 'POST', body }),
    onSuccess: (loan) => invalidateLoanData(qc, loan.item.id),
  })
}

export function useLoanAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: LoanAction }) =>
      api<Loan>(`/loans/${id}/${action}`, { method: 'POST' }),
    onSuccess: (loan) => invalidateLoanData(qc, loan.item.id),
  })
}

export function useReviewLoan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, rating, comment }: { id: number; rating: number; comment: string }) =>
      api<Review>(`/loans/${id}/reviews`, { method: 'POST', body: { rating, comment } }),
    onSuccess: (review) => {
      qc.invalidateQueries({ queryKey: ['loans'] })
      qc.invalidateQueries({ queryKey: keys.profile(review.reviewee.id) })
    },
  })
}

export function useUpdateMe() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Partial<Pick<UserMe, 'full_name' | 'neighbourhood' | 'bio'>>) =>
      api<UserMe>('/users/me', { method: 'PATCH', body }),
    onSuccess: (me) => {
      qc.setQueryData(keys.me, me)
      qc.invalidateQueries({ queryKey: keys.profile(me.id) })
    },
  })
}
