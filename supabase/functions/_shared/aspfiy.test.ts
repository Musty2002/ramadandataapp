import { describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { findReservedAccount, isValidAspfiySignature, parseAspfiyAmount, parseAspfiyDeposit, splitFullName } from './aspfiy'

const payment = {
  event: 'PAYMENT_NOTIFIFICATION',
  data: {
    type: 'RESERVED_ACCOUNT_TRANSACTION',
    reference: 'TX123',
    merchant_reference: 'RDAabc',
    amount: '1500',
    account: { account_number: '0123456789' },
    payer: { first_name: ' Musa ', last_name: 'Ali' },
  },
}

describe('Aspfiy webhook signature', () => {
  const secret = 'sk_test_key'
  const md5 = createHash('md5').update(secret).digest('hex')
  test('accepts the MD5 of the secret key', () => {
    expect(isValidAspfiySignature(md5, secret)).toBe(true)
    expect(isValidAspfiySignature(md5.toUpperCase(), secret)).toBe(true)
  })
  test('rejects a missing or wrong signature', () => {
    expect(isValidAspfiySignature(null, secret)).toBe(false)
    expect(isValidAspfiySignature('', secret)).toBe(false)
    expect(isValidAspfiySignature(secret, secret)).toBe(false)
    expect(isValidAspfiySignature(md5, 'another_key')).toBe(false)
    expect(isValidAspfiySignature(md5, '')).toBe(false)
  })
})

describe('Aspfiy deposit payload', () => {
  test('reads a reserved account payment', () => {
    expect(parseAspfiyDeposit(payment)).toEqual({
      reference: 'TX123',
      merchantReference: 'RDAabc',
      accountNumber: '0123456789',
      amount: 1500,
      payerName: 'Musa Ali',
    })
  })
  test('reads amounts written with commas or a currency', () => {
    expect(parseAspfiyAmount('1,500.00')).toBe(1500)
    expect(parseAspfiyAmount('NGN 2,000')).toBe(2000)
    expect(parseAspfiyAmount(350)).toBe(350)
    expect(parseAspfiyAmount('₦1,500 x2')).toBeNaN()
    expect(parseAspfiyAmount('1.500,00')).toBeNaN()
    expect(parseAspfiyAmount('-500')).toBeNaN()
    expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, amount: '10,000.50' } })?.amount).toBe(10000.5)
  })
  test('accepts the event and type in any letter case and either spelling', () => {
    expect(parseAspfiyDeposit({ ...payment, event: 'payment_notification' })?.amount).toBe(1500)
    expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, type: 'reserved_account_transaction' } })?.amount).toBe(1500)
  })
  test('does not credit other events or types that merely look similar', () => {
    expect(parseAspfiyDeposit({ ...payment, event: 'PAYMENT_NOTIFICATION_REVERSAL' })).toBeNull()
    expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, type: 'RESERVED_ACCOUNT_REVERSAL' } })).toBeNull()
    expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, reference: undefined, aspfiy_ref: 'IB1' } })).toBeNull()
  })
  test('ignores transfers and other events', () => {
    expect(parseAspfiyDeposit({ event: 'DISBURSEMENT', data: { type: 'TRANSFER_NOTIFICATION', reference: 'X', amount: 100 } })).toBeNull()
    expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, type: 'OTHER' } })).toBeNull()
  })
  test('never credits a zero, negative or unreadable amount, or a payment without a reference', () => {
    for (const amount of [0, -500, 'abc', undefined]) {
      expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, amount } })).toBeNull()
    }
    expect(parseAspfiyDeposit({ ...payment, data: { ...payment.data, reference: '' } })).toBeNull()
    expect(parseAspfiyDeposit(null)).toBeNull()
  })
})

describe('Aspfiy reserve response', () => {
  test('finds the account wherever it is nested', () => {
    expect(findReservedAccount({ status: true, data: { account: { account_number: '0123456789', account_name: 'Musa Ali', bank_name: 'Paga' } } }))
      .toEqual({ accountNumber: '0123456789', accountName: 'Musa Ali', bankName: 'Paga' })
    expect(findReservedAccount({ data: { accountNumber: '1234567890' } }))
      .toEqual({ accountNumber: '1234567890', accountName: null, bankName: null })
  })
  test('returns nothing when no account number came back', () => {
    expect(findReservedAccount({ status: false, message: 'Invalid key' })).toBeNull()
    expect(findReservedAccount({ data: { account_number: 'pending' } })).toBeNull()
  })
})

test('splits a full name into the first and last name the provider requires', () => {
  expect(splitFullName('Mustapha Shehu Ahmad')).toEqual({ firstName: 'Mustapha', lastName: 'Shehu Ahmad' })
  expect(splitFullName('Musa')).toEqual({ firstName: 'Musa', lastName: 'Musa' })
})
