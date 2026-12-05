import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '../auth/AuthContext'
import { StarRating } from '../components/StarRating'
import { StatusBadge } from '../components/StatusBadge'
import { LoginPage } from '../pages/LoginPage'

describe('StatusBadge', () => {
  it('shows a friendly label', () => {
    render(<StatusBadge status="active" />)
    expect(screen.getByText('Borrowed')).toBeInTheDocument()
  })

  it('overrides the label when overdue', () => {
    render(<StatusBadge status="active" overdue />)
    expect(screen.getByText('Overdue')).toBeInTheDocument()
  })
})

describe('StarRating', () => {
  it('is selectable with radio inputs', async () => {
    const onChange = vi.fn()
    render(<StarRating value={3} onChange={onChange} />)
    expect(screen.getByLabelText('3 stars')).toBeChecked()
    await userEvent.click(screen.getByLabelText('5 stars'))
    expect(onChange).toHaveBeenCalledWith(5)
  })
})

describe('LoginPage', () => {
  it('shows the server error when credentials are wrong', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: () => Promise.resolve({ detail: 'Incorrect email or password' }),
      }),
    )
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await userEvent.type(screen.getByLabelText('Email'), 'a@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrongpass')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password')
    vi.unstubAllGlobals()
  })
})
