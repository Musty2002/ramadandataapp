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

/** Reads an amount the provider may send as a number or as text such as "1,500.00" or "NGN 1,500". */
export function parseAspfiyAmount(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN
  if (typeof value !== 'string') return NaN
  // One plain number only, with optional thousands commas and a currency word or sign around it
  const match = value.trim().match(/^(?:NGN|N|₦)?\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(?:NGN)?$/i)
  return match ? Number(match[1].replace(/,/g, '') + (match[2] || '')) : NaN
}

/** Returns the deposit carried by a reserved-account payment webhook, or null for anything else. */
export function parseAspfiyDeposit(body: unknown): AspfiyDeposit | null {
  const payload = body as Record<string, any> | null
  const data = payload?.data
  if (!data || typeof data !== 'object') return null
  // The provider's docs spell the event two ways (PAYMENT_NOTIFIFICATION / PAYMENT_NOTIFICATION).
  // Money leaving the business (DISBURSEMENT / TRANSFER_NOTIFICATION) must never credit a wallet.
  const event = String(payload?.event ?? '').toUpperCase()
  const type = String(data.type ?? '').toUpperCase()
  const isPayment = event === 'PAYMENT_NOTIFIFICATION' || event === 'PAYMENT_NOTIFICATION'
  if (!isPayment || type !== 'RESERVED_ACCOUNT_TRANSACTION') return null

  // Only the transaction reference identifies a payment; a second id would let one payment be credited twice
  const rawReference = data.reference
  const reference = typeof rawReference === 'string' || typeof rawReference === 'number' ? String(rawReference).trim() : ''
  const amount = parseAspfiyAmount(data.amount)
  if (!reference || !Number.isFinite(amount) || amount <= 0) return null

  const payerName = [data.payer?.first_name, data.payer?.last_name]
    .filter((part) => typeof part === 'string' && part.trim())
    .map((part: string) => part.trim())
    .join(' ')

  const accountNumber = data.account?.account_number
  return {
    reference,
    merchantReference: data.merchant_reference ? String(data.merchant_reference).trim() : null,
    accountNumber: accountNumber ? String(accountNumber).replace(/\D/g, '') || null : null,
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
