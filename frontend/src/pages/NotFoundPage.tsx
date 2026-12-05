import { Link } from 'react-router-dom'
import { EmptyState } from '../components/EmptyState'

export function NotFoundPage() {
  return (
    <EmptyState icon="🧭" title="Page not found">
      <Link to="/" className="font-semibold text-brand-700">
        Go back to browsing
      </Link>
    </EmptyState>
  )
}
