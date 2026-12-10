import { describe, expect, test } from 'bun:test'
import { cashbackFor, cashbackForPlan, gigabytesFromLabel } from './cashback'

describe('data cashback per gigabyte', () => {
  test('reads the size from real plan labels', () => {
    expect(gigabytesFromLabel('1GB')).toBe(1)
    expect(gigabytesFromLabel('5.0GB 30 DAYS')).toBe(5)
    expect(gigabytesFromLabel('1.5GB')).toBe(1.5)
    expect(gigabytesFromLabel('500MB 7 DAYS')).toBe(0.5)
    expect(gigabytesFromLabel('MTN 10GB 7 DAY')).toBe(10)
  })

  test('plans that are not data earn nothing', () => {
    expect(gigabytesFromLabel('50 Minutes')).toBe(0)
    expect(cashbackFor('100 Minutes', 5)).toBe(0)
    expect(cashbackFor(null, 5)).toBe(0)
  })

  test('pays the admin rate for each gigabyte', () => {
    expect(cashbackFor('1GB', 5)).toBe(5)
    expect(cashbackFor('10GB 30 DAYS', 5)).toBe(50)
    expect(cashbackFor('500MB', 5)).toBe(2.5)
    expect(cashbackFor('3.2GB', 5)).toBe(16)
  })

  test('a rate of zero or less turns cashback off', () => {
    expect(cashbackFor('5GB', 0)).toBe(0)
    expect(cashbackFor('5GB', -3)).toBe(0)
  })

  test('uses the first label that names a size', () => {
    expect(cashbackForPlan([null, 'Weekly bundle', 'MTN 2GB Weekly'], 10)).toBe(20)
  })
})
