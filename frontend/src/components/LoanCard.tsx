import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLoanAction, useReviewLoan } from '../api/hooks'
import type { Loan, LoanAction } from '../api/types'
import { daysBetweenInclusive, formatRange } from '../lib/format'
import { Avatar } from './Avatar'
import { ErrorMessage } from './ErrorMessage'
import { StarRating } from './StarRating'
import { StatusBadge } from './StatusBadge'

interface ActionDef {
  action: LoanAction
  label: string
  style: string
}

/** Which buttons a user sees depends on their role and the loan's status. */
export function availableActions(loan: Loan, meId: number): ActionDef[] {
  const isOwner = loan.item.owner.id === meId
  const isBorrower = loan.borrower.id === meId
  const out: ActionDef[] = []
  if (isOwner && loan.status === 'requested') {
    out.push({ action: 'approve', label: 'Approve', style: 'btn-primary' })
    out.push({ action: 'decline', label: 'Decline', style: 'btn-danger' })
  }
  if (isOwner && loan.status === 'approved') {
    out.push({ action: 'pickup', label: 'Mark as picked up', style: 'btn-primary' })
  }
  if (isOwner && loan.status === 'active') {
    out.push({ action: 'return', label: 'Confirm return', style: 'btn-primary' })
  }
  if ((isBorrower && loan.status === 'requested') || loan.status === 'approved') {
    out.push({ action: 'cancel', label: 'Cancel', style: 'btn-secondary' })
  }
  return out
}

export function LoanCard({ loan, meId }: { loan: Loan; meId: number }) {
  const act = useLoanAction()
  const review = useReviewLoan()
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const isOwner = loan.item.owner.id === meId
  const other = isOwner ? loan.borrower : loan.item.owner
  const actions = availableActions(loan, meId)
  const days = daysBetweenInclusive(loan.start_date, loan.end_date)

  return (
    <article className="card p-5" aria-label={`Loan of ${loan.item.title}`}>
      <div className="flex flex-wrap items-start gap-4">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-2xl"
          aria-hidden
        >
          {loan.item.category.icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/items/${loan.item.id}`} className="font-semibold hover:text-brand-700">
              {loan.item.title}
            </Link>
            <StatusBadge status={loan.status} overdue={loan.is_overdue} />
          </div>
          <p className="mt-1 text-sm text-stone-600">
            {formatRange(loan.start_date, loan.end_date)} · {days} day{days > 1 ? 's' : ''}
          </p>
          <div className="mt-2 flex items-center gap-2 text-sm text-stone-600">
            <Avatar name={other.full_name} id={other.id} size="sm" />
            <span>
              {isOwner ? 'Borrower' : 'Owner'}:{' '}
              <Link
                to={`/users/${other.id}`}
                className="font-medium text-stone-800 hover:underline"
              >
                {other.full_name}
              </Link>
            </span>
          </div>
          {loan.message && (
            <blockquote className="mt-3 rounded-lg bg-stone-50 px-3 py-2 text-sm text-stone-700">
              “{loan.message}”
            </blockquote>
          )}
        </div>
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => (
              <button
                key={a.action}
                type="button"
                className={a.style}
                disabled={act.isPending}
                onClick={() => act.mutate({ id: loan.id, action: a.action })}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-3">
        <ErrorMessage error={act.error} />
      </div>

      {loan.status === 'returned' && !loan.reviewed_by_me && (
        <form
          className="mt-4 space-y-3 border-t border-stone-100 pt-4"
          onSubmit={(e) => {
            e.preventDefault()
            review.mutate({ id: loan.id, rating, comment })
          }}
        >
          <p className="text-sm font-medium">How did it go with {other.full_name.split(' ')[0]}?</p>
          <StarRating value={rating} onChange={setRating} size="lg" />
          <label htmlFor={`comment-${loan.id}`} className="sr-only">
            Comment
          </label>
          <textarea
            id={`comment-${loan.id}`}
            className="input"
            rows={2}
            placeholder="Optional: say thanks or leave a note for the community"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <ErrorMessage error={review.error} />
          <button type="submit" className="btn-primary" disabled={review.isPending}>
            Leave review
          </button>
        </form>
      )}
      {loan.status === 'returned' && loan.reviewed_by_me && (
        <p className="mt-3 text-xs text-stone-500">✓ You reviewed this loan</p>
      )}
    </article>
  )
}
