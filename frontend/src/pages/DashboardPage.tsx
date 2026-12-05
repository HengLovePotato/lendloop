import { Link } from 'react-router-dom'
import { useDashboard, useItems, useLoans } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import { EmptyState } from '../components/EmptyState'
import { ErrorMessage } from '../components/ErrorMessage'
import { ItemCard } from '../components/ItemCard'
import { LoanCard } from '../components/LoanCard'
import { Spinner } from '../components/Spinner'

function Stat({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: number
  tone?: 'default' | 'warn'
}) {
  return (
    <div className={`card p-4 ${tone === 'warn' && value > 0 ? 'border-red-200 bg-red-50' : ''}`}>
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p
        className={`mt-1 text-3xl font-bold ${tone === 'warn' && value > 0 ? 'text-red-700' : ''}`}
      >
        {value}
      </p>
    </div>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const stats = useDashboard()
  const incoming = useLoans('lender', 'requested')
  const borrowing = useLoans('borrower', 'active')
  const myItems = useItems({ owner_id: user!.id, size: 6 })

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Hi, {user!.full_name.split(' ')[0]} 👋</h1>
        <p className="text-sm text-stone-600">Here's what's happening with your things.</p>
      </div>

      <ErrorMessage error={stats.error} />
      {stats.data ? (
        <section aria-label="Statistics" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Items listed" value={stats.data.items_listed} />
          <Stat label="Lent out now" value={stats.data.items_lent_now} />
          <Stat label="Borrowing now" value={stats.data.items_borrowed_now} />
          <Stat label="Completed loans" value={stats.data.completed_loans} />
          <Stat label="Requests to review" value={stats.data.pending_requests_to_me} />
          <Stat label="Awaiting replies" value={stats.data.my_pending_requests} />
          <Stat label="You need to return" value={stats.data.overdue_to_return} tone="warn" />
          <Stat label="Overdue to you" value={stats.data.overdue_from_others} tone="warn" />
        </section>
      ) : (
        <Spinner />
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Requests waiting for you</h2>
        {incoming.data?.length ? (
          incoming.data.map((loan) => <LoanCard key={loan.id} loan={loan} meId={user!.id} />)
        ) : (
          <EmptyState icon="📭" title="No pending requests">
            When a neighbour asks to borrow something, it'll show up here.
          </EmptyState>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Things you're borrowing</h2>
        {borrowing.data?.length ? (
          borrowing.data.map((loan) => <LoanCard key={loan.id} loan={loan} meId={user!.id} />)
        ) : (
          <EmptyState icon="🎒" title="Nothing borrowed right now">
            <Link to="/" className="font-semibold text-brand-700">
              Browse items
            </Link>{' '}
            your neighbours are sharing.
          </EmptyState>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Your items</h2>
          <Link to="/items/new" className="text-sm font-semibold text-brand-700">
            + Add item
          </Link>
        </div>
        {myItems.data?.items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myItems.data.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState icon="🧰" title="You haven't listed anything yet">
            That drill in your cupboard could save a neighbour a trip to the shop.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
