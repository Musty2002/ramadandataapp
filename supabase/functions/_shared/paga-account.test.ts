import { describe, expect, test } from 'bun:test'
import { pagaPhone, pagaReference, pagaSkipReason } from './paga-account'

describe('who gets a Paga account', () => {
  test('a user with a phone number gets one', () => {
    expect(pagaSkipReason({ is_blocked: false, phone: '0806 123 4567' })).toBeNull()
  })
  test('a blocked user does not', () => {
    expect(pagaSkipReason({ is_blocked: true, phone: '08061234567' })?.status).toBe(403)
  })
  test('a user without a usable phone number does not', () => {
    expect(pagaSkipReason({ is_blocked: false, phone: '' })?.status).toBe(400)
    expect(pagaSkipReason({ is_blocked: false, phone: null })?.status).toBe(400)
    expect(pagaSkipReason({ is_blocked: false, phone: '12345' })?.status).toBe(400)
    expect(pagaSkipReason({ is_blocked: false, phone: '0612345678' })?.status).toBe(400)
  })
  test('the reference is stable per user', () => {
    expect(pagaReference('0a1b2c3d-0000-4000-8000-123456789abc')).toBe('RDA0a1b2c3d000040008000123456789abc')
  })
  test('the phone number is sent as 11 digits', () => {
    expect(pagaPhone('0806 123 4567')).toBe('08061234567')
    expect(pagaPhone('+234 806 123 4567')).toBe('08061234567')
    expect(pagaPhone('8061234567')).toBe('08061234567')
    expect(pagaPhone('+12349032056838')).toBe('09032056838')
    expect(pagaPhone('23408061234567')).toBe('08061234567')
    expect(pagaPhone('232061234567')).toBeNull()
    expect(pagaPhone('0916564686')).toBeNull()
    expect(pagaPhone('')).toBeNull()
  })
})
