import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useItems, useProfile, useReviews, useUpdateMe } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from '../components/Avatar'
import { EmptyState } from '../components/EmptyState'
import { ErrorMessage } from '../components/ErrorMessage'
import { ItemCard } from '../components/ItemCard'
import { Spinner } from '../components/Spinner'
import { StarRating } from '../components/StarRating'
import { formatDate } from '../lib/format'

export function ProfilePage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const profile = useProfile(id)
  const reviews = useReviews(id)
  const items = useItems({ owner_id: id, size: 12 })
  const updateMe = useUpdateMe()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ full_name: '', neighbourhood: '', bio: '' })

  if (profile.isLoading) return <Spinner />
  if (!profile.data) return <ErrorMessage error={profile.error ?? new Error('User not found')} />
  const p = profile.data
  const isMe = user?.id === p.id

  async function onSave(e: FormEvent) {
    e.preventDefault()
    await updateMe.mutateAsync(form)
    setEditing(false)
  }

  return (
    <div className="space-y-8">
      <section className="card flex flex-wrap items-start gap-5 p-6">
        <Avatar name={p.full_name} id={p.id} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{p.full_name}</h1>
          <p className="text-sm text-stone-600">
            {p.neighbourhood || 'Nearby'} · Member since {formatDate(p.created_at)}
          </p>
          <div className="mt-2 flex items-center gap-2 text-sm">
            {p.average_rating !== null ? (
              <>
                <StarRating value={p.average_rating} />
                <span className="text-stone-600">
                  {p.average_rating.toFixed(1)} from {p.review_count} review
                  {p.review_count === 1 ? '' : 's'}
                </span>
              </>
            ) : (
              <span className="text-stone-500">No reviews yet</span>
            )}
          </div>
          {p.bio && !editing && <p className="mt-3 max-w-prose text-stone-700">{p.bio}</p>}
        </div>
        {isMe && !editing && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setForm({ full_name: p.full_name, neighbourhood: p.neighbourhood, bio: p.bio })
              setEditing(true)
            }}
          >
            Edit profile
          </button>
        )}
      </section>

      {editing && (
        <form onSubmit={onSave} className="card space-y-4 p-6" aria-label="Edit profile">
          <ErrorMessage error={updateMe.error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="full_name" className="label">
                Name
              </label>
              <input
                id="full_name"
                className="input"
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="neighbourhood" className="label">
                Neighbourhood
              </label>
              <input
                id="neighbourhood"
                className="input"
                value={form.neighbourhood}
                onChange={(e) => setForm({ ...form, neighbourhood: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label htmlFor="bio" className="label">
              About you
            </label>
            <textarea
              id="bio"
              rows={3}
              className="input"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={updateMe.isPending}>
              Save
            </button>
          </div>
        </form>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          {isMe ? 'Your items' : `${p.full_name.split(' ')[0]}'s items`} ({p.item_count})
        </h2>
        {items.data?.items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.data.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState icon="🧺" title="No items listed yet" />
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Reviews</h2>
        {reviews.data?.length ? (
          <ul className="space-y-3">
            {reviews.data.map((r) => (
              <li key={r.id} className="card flex gap-3 p-4">
                <Avatar name={r.reviewer.full_name} id={r.reviewer.id} size="sm" />
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{r.reviewer.full_name}</span>
                    <StarRating value={r.rating} />
                    <span className="text-xs text-stone-500">{formatDate(r.created_at)}</span>
                  </div>
                  {r.comment && <p className="mt-1 text-sm text-stone-700">{r.comment}</p>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon="⭐" title="No reviews yet" />
        )}
      </section>
    </div>
  )
}
