import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ErrorMessage } from '../components/ErrorMessage'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', neighbourhood: '' })
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (form.password.length < 8) {
      setError(new Error('Password must be at least 8 characters'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      await register(form)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-bold">Join your neighbourhood</h1>
      <p className="mt-1 text-sm text-stone-600">
        It's free. Share what you own, borrow what you need.
      </p>
      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-6" noValidate>
        <ErrorMessage error={error} />
        <div>
          <label htmlFor="full_name" className="label">
            Full name
          </label>
          <input
            id="full_name"
            required
            className="input"
            value={form.full_name}
            onChange={set('full_name')}
          />
        </div>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            value={form.email}
            onChange={set('email')}
          />
        </div>
        <div>
          <label htmlFor="neighbourhood" className="label">
            Neighbourhood <span className="font-normal text-stone-400">(optional)</span>
          </label>
          <input
            id="neighbourhood"
            className="input"
            placeholder="e.g. Bangsar"
            value={form.neighbourhood}
            onChange={set('neighbourhood')}
          />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="input"
            value={form.password}
            onChange={set('password')}
          />
          <p className="mt-1 text-xs text-stone-500">At least 8 characters.</p>
        </div>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-600">
        Already a member?{' '}
        <Link to="/login" className="font-semibold text-brand-700">
          Log in
        </Link>
      </p>
    </div>
  )
}
