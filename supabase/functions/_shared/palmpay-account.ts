import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { pagaPhone } from './paga-account.ts'

export const PALMPAY_PROFILE_COLUMNS =
  'user_id, full_name, phone, email, is_blocked, virtual_account_number, virtual_account_name, virtual_account_bank'

export interface PalmpayProfile {
  user_id: string
  full_name: string | null
  phone: string | null
  email: string | null
  is_blocked: boolean
  virtual_account_number: string | null
  virtual_account_name: string | null
  virtual_account_bank: string | null
}

export interface PalmpayAccount {
  account_number: string
  account_name: string | null
  bank_name: string | null
}

export type PalmpayResult =
  | { ok: true; created: boolean; account: PalmpayAccount }
  | { ok: false; status: number; error: string; code?: string }

/** The email sent to PaymentPoint: the user's own when it looks deliverable, else a stand-in built from the user id. */
export function palmpayEmail(email: string | null | undefined, userId: string): string {
  const value = (email || '').trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(value) ? value : `user${userId.replace(/-/g, '').substring(0, 12)}@ramadandata.app`
}

/** Reads the first usable bank account from a PaymentPoint create response (snake_case or camelCase keys). */
export function readPalmpayAccount(result: unknown): PalmpayAccount | null {
  const accounts = (result as { bankAccounts?: unknown })?.bankAccounts
  if (!Array.isArray(accounts)) return null
  for (const entry of accounts) {
    const account = entry as Record<string, unknown>
    const number = account?.account_number ?? account?.accountNumber
    if (typeof number !== 'string' && typeof number !== 'number') continue
    if (!/^\d{10}$/.test(String(number))) continue
    const name = account.account_name ?? account.accountName
    const bank = account.bank_name ?? account.bankName
    return {
      account_number: String(number),
      account_name: typeof name === 'string' && name ? name : null,
      bank_name: typeof bank === 'string' && bank ? bank : null,
    }
  }
  return null
}

/** The provider's own explanation for a refused request, whatever field it used. */
export function palmpayErrorMessage(result: unknown): string | null {
  const body = result as { errors?: unknown; message?: unknown } | null
  const errors = body?.errors
  if (Array.isArray(errors) && errors.length) return errors.map((e) => (typeof e === 'string' ? e : JSON.stringify(e))).join('; ')
  if (errors && typeof errors === 'object') {
    const parts = Object.values(errors as Record<string, unknown>).flat().filter((e) => typeof e === 'string')
    if (parts.length) return parts.join('; ')
  }
  return typeof body?.message === 'string' && body.message ? body.message : null
}

/**
 * Gives one user their PalmPay account: returns the saved one, or creates it with PaymentPoint and saves it.
 * `supabase` must be the service-role client.
 */
export async function ensurePalmpayAccount(supabase: SupabaseClient, profile: PalmpayProfile): Promise<PalmpayResult> {
  if (profile.virtual_account_number) {
    return {
      ok: true,
      created: false,
      account: {
        account_number: profile.virtual_account_number,
        account_name: profile.virtual_account_name,
        bank_name: profile.virtual_account_bank,
      },
    }
  }
  if (profile.is_blocked) return { ok: false, status: 403, error: 'Account suspended' }
  const phone = pagaPhone(profile.phone)
  if (!phone) return { ok: false, status: 400, error: 'A valid phone number is required for a PalmPay account', code: 'invalid_phone' }

  const apiKey = Deno.env.get('PAYMENTPOINT_API_KEY')
  const apiSecret = Deno.env.get('PAYMENTPOINT_API_SECRET')
  const businessId = Deno.env.get('PAYMENTPOINT_BUSINESS_ID')
  if (!apiKey || !apiSecret || !businessId) {
    return { ok: false, status: 503, error: 'PalmPay accounts are not available yet', code: 'not_configured' }
  }

  let response: Response
  let responseText: string
  try {
    response = await fetch('https://api.paymentpoint.co/api/v1/createVirtualAccount', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiSecret}`, 'api-key': apiKey },
      body: JSON.stringify({
        email: palmpayEmail(profile.email, profile.user_id),
        name: (profile.full_name || '').trim() || 'Customer',
        phoneNumber: phone,
        bankCode: ['20946', '20897'], // PalmPay first, OPay as the provider's fallback
        businessId,
      }),
    })
    responseText = await response.text()
  } catch (error) {
    console.error('PaymentPoint request failed:', error)
    return { ok: false, status: 502, error: 'Payment provider could not be reached' }
  }
  console.log('PaymentPoint createVirtualAccount response:', response.status, responseText.substring(0, 500))

  let result: unknown
  try {
    result = JSON.parse(responseText)
  } catch {
    return { ok: false, status: 502, error: `Invalid response from payment provider (${response.status})` }
  }

  const account = readPalmpayAccount(result)
  if (!account) {
    return {
      ok: false,
      status: response.ok ? 502 : 400,
      error: palmpayErrorMessage(result) || 'PalmPay account could not be created. Please try again later.',
    }
  }
  account.account_name = account.account_name || profile.full_name
  account.bank_name = account.bank_name || 'PalmPay'

  const customerId = (result as { customer?: { customer_id?: unknown } })?.customer?.customer_id
  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      virtual_account_number: account.account_number,
      virtual_account_bank: account.bank_name,
      virtual_account_name: account.account_name,
      virtual_account_reference: typeof customerId === 'string' && customerId ? customerId : profile.user_id,
    })
    .eq('user_id', profile.user_id)
  if (updateError) {
    console.error('Failed to save PalmPay account:', updateError)
    return { ok: false, status: 500, error: 'Failed to save PalmPay account' }
  }
  return { ok: true, created: true, account }
}
