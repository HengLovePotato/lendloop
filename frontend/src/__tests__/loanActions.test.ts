import { describe, expect, it } from 'vitest'
import type { Loan, LoanStatus } from '../api/types'
import { availableActions } from '../components/LoanCard'

const OWNER = 1
const BORROWER = 2

function loan(status: LoanStatus): Loan {
  const user = (id: number) => ({
    id,
    full_name: `U${id}`,
    neighbourhood: '',
    bio: '',
    created_at: '',
  })
  return {
    id: 1,
    status,
    start_date: '2026-01-01',
    end_date: '2026-01-02',
    message: '',
    is_overdue: false,
    created_at: '',
    decided_at: null,
    picked_up_at: null,
    returned_at: null,
    item: {
      id: 1,
      title: 'Drill',
      owner: user(OWNER),
      category: { id: 1, name: 'Tools', slug: 'tools', icon: '🔧', item_count: 1 },
    },
    borrower: user(BORROWER),
    reviewed_by_me: false,
  }
}

const actions = (status: LoanStatus, me: number) =>
  availableActions(loan(status), me).map((a) => a.action)

describe('availableActions', () => {
  it('lets the owner approve or decline a request; borrower can cancel it', () => {
    expect(actions('requested', OWNER)).toEqual(['approve', 'decline'])
    expect(actions('requested', BORROWER)).toEqual(['cancel'])
  })

  it('walks the owner through pickup and return', () => {
    expect(actions('approved', OWNER)).toEqual(['pickup', 'cancel'])
    expect(actions('active', OWNER)).toEqual(['return'])
    expect(actions('active', BORROWER)).toEqual([])
  })

  it('offers nothing on finished loans', () => {
    for (const s of ['returned', 'declined', 'cancelled'] as const) {
      expect(actions(s, OWNER)).toEqual([])
      expect(actions(s, BORROWER)).toEqual([])
    }
  })
})
