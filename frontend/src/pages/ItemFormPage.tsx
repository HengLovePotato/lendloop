import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCategories, useItem, useSaveItem } from '../api/hooks'
import type { Item, ItemCondition, ItemInput } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ErrorMessage } from '../components/ErrorMessage'
import { Spinner } from '../components/Spinner'
import { conditionLabel } from '../lib/format'

const EMPTY: ItemInput = {
  title: '',
  description: '',
  category_id: 0,
  condition: 'good',
  max_loan_days: 7,
  is_available: true,
}

function toInput(it: Item): ItemInput {
  return {
    title: it.title,
    description: it.description,
    category_id: it.category.id,
    condition: it.condition,
    max_loan_days: it.max_loan_days,
    is_available: it.is_available,
  }
}

/** Loads the item (when editing), then renders the form with its initial values. */
export function ItemFormPage() {
  const params = useParams()
  const id = params.id ? Number(params.id) : undefined
  const { user } = useAuth()
  const existing = useItem(id ?? 0, Boolean(id))

  if (!id) return <ItemForm initial={EMPTY} />
  if (existing.isLoading) return <Spinner />
  if (!existing.data) return <ErrorMessage error={existing.error ?? new Error('Item not found')} />
  if (existing.data.owner.id !== user?.id) {
    return <ErrorMessage error={new Error('You can only edit your own items.')} />
  }
  return <ItemForm key={id} id={id} initial={toInput(existing.data)} />
}

function ItemForm({ id, initial }: { id?: number; initial: ItemInput }) {
  const navigate = useNavigate()
  const categories = useCategories()
  const save = useSaveItem(id)
  const [form, setForm] = useState<ItemInput>(initial)
  const [localError, setLocalError] = useState<Error | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (form.title.trim().length < 3)
      return setLocalError(new Error('Title needs at least 3 characters'))
    if (!form.category_id) return setLocalError(new Error('Please choose a category'))
    setLocalError(null)
    const item = await save.mutateAsync({ ...form, title: form.title.trim() })
    navigate(`/items/${item.id}`)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{id ? 'Edit item' : 'Lend an item'}</h1>
      <p className="mt-1 text-sm text-stone-600">
        {id
          ? 'Update the details neighbours see.'
          : 'List something you own so neighbours can borrow it.'}
      </p>
      <form onSubmit={onSubmit} className="card mt-6 space-y-5 p-6" noValidate>
        <ErrorMessage error={localError ?? save.error} />
        <div>
          <label htmlFor="title" className="label">
            Title
          </label>
          <input
            id="title"
            className="input"
            placeholder="e.g. Cordless drill with bit set"
            maxLength={120}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </div>
        <div>
          <label htmlFor="description" className="label">
            Description
          </label>
          <textarea
            id="description"
            className="input"
            rows={4}
            placeholder="What's included? Anything borrowers should know?"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className="label">
              Category
            </label>
            <select
              id="category"
              className="input"
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: Number(e.target.value) })}
              required
            >
              <option value={0} disabled>
                Choose…
              </option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="condition" className="label">
              Condition
            </label>
            <select
              id="condition"
              className="input"
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value as ItemCondition })}
            >
              {(Object.keys(conditionLabel) as ItemCondition[]).map((c) => (
                <option key={c} value={c}>
                  {conditionLabel[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="max_loan_days" className="label">
              Longest loan (days)
            </label>
            <input
              id="max_loan_days"
              type="number"
              min={1}
              max={60}
              className="input"
              value={form.max_loan_days}
              onChange={(e) => setForm({ ...form, max_loan_days: Number(e.target.value) })}
            />
          </div>
          <label className="mt-6 flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-brand-700"
              checked={form.is_available}
              onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
            />
            Available to borrow
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : id ? 'Save changes' : 'List item'}
          </button>
        </div>
      </form>
    </div>
  )
}
