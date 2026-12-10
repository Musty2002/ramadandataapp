import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { isValidAspfiySignature, parseAspfiyDeposit } from '../_shared/aspfiy.ts'
import { runDepositEffects } from '../_shared/deposit-effects.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const secretKey = Deno.env.get('ASPFIY_SECRET_KEY')
    if (!secretKey) return json({ error: 'Not configured' }, 503)

    // Only Aspfiy knows the secret key, so only Aspfiy can produce this header.
    if (!isValidAspfiySignature(req.headers.get('x-wiaxy-signature'), secretKey)) {
      console.warn('Aspfiy webhook rejected: bad signature')
      return json({ error: 'Invalid signature' }, 401)
    }

    let body: unknown
    try {
      body = await req.json()
    } catch {
      return json({ error: 'Invalid payload' }, 400)
    }

    const deposit = parseAspfiyDeposit(body)
    if (!deposit) return json({ success: true, message: 'Event ignored' })

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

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
      return json({ error: 'Failed to credit wallet' }, 500)
    }
    if (newBalance === null) return json({ success: true, message: 'Transaction already processed' })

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
