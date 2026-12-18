import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3'
import { ensurePalmpayAccount, PALMPAY_PROFILE_COLUMNS, type PalmpayProfile } from '../_shared/palmpay-account.ts'
import { ensurePagaAccount, PAGA_PROFILE_COLUMNS, pagaSkipReason, type PagaProfile } from '../_shared/paga-account.ts'

// Gives Paga accounts to users who have none. Called three ways:
//  - by the database right after a sign-up, with that user's id
//  - by an admin from Admin -> Settings (status / start)
//  - by itself, to continue through the list a small batch at a time

const BATCH_SIZE = 15
const PAUSE_MS = 250

const BodySchema = z.object({
  action: z.enum(['status', 'run']).default('run'),
  user_id: z.string().uuid().optional(),
  account: z.enum(['paga', 'palmpay']).default('paga'),
  after: z.string().uuid().optional(),
  pass: z.number().int().min(1).max(2).default(1),
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

async function loadCronSecret(supabase: SupabaseClient): Promise<string | null> {
  const { data } = await supabase.from('app_config').select('value').eq('key', 'cron_secret').maybeSingle()
  return data?.value || null
}

async function counts(supabase: SupabaseClient) {
  const [total, withPaga] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).not('paga_account_number', 'is', null),
  ])
  if (total.error || withPaga.error) throw total.error || withPaga.error
  return { total: total.count ?? 0, with_paga: withPaga.count ?? 0, missing: (total.count ?? 0) - (withPaga.count ?? 0) }
}

/**
 * Creates accounts for one batch of users without one, in user_id order so every call moves forward,
 * then asks for the next batch. After the last batch a second pass retries users the provider refused.
 */
async function runBatch(
  supabase: SupabaseClient,
  supabaseUrl: string,
  cronSecret: string | null,
  after: string | undefined,
  pass: number,
) {
  let query = supabase
    .from('profiles')
    .select(PAGA_PROFILE_COLUMNS)
    .is('paga_account_number', null)
    .order('user_id', { ascending: true })
    .limit(BATCH_SIZE)
  if (after) query = query.gt('user_id', after)
  const { data: batch, error: batchError } = await query
  if (batchError) throw batchError

  let created = 0
  let skipped = 0
  const failed: { user_id: string; error: string }[] = []
  for (const row of (batch ?? []) as unknown as PagaProfile[]) {
    if (pagaSkipReason(row)) { skipped += 1; continue }
    const result = await ensurePagaAccount(supabase, row)
    if (result.ok === false) {
      if (result.code === 'not_configured') { console.error(result.error); return }
      failed.push({ user_id: row.user_id, error: result.error })
    } else if (result.created) created += 1
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
  }

  const last = batch && batch.length === BATCH_SIZE ? (batch[batch.length - 1] as unknown as PagaProfile).user_id : null
  // Stop when the provider refuses several users in a row, so an outage is not hammered
  const providerDown = failed.length >= 5 && created === 0
  let next: { after?: string; pass: number } | null = null
  if (cronSecret && !providerDown) {
    if (last) next = { after: last, pass }
    else if (pass < 2) next = { pass: pass + 1 }
  }
  if (failed.length) console.warn('Paga accounts not created:', JSON.stringify(failed))
  console.log(`sync-paga-accounts: pass ${pass}, created ${created}, skipped ${skipped}, failed ${failed.length}, continues ${!!next}`)

  if (next) {
    const res = await fetch(`${supabaseUrl}/functions/v1/sync-paga-accounts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-cron-secret': cronSecret! },
      body: JSON.stringify({ action: 'run', ...next }),
    })
    await res.body?.cancel()
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Caller must be the database / this function (private token) or a signed-in admin
    const cronSecret = await loadCronSecret(supabase)
    const provided = req.headers.get('x-cron-secret')
    let allowed = !!cronSecret && !!provided && provided === cronSecret
    if (!allowed) {
      const token = req.headers.get('Authorization')?.replace('Bearer ', '').trim()
      if (!token) return json({ error: 'Unauthorized' }, 401)
      const { data: { user }, error: authError } = await supabase.auth.getUser(token)
      if (authError || !user) return json({ error: 'Unauthorized' }, 401)
      const { data: role } = await supabase
        .from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle()
      if (!role) return json({ error: 'Admin access required' }, 403)
      allowed = true
    }

    const parsed = BodySchema.safeParse(await req.json().catch(() => ({})))
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400)
    const { action, user_id, account, after, pass } = parsed.data

    if (action === 'status') return json({ success: true, ...(await counts(supabase)) })

    if (account === 'palmpay' && !user_id) return json({ error: 'user_id is required for a PalmPay account' }, 400)

    // One user's PalmPay account (support / diagnosis)
    if (user_id && account === 'palmpay') {
      const { data: profile } = await supabase
        .from('profiles').select(PALMPAY_PROFILE_COLUMNS).eq('user_id', user_id).maybeSingle()
      if (!profile) return json({ error: 'Profile not found' }, 404)
      const result = await ensurePalmpayAccount(supabase, profile as unknown as PalmpayProfile)
      if (result.ok === false) return json({ error: result.error }, result.status)
      return json({ success: true, created: result.created })
    }

    // One user (sign-up)
    if (user_id) {
      const { data: profile } = await supabase
        .from('profiles').select(PAGA_PROFILE_COLUMNS).eq('user_id', user_id).maybeSingle()
      if (!profile) return json({ error: 'Profile not found' }, 404)
      const result = await ensurePagaAccount(supabase, profile as unknown as PagaProfile)
      if (result.ok === false) return json({ error: result.error }, result.status)
      return json({ success: true, created: result.created })
    }

    // The rest runs after the reply, so callers (and the previous batch) never wait on it
    const work = runBatch(supabase, supabaseUrl, cronSecret, after, pass)
      .catch((e) => console.error('sync-paga-accounts batch error:', e))
    // @ts-ignore EdgeRuntime exists in the deployed runtime
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work)
    return json({ success: true, started: true }, 202)
  } catch (error) {
    console.error('sync-paga-accounts error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
