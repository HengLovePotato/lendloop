import { Link } from 'react-router-dom'
import type { Item } from '../api/types'
import { conditionLabel } from '../lib/format'

export function ItemCard({ item }: { item: Item }) {
  return (
    <Link
      to={`/items/${item.id}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex h-32 items-center justify-center bg-gradient-to-br from-brand-50 to-stone-100 text-5xl">
        <span aria-hidden className="transition group-hover:scale-110">
          {item.category.icon}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug text-stone-900">{item.title}</h3>
          {!item.is_available && (
            <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
              Paused
            </span>
          )}
        </div>
        <p className="line-clamp-2 text-sm text-stone-600">
          {item.description || 'No description'}
        </p>
        <div className="mt-auto flex items-center justify-between pt-2 text-xs text-stone-500">
          <span>
            {item.owner.full_name} · {item.owner.neighbourhood || 'Nearby'}
          </span>
          <span>
            {conditionLabel[item.condition]} · ≤{item.max_loan_days}d
          </span>
        </div>
      </div>
    </Link>
  )
}
