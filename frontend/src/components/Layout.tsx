import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from './Avatar'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:text-stone-900'
  }`

export function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-bold text-brand-800">
            <img src="/favicon.svg" alt="" className="h-8 w-8" />
            <span className="text-lg tracking-tight">LendLoop</span>
          </Link>
          <nav aria-label="Main" className="ml-4 hidden gap-1 sm:flex">
            <NavLink to="/" end className={navClass}>
              Browse
            </NavLink>
            {user && (
              <>
                <NavLink to="/dashboard" className={navClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/loans" className={navClass}>
                  Loans
                </NavLink>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <>
                <Link to="/items/new" className="btn-primary hidden sm:inline-flex">
                  + Lend an item
                </Link>
                <Link
                  to={`/users/${user.id}`}
                  className="rounded-full"
                  aria-label="Your profile"
                  title={user.full_name}
                >
                  <Avatar name={user.full_name} id={user.id} />
                </Link>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    logout()
                    navigate('/')
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary">
                  Join
                </Link>
              </>
            )}
          </div>
        </div>
        {user && (
          <nav
            aria-label="Mobile"
            className="flex gap-1 border-t border-stone-100 px-4 py-2 sm:hidden"
          >
            <NavLink to="/" end className={navClass}>
              Browse
            </NavLink>
            <NavLink to="/dashboard" className={navClass}>
              Dashboard
            </NavLink>
            <NavLink to="/loans" className={navClass}>
              Loans
            </NavLink>
            <NavLink to="/items/new" className={navClass}>
              Lend
            </NavLink>
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-stone-200 py-6 text-center text-xs text-stone-500">
        LendLoop · Share more, buy less.
      </footer>
    </div>
  )
}
