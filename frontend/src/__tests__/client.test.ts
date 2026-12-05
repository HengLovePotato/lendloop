import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError, errorMessage, tokenStore } from '../api/client'

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => vi.unstubAllGlobals())

describe('errorMessage', () => {
  it('returns string details as-is', () => {
    expect(errorMessage({ detail: 'Nope' }, 'fallback')).toBe('Nope')
  })

  it('flattens FastAPI validation errors with field names', () => {
    const body = {
      detail: [
        { loc: ['body', 'email'], msg: 'value is not a valid email address' },
        { loc: ['body'], msg: 'end_date must be on or after start_date' },
      ],
    }
    expect(errorMessage(body, 'x')).toBe(
      'email: value is not a valid email address; end_date must be on or after start_date',
    )
  })

  it('falls back for unknown shapes', () => {
    expect(errorMessage(null, 'fallback')).toBe('fallback')
  })
})

describe('api()', () => {
  it('sends the bearer token and drops empty params', async () => {
    tokenStore.set('abc')
    const fetchFn = mockFetch(200, { ok: true })
    await api('/items', { params: { q: '', page: 2, category: undefined } })
    const [url, init] = fetchFn.mock.calls[0]
    expect(String(url)).toMatch(/\/api\/items\?page=2$/)
    expect(init.headers.Authorization).toBe('Bearer abc')
  })

  it('throws ApiError with the server message', async () => {
    mockFetch(409, { detail: 'Already booked' })
    await expect(api('/loans', { method: 'POST', body: {} })).rejects.toEqual(
      new ApiError(409, 'Already booked'),
    )
  })

  it('returns undefined for 204 responses', async () => {
    mockFetch(204, null)
    await expect(api('/items/1', { method: 'DELETE' })).resolves.toBeUndefined()
  })
})
