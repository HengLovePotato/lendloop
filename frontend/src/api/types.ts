// Mirrors the backend Pydantic schemas (see docs/openapi.yaml).

export type ItemCondition = 'new' | 'good' | 'fair' | 'worn'
export type LoanStatus = 'requested' | 'approved' | 'declined' | 'cancelled' | 'active' | 'returned'
export type LoanAction = 'approve' | 'decline' | 'pickup' | 'return' | 'cancel'

export interface UserPublic {
  id: number
  full_name: string
  neighbourhood: string
  bio: string
  created_at: string
}

export interface UserMe extends UserPublic {
  email: string
}

export interface UserProfile extends UserPublic {
  average_rating: number | null
  review_count: number
  item_count: number
}

export interface Category {
  id: number
  name: string
  slug: string
  icon: string
  item_count: number
}

export interface Item {
  id: number
  title: string
  description: string
  condition: ItemCondition
  max_loan_days: number
  is_available: boolean
  created_at: string
  updated_at: string
  owner: UserPublic
  category: Category
}

export interface ItemInput {
  title: string
  description: string
  category_id: number
  condition: ItemCondition
  max_loan_days: number
  is_available: boolean
}

export interface ItemPage {
  items: Item[]
  total: number
  page: number
  size: number
}

export interface BookedRange {
  start_date: string
  end_date: string
  status: LoanStatus
}

export interface Loan {
  id: number
  status: LoanStatus
  start_date: string
  end_date: string
  message: string
  is_overdue: boolean
  created_at: string
  decided_at: string | null
  picked_up_at: string | null
  returned_at: string | null
  item: { id: number; title: string; owner: UserPublic; category: Category }
  borrower: UserPublic
  reviewed_by_me: boolean
}

export interface Review {
  id: number
  loan_id: number
  rating: number
  comment: string
  created_at: string
  reviewer: UserPublic
  reviewee: UserPublic
}

export interface Dashboard {
  items_listed: number
  items_lent_now: number
  items_borrowed_now: number
  pending_requests_to_me: number
  my_pending_requests: number
  overdue_to_return: number
  overdue_from_others: number
  completed_loans: number
}
