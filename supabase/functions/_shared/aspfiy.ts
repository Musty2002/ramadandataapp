import { createHash, timingSafeEqual } from 'node:crypto'
import { Buffer } from 'node:buffer'

export const ASPFIY_BASE_URL = 'https://api-v1.aspfiy.com'

export interface AspfiyDeposit {
  reference: string
  merchantReference: string | null
  accountNumber: string | null
  amount: number
  payerName: string | null
}

export interface ReservedAccount {
  accountNumber: string
  accountName: string | null
  bankName: string | null
}

/** Aspfiy signs every webhook with the MD5 of the merchant secret key in `x-wiaxy-signature`. */
export function isValidAspfiySignature(signature: string | null | undefined, secretKey: string): boolean {
  if (!signature || !secretKey) return false
  const expected = Buffer.from(createHash('md5').update(secretKey).digest('hex'))
  const received = Buffer.from(signature.trim().toLowerCase())
  return expected.length === received.length && timingSafeEqual(expected, received)
}

/** Returns the deposit carried by a reserved-account payment webhook, or null for anything else. */
export function parseAspfiyDeposit(body: unknown): AspfiyDeposit | null {
  const payload = body as Record<string, any> | null
  const data = payload?.data
  // The provider's docs spell the event both ways.
  const isPayment = payload?.event === 'PAYMENT_NOTIFIFICATION' || payload?.event === 'PAYMENT_NOTIFICATION'
  if (!isPayment || !data || data.type !== 'RESERVED_ACCOUNT_TRANSACTION') return null

  const reference = typeof data.reference === 'string' || typeof data.reference === 'number' ? String(data.reference).trim() : ''
  const amount = Number(data.amount)
  if (!reference || !Number.isFinite(amount) || amount <= 0) return null

  const payerName = [data.payer?.first_name, data.payer?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part: string) => part.trim())
    .join(' ')

  return {
    reference,
    merchantReference: data.merchant_reference ? String(data.merchant_reference) : null,
    accountNumber: data.account?.account_number ? String(data.account.account_number) : null,
    amount,
    payerName: payerName || null,
  }
}

/** Finds the reserved account in a reserve response whatever object it is nested in. */
export function findReservedAccount(body: unknown): ReservedAccount | null {
  const queue: unknown[] = [body]
  let visited = 0
  while (queue.length && visited < 200) {
    const node = queue.shift()
    visited += 1
    if (!node || typeof node !== 'object') continue
    const record = node as Record<string, any>
    const accountNumber = record.account_number ?? record.accountNumber
    if ((typeof accountNumber === 'string' || typeof accountNumber === 'number') && /^\d{10}$/.test(String(accountNumber))) {
      return {
        accountNumber: String(accountNumber),
        accountName: record.account_name ?? record.accountName ?? null,
        bankName: record.bank_name ?? record.bankName ?? null,
      }
    }
    for (const value of Object.values(record)) queue.push(value)
  }
  return null
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean)
  const firstName = parts[0] || 'Customer'
  return { firstName, lastName: parts.slice(1).join(' ') || firstName }
}
