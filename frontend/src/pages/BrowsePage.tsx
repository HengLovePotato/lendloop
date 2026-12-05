import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCategories, useItems } from '../api/hooks'
import { useAuth } from '../auth/AuthContext'
import { EmptyState } from '../components/EmptyState'
import { ErrorMessage } from '../components/ErrorMessage'
import { ItemCard } from '../components/ItemCard'
import { Spinner } from '../components/Spinner'

const PAGE_SIZE = 12

/** Keyed by the URL query so it resets when the URL changes (no effect needed). */
function SearchForm({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [search, setSearch] = useState(initial)
  return (
    <form
      aria-label="Search items"
      className="mt-6 flex max-w-xl gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(search.trim())
      }}
    >
      <label htmlFor="search" className="sr-only">
        Search items
      </label>
      <input
        id="search"
        type="search"
        className="input flex-1 text-stone-900"
        placeholder="What do you need? e.g. ladder, tent, mixer"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <button type="submit" className="btn bg-white text-brand-800 hover:bg-brand-50">
        Search
      </button>
    </form>
  )
}

export function BrowsePage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const page = Number(params.get('page') ?? '1')

  const categories = useCategories()
  const items = useItems({ q, category, page, size: PAGE_SIZE, available: true })

  const update = (next: Record<string, string>) => {
    const merged = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) merged.set(k, v)
      else merged.delete(k)
    }
    if (!('page' in next)) merged.delete('page')
    setParams(merged)
  }

  const totalPages = items.data ? Math.max(1, Math.ceil(items.data.total / PAGE_SIZE)) : 1

  return (
    <div className="space-y-8">
      <section className="card overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900 p-8 text-white sm:p-10">
        <h1 className="max-w-xl text-3xl font-bold tracking-tight sm:text-4xl">
          Borrow it from a neighbour.
        </h1>
        <p className="mt-3 max-w-xl text-brand-100">
          Drills, tents, projectors, party tables… Most things get used a handful of times a year.
          LendLoop lets your street share them.
        </p>
        <SearchForm key={q} initial={q} onSearch={(value) => update({ q: value })} />
        {!user && (
          <p className="mt-4 text-sm text-brand-100">
            <Link to="/register" className="font-semibold text-white underline">
              Join free
            </Link>{' '}
            to request items or list your own.
          </p>
        )}
      </section>

      <section aria-label="Categories" className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => update({ category: '' })}
          className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ring-inset transition ${
            !category
              ? 'bg-stone-900 text-white ring-stone-900'
              : 'bg-white ring-stone-200 hover:bg-stone-100'
          }`}
        >
          All
        </button>
        {categories.data?.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={category === c.slug}
            onClick={() => update({ category: c.slug })}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 ring-inset transition ${
              category === c.slug
                ? 'bg-stone-900 text-white ring-stone-900'
                : 'bg-white ring-stone-200 hover:bg-stone-100'
            }`}
          >
            <span aria-hidden>{c.icon}</span> {c.name}
            <span className="ml-1 text-xs opacity-60">{c.item_count}</span>
          </button>
        ))}
      </section>

      <section aria-label="Items" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">
            {q ? `Results for “${q}”` : 'Available near you'}
          </h2>
          {items.data && <span className="text-sm text-stone-500">{items.data.total} items</span>}
        </div>
        <ErrorMessage error={items.error} />
        {items.isLoading ? (
          <Spinner label="Finding items" />
        ) : items.data && items.data.items.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.data.items.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <EmptyState icon="🔍" title="Nothing matches yet">
            Try another search, or be the first to lend one.
          </EmptyState>
        )}
        {totalPages > 1 && (
          <nav aria-label="Pagination" className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              className="btn-secondary"
              disabled={page <= 1}
              onClick={() => update({ page: String(page - 1) })}
            >
              ← Previous
            </button>
            <span className="text-sm text-stone-600">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="btn-secondary"
              disabled={page >= totalPages}
              onClick={() => update({ page: String(page + 1) })}
            >
              Next →
            </button>
          </nav>
        )}
      </section>
    </div>
  )
}
