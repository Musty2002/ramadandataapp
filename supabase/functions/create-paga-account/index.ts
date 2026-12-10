import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { ASPFIY_BASE_URL, findReservedAccount, splitFullName } from '../_shared/aspfiy.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabase = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!token) return json({ error: 'No authorization header' }, 401)
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) return json({ error: 'Invalid token' }, 401)

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('full_name, phone, email, is_blocked, paga_account_number, paga_account_name, paga_account_bank')
      .eq('user_id', user.id)
      .single()
    if (profileError || !profile) return json({ error: 'Profile not found' }, 404)
    if (profile.is_blocked) return json({ error: 'Account suspended' }, 403)

    if (profile.paga_account_number) {
      return json({
        success: true,
        data: {
          account_number: profile.paga_account_number,
          account_name: profile.paga_account_name,
          bank_name: profile.paga_account_bank,
        },
      })
    }

    const secretKey = Deno.env.get('ASPFIY_SECRET_KEY')
    if (!secretKey) return json({ error: 'Paga accounts are not available yet', code: 'not_configured' }, 503)

    const phone = (profile.phone || '').replace(/\D/g, '')
    if (phone.length < 10) return json({ error: 'A valid phone number is required for a Paga account' }, 400)

    const reference = `RDA${user.id.replace(/-/g, '')}`
    const { firstName, lastName } = splitFullName(profile.full_name)

    const response = await fetch(`${ASPFIY_BASE_URL}/reserve-paga/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secretKey}` },
      body: JSON.stringify({
        email: profile.email || user.email || `user${user.id.substring(0, 8)}@ramadandata.app`,
        reference,
        firstName,
        lastName,
        phone,
        webhookUrl: `${supabaseUrl}/functions/v1/aspfiy-webhook`,
      }),
    })

    const responseText = await response.text()
    console.log('Aspfiy reserve-paga response:', response.status, responseText.substring(0, 1000))

    let result: unknown
    try {
      result = JSON.parse(responseText)
    } catch {
      return json({ error: 'Invalid response from payment provider' }, 502)
    }

    const account = findReservedAccount(result)
    if (!account) {
      const message = (result as { message?: string })?.message
      return json({ error: message || 'Paga account could not be created. Please try again later.' }, response.ok ? 502 : 400)
    }

    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        paga_account_number: account.accountNumber,
        paga_account_name: account.accountName || profile.full_name,
        paga_account_bank: account.bankName || 'Paga',
        paga_account_reference: reference,
      })
      .eq('user_id', user.id)
    if (updateError) {
      console.error('Failed to save Paga account:', updateError)
      return json({ error: 'Failed to save Paga account' }, 500)
    }

    return json({
      success: true,
      data: {
        account_number: account.accountNumber,
        account_name: account.accountName || profile.full_name,
        bank_name: account.bankName || 'Paga',
      },
    })
  } catch (error) {
    console.error('create-paga-account error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
