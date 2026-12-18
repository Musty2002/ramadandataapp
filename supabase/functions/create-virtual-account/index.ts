import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { ensurePalmpayAccount, PALMPAY_PROFILE_COLUMNS, type PalmpayProfile } from '../_shared/palmpay-account.ts'

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!token) return json({ error: 'No authorization header' }, 401)
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) return json({ error: 'Invalid token' }, 401)

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select(PALMPAY_PROFILE_COLUMNS)
      .eq('user_id', user.id)
      .single()
    if (profileError || !profile) return json({ error: 'Profile not found' }, 404)

    const result = await ensurePalmpayAccount(supabase, profile as unknown as PalmpayProfile)
    if (result.ok === false) return json({ error: result.error, code: result.code }, result.status)
    return json({
      success: true,
      message: result.created ? 'Virtual account created successfully' : 'Virtual account already exists',
      data: result.account,
    })
  } catch (error) {
    console.error('create-virtual-account error:', error)
    return json({ error: 'Internal server error' }, 500)
  }
})
