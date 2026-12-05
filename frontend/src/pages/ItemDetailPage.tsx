import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAvailability, useDeleteItem, useItem, useRequestLoan } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/Avatar'
import { ErrorMessage } from '../components/ErrorMessage'
import { Spinner } from '../components/Spinner'
import {
  addDays,
  conditionLabel,
  formatDate,
  formatRange,
  parseISODate,
  toISODate,
} from '../lib/format'

export function ItemDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const item = useItem(id)
  const availability = useAvailability(id)
  const requestLoan = useRequestLoan()
  const deleteItem = useDeleteItem()

  const [today] = useState(() => toISODate(new Date()))
  const [start, setStart] = useState(() => toISODate(addDays(parseISODate(today), 1)))
  const [end, setEnd] = useState(() => toISODate(addDays(parseISODate(today), 2)))
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)

  if (item.isLoading) return <Spinner />
  if (item.error || !item.data)
    return <ErrorMessage error={item.error ?? new Error('Item not found')} />
  const it = item.data
  const isOwner = user?.id === it.owner.id
  const maxEnd = toISODate(addDays(parseISODate(start), it.max_loan_days - 1))

  async function onRequest(e: FormEvent) {
    e.preventDefault()
    await requestLoan.mutateAsync({ item_id: id, start_date: start, end_date: end, message })
    setSent(true)
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <div className="space-y-6">
        <Link to="/" className="text-sm text-stone-500 hover:text-stone-800">
          ← Back to browse
        </Link>
        <div className="card overflow-hidden">
          <div
            className="flex h-56 items-center justify-center bg-gradient-to-br from-brand-50 to-stone-100 text-8xl"
            aria-hidden
          >
            {it.category.icon}
          </div>
          <div className="space-y-4 p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-brand-800">
                {it.category.name}
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700">
                {conditionLabel[it.condition]}
              </span>
              <span className="rounded-full bg-stone-100 px-2.5 py-1 text-stone-700">
                Up to {it.max_loan_days} days
              </span>
              {!it.is_available && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-800">
                  Lending paused
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold">{it.title}</h1>
            <p className="whitespace-pre-line text-stone-700">
              {it.description || 'No description yet.'}
            </p>
            <p className="text-xs text-stone-500">Listed {formatDate(it.created_at)}</p>
          </div>
        </div>

        <section className="card p-6">
          <h2 className="font-semibold">Booked dates</h2>
          {availability.data && availability.data.length > 0 ? (
            <ul className="mt-3 space-y-1 text-sm text-stone-700">
              {availability.data.map((r) => (
                <li key={`${r.start_date}-${r.end_date}`}>
                  {formatRange(r.start_date, r.end_date)}{' '}
                  <span className="text-stone-500">
                    ({r.status === 'active' ? 'on loan' : 'reserved'})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-stone-600">
              No upcoming bookings — it's free to borrow.
            </p>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <Link
          to={`/users/${it.owner.id}`}
          className="card flex items-center gap-3 p-5 hover:shadow-md"
        >
          <Avatar name={it.owner.full_name} id={it.owner.id} size="lg" />
          <div>
            <p className="text-xs uppercase tracking-wide text-stone-500">Lent by</p>
            <p className="font-semibold">{it.owner.full_name}</p>
            <p className="text-sm text-stone-600">{it.owner.neighbourhood || 'Nearby'}</p>
          </div>
        </Link>

        {isOwner ? (
          <div className="card space-y-3 p-5">
            <p className="text-sm text-stone-600">This is your item.</p>
            <div className="flex gap-2">
              <Link to={`/items/${it.id}/edit`} className="btn-secondary flex-1">
                Edit
              </Link>
              <button
                type="button"
                className="btn-danger flex-1"
                disabled={deleteItem.isPending}
                onClick={async () => {
                  if (!window.confirm('Delete this item? This cannot be undone.')) return
                  await deleteItem.mutateAsync(it.id)
                  navigate('/dashboard')
                }}
              >
                Delete
              </button>
            </div>
            <ErrorMessage error={deleteItem.error} />
          </div>
        ) : !user ? (
          <div className="card space-y-3 p-5 text-center">
            <p className="text-sm text-stone-600">
              Log in to ask {it.owner.full_name.split(' ')[0]} to borrow this.
            </p>
            <Link to="/login" state={{ from: `/items/${it.id}` }} className="btn-primary w-full">
              Log in to borrow
            </Link>
          </div>
        ) : sent ? (
          <output className="card block space-y-2 p-5 text-center">
            <p className="text-3xl" aria-hidden>
              📨
            </p>
            <p className="font-semibold">Request sent!</p>
            <p className="text-sm text-stone-600">
              You'll see it under Loans once the owner responds.
            </p>
            <Link to="/loans" className="btn-secondary mt-2 w-full">
              View my loans
            </Link>
          </output>
        ) : (
          <form onSubmit={onRequest} className="card space-y-4 p-5">
            <h2 className="font-semibold">Request to borrow</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="start" className="label">
                  From
                </label>
                <input
                  id="start"
                  type="date"
                  className="input"
                  min={today}
                  value={start}
                  onChange={(e) => {
                    setStart(e.target.value)
                    if (end < e.target.value) setEnd(e.target.value)
                  }}
                  required
                />
              </div>
              <div>
                <label htmlFor="end" className="label">
                  Until
                </label>
                <input
                  id="end"
                  type="date"
                  className="input"
                  min={start}
                  max={maxEnd}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="message" className="label">
                Message to {it.owner.full_name.split(' ')[0]}
              </label>
              <textarea
                id="message"
                className="input"
                rows={3}
                placeholder="What's it for? When can you pick it up?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>
            <ErrorMessage error={requestLoan.error} />
            <button
              type="submit"
              className="btn-primary w-full"
              disabled={requestLoan.isPending || !it.is_available}
            >
              {it.is_available ? 'Send request' : 'Not available right now'}
            </button>
          </form>
        )}
      </aside>
    </div>
  )
}
