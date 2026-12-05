import type { LoanStatus } from '../api/types'
import { statusLabel } from '../lib/format'

const styles: Record<LoanStatus, string> = {
  requested: 'bg-amber-100 text-amber-800 ring-amber-200',
  approved: 'bg-sky-100 text-sky-800 ring-sky-200',
  active: 'bg-brand-100 text-brand-800 ring-brand-200',
  returned: 'bg-stone-100 text-stone-700 ring-stone-200',
  declined: 'bg-red-50 text-red-700 ring-red-200',
  cancelled: 'bg-stone-100 text-stone-500 ring-stone-200',
}

export function StatusBadge({
  status,
  overdue = false,
}: {
  status: LoanStatus
  overdue?: boolean
}) {
  if (overdue) {
    return (
      <span className="inline-flex items-center rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
        Overdue
      </span>
    )
  }
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[status]}`}
    >
      {statusLabel[status]}
    </span>
  )
}
