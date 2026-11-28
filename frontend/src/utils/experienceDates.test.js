import { describe, expect, it } from 'vitest'
import { experienceDateFields, experienceDateErrors, formatExperiencePeriod } from './experienceDates'

describe('experience dates', () => {
  it('supports legacy periods and formats structured dates', () => {
    expect(experienceDateFields({ period: '2022 - Present' })).toEqual({ startDate: '2022', endDate: '', current: true })
    expect(formatExperiencePeriod({ period: 'Summer 2019' })).toBe('Summer 2019')
    expect(formatExperiencePeriod({ startDate: '2022-09', current: true })).toBe('Sep 2022 \u2013 Present')
  })
  it('rejects invalid or reversed dates', () => {
    expect(experienceDateErrors({ startDate: '2024-13' })).toHaveProperty('startDate')
    expect(experienceDateErrors({ startDate: '2024-06', endDate: '2024-05' })).toHaveProperty('endDate')
  })
})
