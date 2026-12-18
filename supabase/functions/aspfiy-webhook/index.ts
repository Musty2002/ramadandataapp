import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { isValidAspfiySignature, parseAspfiyDeposit } from '../_shared/aspfiy.ts'
import { runDepositEffects } from '../_shared/deposit-effects.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

// Keeps a record of every alert and what was done with it, so a deposit that did not reach a wallet can be traced.
// deno-lint-ignore no-explicit-any
async function record(supabase: any, entry: {
  outcome: string; reference?: string | null; amount?: number | null; user_id?: string | null; detail?: string | null; payload?: unknown
}) {
  try {
    const { error } = await supabase.from('payment_webhook_events').insert({ provider: 'aspfiy', ...entry })
    if (error) console.error('Aspfiy webhook: could not record alert:', error.message)
  } catch (error) {
    console.error('Aspfiy webhook: could not record alert:', error)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const secretKey = Deno.env.get('ASPFIY_SECRET_KEY')
    if (!secretKey) return json({ error: 'Not configured' }, 503)

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    // Only Aspfiy knows the secret key, so only Aspfiy can produce this header.
    const signature = req.headers.get('x-wiaxy-signature')
    if (!isValidAspfiySignature(signature, secretKey)) {
      console.warn('Aspfiy webhook rejected: bad signature')
      // The contents are not trusted, so they are not kept
      // At most one such record a minute, so unsigned traffic cannot fill the table
      const { count } = await supabase
        .from('payment_webhook_events')
        .select('id', { count: 'exact', head: true })
        .eq('provider', 'aspfiy')
        .eq('outcome', 'rejected_signature')
        .gt('created_at', new Date(Date.now() - 60_000).toISOString())
      if (!count) {
        await record(supabase, { outcome: 'rejected_signature', detail: signature ? 'Signature did not match' : 'No signature sent' })
      }
      return json({ error: 'Invalid signature' }, 401)
    }

    let body: unknown
    try {
      body = await req.json()
    } catch {
      await record(supabase, { outcome: 'unreadable', detail: 'Body was not JSON' })
      return json({ error: 'Invalid payload' }, 400)
    }

    const deposit = parseAspfiyDeposit(body)
    if (!deposit) {
      console.warn('Aspfiy webhook: not a deposit, ignored:', JSON.stringify(body).substring(0, 500))
      await record(supabase, { outcome: 'ignored', detail: 'Not a reserved-account payment', payload: body })
      return json({ success: true, message: 'Event ignored' })
    }
    const base = { reference: deposit.reference, amount: deposit.amount, payload: body }

    let profile: { user_id: string } | null = null
    if (deposit.merchantReference) {
      const { data } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('paga_account_reference', deposit.merchantReference)
        .maybeSingle()
      profile = data
    }
    if (!profile && deposit.accountNumber) {
      const { data } = await supabase
        .from('profiles')
        .select('user_id')
        .eq('paga_account_number', deposit.accountNumber)
        .maybeSingle()
      profile = data
    }
    if (!profile) {
      console.error('Aspfiy webhook: no user for', deposit.merchantReference, deposit.accountNumber)
      await record(supabase, { ...base, outcome: 'user_not_found', detail: `No user for ${deposit.merchantReference} / ${deposit.accountNumber}` })
      return json({ error: 'User not found' }, 404)
    }

    const reference = `ASPFIY-${deposit.reference}`
    const { data: newBalance, error } = await supabase.rpc('credit_wallet_deposit', {
      p_user_id: profile.user_id,
      p_amount: deposit.amount,
      p_reference: reference,
      p_description: 'Deposit via Paga account',
      p_metadata: {
        source: 'aspfiy',
        bank: 'Paga',
        merchant_reference: deposit.merchantReference,
        receiver_account_number: deposit.accountNumber,
        sender_name: deposit.payerName,
      },
    })
    if (error) {
      console.error('Aspfiy webhook credit error:', error)
      await record(supabase, { ...base, outcome: 'credit_failed', user_id: profile.user_id, detail: error.message })
      return json({ error: 'Failed to credit wallet' }, 500)
    }
    if (newBalance === null) {
      await record(supabase, { ...base, outcome: 'duplicate', user_id: profile.user_id, detail: 'This payment reference was already credited' })
      return json({ success: true, message: 'Transaction already processed' })
    }
    await record(supabase, { ...base, outcome: 'credited', user_id: profile.user_id })

    await runDepositEffects(supabase, {
      userId: profile.user_id,
      amount: deposit.amount,
      newBalance: Number(newBalance),
      reference,
    })

    return json({ success: true, message: 'Payment processed successfully' })
  } catch (error) {
    console.error('Aspfiy webhook error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
