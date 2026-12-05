import { useSearchParams } from 'react-router-dom'
import { useLoans } from '../api/hooks'
import type { LoanStatus } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { EmptyState } from '../components/EmptyState'
import { ErrorMessage } from '../components/ErrorMessage'
import { LoanCard } from '../components/LoanCard'
import { Spinner } from '../components/Spinner'
import { statusLabel } from '../lib/format'

const TABS = [
  { id: 'borrower', label: "I'm borrowing" },
  { id: 'lender', label: "I'm lending" },
] as const

export function LoansPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const role = (params.get('role') as 'borrower' | 'lender') ?? 'borrower'
  const status = (params.get('status') as LoanStatus | null) ?? undefined
  const loans = useLoans(role, status)

  const set = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Loans</h1>
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="tablist"
          aria-label="Loan role"
          className="inline-flex rounded-xl bg-stone-200/60 p-1"
        >
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={role === t.id}
              onClick={() => set({ role: t.id })}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                role === t.id ? 'bg-white shadow-sm' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label htmlFor="status" className="sr-only">
          Filter by status
        </label>
        <select
          id="status"
          className="input w-auto"
          value={status ?? ''}
          onChange={(e) => set({ status: e.target.value || undefined })}
        >
          <option value="">All statuses</option>
          {(Object.keys(statusLabel) as LoanStatus[]).map((s) => (
            <option key={s} value={s}>
              {statusLabel[s]}
            </option>
          ))}
        </select>
      </div>

      <ErrorMessage error={loans.error} />
      {loans.isLoading ? (
        <Spinner />
      ) : loans.data?.length ? (
        <div className="space-y-3">
          {loans.data.map((loan) => (
            <LoanCard key={loan.id} loan={loan} meId={user!.id} />
          ))}
        </div>
      ) : (
        <EmptyState icon="🤝" title="No loans here yet">
          {role === 'borrower'
            ? 'Find something useful on the Browse page and send a request.'
            : 'Requests for your items will show up here.'}
        </EmptyState>
      )}
    </div>
  )
}
