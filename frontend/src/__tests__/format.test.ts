import { describe, expect, it } from 'vitest'
import {
  addDays,
  daysBetweenInclusive,
  formatRange,
  initials,
  parseISODate,
  toISODate,
} from '../lib/format'

describe('date helpers', () => {
  it('parses ISO dates as local dates and round-trips', () => {
    const d = parseISODate('2026-03-09')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(2)
    expect(d.getDate()).toBe(9)
    expect(toISODate(d)).toBe('2026-03-09')
  })

  it('adds days across month boundaries', () => {
    expect(toISODate(addDays(parseISODate('2026-01-31'), 1))).toBe('2026-02-01')
  })

  it('counts loan days inclusively', () => {
    expect(daysBetweenInclusive('2026-05-01', '2026-05-01')).toBe(1)
    expect(daysBetweenInclusive('2026-05-01', '2026-05-03')).toBe(3)
  })

  it('formats a single day without a dash', () => {
    expect(formatRange('2026-05-01', '2026-05-01')).not.toContain('–')
    expect(formatRange('2026-05-01', '2026-05-03')).toContain('–')
  })
})

describe('initials', () => {
  it('uses up to two words', () => {
    expect(initials('Aisha Rahman')).toBe('AR')
    expect(initials('  ken  ')).toBe('K')
    expect(initials('Mary Jane Watson')).toBe('MJ')
  })
})
