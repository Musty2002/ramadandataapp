import { describe, expect, test } from 'bun:test'
import { palmpayEmail, palmpayErrorMessage, readPalmpayAccount } from './palmpay-account'

describe('PalmPay account request', () => {
  test('a mistyped email is replaced so the provider does not refuse the user', () => {
    expect(palmpayEmail('Musa@Gmail.com ', 'abc')).toBe('musa@gmail.com')
    expect(palmpayEmail('musa@gmail', '0a1b2c3d-0000-4000-8000-123456789abc')).toBe('user0a1b2c3d0000@ramadandata.app')
    expect(palmpayEmail(null, '0a1b2c3d-0000-4000-8000-123456789abc')).toBe('user0a1b2c3d0000@ramadandata.app')
  })
  test('the account is read in either key style', () => {
    expect(readPalmpayAccount({ bankAccounts: [{ accountNumber: '6673006420', accountName: 'A', bankName: 'PalmPay' }] }))
      .toEqual({ account_number: '6673006420', account_name: 'A', bank_name: 'PalmPay' })
    expect(readPalmpayAccount({ bankAccounts: [{ account_number: 6673006420 }] })?.account_number).toBe('6673006420')
  })
  test('no account is invented from an empty or failed response', () => {
    expect(readPalmpayAccount({ status: 'success', bankAccounts: [] })).toBeNull()
    expect(readPalmpayAccount({ status: 'error' })).toBeNull()
    expect(readPalmpayAccount({ bankAccounts: [{ account_number: '123' }] })).toBeNull()
  })
  test("the provider's reason is passed on", () => {
    expect(palmpayErrorMessage({ message: 'x', errors: ['Phone already used'] })).toBe('Phone already used')
    expect(palmpayErrorMessage({ errors: { phoneNumber: ['Invalid phone'] } })).toBe('Invalid phone')
    expect(palmpayErrorMessage({ message: 'Unauthorized' })).toBe('Unauthorized')
    expect(palmpayErrorMessage({})).toBeNull()
  })
})
