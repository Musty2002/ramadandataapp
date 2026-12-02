import { describe, expect, test } from 'bun:test'
import { getRgcPlans } from './rgc-response'

describe('RGC plan response', () => {
  test('accepts the current status flag and preserves plan IDs and prices', () => {
    expect(getRgcPlans({ status: true, data: [{ id: 352, amount: 290 }] }))
      .toEqual([{ id: 352, amount: 290 }])
  })
  test('accepts the legacy success flag', () => {
    expect(getRgcPlans({ success: true, data: [{ id: 574, amount: 350 }] }))
      .toEqual([{ id: 574, amount: 350 }])
  })
  test('surfaces provider failures instead of pretending no plans exist', () => {
    expect(() => getRgcPlans({ status: false, message: 'Service unavailable', data: [] }))
      .toThrow('Service unavailable')
  })
  test('rejects malformed successful responses', () => {
    expect(() => getRgcPlans({ status: true, data: {} }))
      .toThrow('RGC returned an unexpected plan response')
  })
})