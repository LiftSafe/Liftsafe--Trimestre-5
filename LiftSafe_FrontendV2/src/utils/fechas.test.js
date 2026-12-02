import { afterEach, describe, expect, it, vi } from 'vitest'
import { fechaLocal, hoyLocal } from './fechas'

describe('fechaLocal', () => {
  it('should format a date as YYYY-MM-DD with zero padding', () => {
    expect(fechaLocal(new Date(2026, 0, 5, 9, 30))).toBe('2026-01-05')
  })

  it('should keep the local day late at night (toISOString would jump to tomorrow in UTC-5)', () => {
    const noche = new Date(2026, 10, 24, 23, 45)
    expect(fechaLocal(noche)).toBe('2026-11-24')
  })
})

describe('hoyLocal', () => {
  afterEach(() => vi.useRealTimers())

  it('should return the current local date', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 31, 22, 0))
    expect(hoyLocal()).toBe('2026-12-31')
  })
})
