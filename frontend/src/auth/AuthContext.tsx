import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { api, tokenStore } from '../api/client'
import { keys, useMe } from '../api/hooks'
import type { UserMe } from '../api/types'

interface RegisterInput {
  email: string
  password: string
  full_name: string
  neighbourhood: string
}

interface AuthState {
  user: UserMe | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setToken] = useState<string | null>(() => tokenStore.get())
  const me = useMe(Boolean(token))

  const applyToken = useCallback(
    async (newToken: string) => {
      tokenStore.set(newToken)
      setToken(newToken)
      await qc.fetchQuery({ queryKey: keys.me, queryFn: () => api<UserMe>('/auth/me') })
    },
    [qc],
  )

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api<{ access_token: string }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      })
      await applyToken(res.access_token)
    },
    [applyToken],
  )

  const register = useCallback(
    async (input: RegisterInput) => {
      const res = await api<{ access_token: string }>('/auth/register', {
        method: 'POST',
        body: input,
      })
      await applyToken(res.access_token)
    },
    [applyToken],
  )

  const logout = useCallback(() => {
    tokenStore.set(null)
    setToken(null)
    qc.clear()
  }, [qc])

  // An invalid/expired token behaves like being logged out.
  const user = token && !me.isError ? (me.data ?? null) : null

  const value = useMemo<AuthState>(
    () => ({ user, isLoading: Boolean(token) && me.isLoading, login, register, logout }),
    [user, token, me.isLoading, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
