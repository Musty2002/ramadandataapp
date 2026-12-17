import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { ASPFIY_BASE_URL, findReservedAccount, splitFullName } from './aspfiy.ts'

export const PAGA_PROFILE_COLUMNS =
  'user_id, full_name, phone, email, is_blocked, paga_account_number, paga_account_name, paga_account_bank'

export interface PagaProfile {
  user_id: string
  full_name: string | null
  phone: string | null
  email: string | null
  is_blocked: boolean
  paga_account_number: string | null
  paga_account_name: string | null
  paga_account_bank: string | null
}

export interface PagaAccount {
  account_number: string
  account_name: string | null
  bank_name: string | null
}

export type PagaResult =
  | { ok: true; created: boolean; account: PagaAccount }
  | { ok: false; status: number; error: string; code?: string }

/** Aspfiy only accepts 11-digit local numbers (080...). Returns that form, or null when the number cannot be one. */
export function pagaPhone(raw: string | null | undefined): string | null {
  let digits = (raw || '').replace(/\D/g, '')
  if (digits.length === 13 && digits.startsWith('234')) digits = `0${digits.slice(3)}`
  else if (digits.length === 10 && /^[789]/.test(digits)) digits = `0${digits}`
  return /^0[789]\d{9}$/.test(digits) ? digits : null
}

/** Why a profile cannot get a Paga account, or null when it can. */
export function pagaSkipReason(profile: Pick<PagaProfile, 'is_blocked' | 'phone'>): { status: number; error: string } | null {
  if (profile.is_blocked) return { status: 403, error: 'Account suspended' }
  if (!pagaPhone(profile.phone)) return { status: 400, error: 'A valid phone number is required for a Paga account' }
  return null
}

/** The reference a user's Paga account is reserved under; the same user always gets the same one. */
export function pagaReference(userId: string): string {
  return `RDA${userId.replace(/-/g, '')}`
}

/**
 * Gives one user their Paga account: returns the saved one, or reserves it with Aspfiy and saves it.
 * `supabase` must be the service-role client.
 */
export async function ensurePagaAccount(supabase: SupabaseClient, profile: PagaProfile): Promise<PagaResult> {
  if (profile.paga_account_number) {
    return {
      ok: true,
      created: false,
      account: {
        account_number: profile.paga_account_number,
        account_name: profile.paga_account_name,
        bank_name: profile.paga_account_bank,
      },
    }
  }

  const skip = pagaSkipReason(profile)
  if (skip) return { ok: false, ...skip }

  const secretKey = Deno.env.get('ASPFIY_SECRET_KEY')
  if (!secretKey) return { ok: false, status: 503, error: 'Paga accounts are not available yet', code: 'not_configured' }

  const reference = pagaReference(profile.user_id)
  const { firstName, lastName } = splitFullName(profile.full_name || '')

  let response: Response
  let responseText: string
  try {
    response = await fetch(`${ASPFIY_BASE_URL}/reserve-paga/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secretKey}` },
      body: JSON.stringify({
        email: profile.email || `user${profile.user_id.substring(0, 8)}@ramadandata.app`,
        reference,
        firstName,
        lastName,
        phone: pagaPhone(profile.phone),
        webhookUrl: `${Deno.env.get('SUPABASE_URL')}/functions/v1/aspfiy-webhook`,
      }),
    })
    responseText = await response.text()
  } catch (error) {
    console.error('Aspfiy reserve-paga request failed:', error)
    return { ok: false, status: 502, error: 'Payment provider could not be reached' }
  }
  console.log('Aspfiy reserve-paga response:', response.status, responseText.substring(0, 500))

  let result: unknown
  try {
    result = JSON.parse(responseText)
  } catch {
    return { ok: false, status: 502, error: 'Invalid response from payment provider' }
  }

  const reserved = findReservedAccount(result)
  if (!reserved) {
    const message = (result as { message?: unknown })?.message
    return {
      ok: false,
      status: response.ok ? 502 : 400,
      error: typeof message === 'string' && message ? message : 'Paga account could not be created. Please try again later.',
    }
  }

  const account: PagaAccount = {
    account_number: reserved.accountNumber,
    account_name: reserved.accountName || profile.full_name,
    bank_name: reserved.bankName || 'Paga',
  }
  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      paga_account_number: account.account_number,
      paga_account_name: account.account_name,
      paga_account_bank: account.bank_name,
      paga_account_reference: reference,
    })
    .eq('user_id', profile.user_id)
  if (updateError) {
    console.error('Failed to save Paga account:', updateError)
    return { ok: false, status: 500, error: 'Failed to save Paga account' }
  }

  return { ok: true, created: true, account }
}
