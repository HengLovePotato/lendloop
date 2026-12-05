import type { ItemCondition, LoanStatus } from '../api/types'

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' })
const longDateFmt = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Parse a YYYY-MM-DD string as a local date (avoids UTC off-by-one). */
export function parseISODate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISODate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

export function formatRange(start: string, end: string): string {
  const s = parseISODate(start)
  const e = parseISODate(end)
  return start === end ? dateFmt.format(s) : `${dateFmt.format(s)} – ${dateFmt.format(e)}`
}

export function formatDate(value: string): string {
  return longDateFmt.format(new Date(value))
}

export function daysBetweenInclusive(start: string, end: string): number {
  const ms = parseISODate(end).getTime() - parseISODate(start).getTime()
  return Math.round(ms / 86_400_000) + 1
}

export const conditionLabel: Record<ItemCondition, string> = {
  new: 'Like new',
  good: 'Good',
  fair: 'Fair',
  worn: 'Well loved',
}

export const statusLabel: Record<LoanStatus, string> = {
  requested: 'Requested',
  approved: 'Approved',
  declined: 'Declined',
  cancelled: 'Cancelled',
  active: 'Borrowed',
  returned: 'Returned',
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}
