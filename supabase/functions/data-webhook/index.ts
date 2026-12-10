import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { cashbackNote, creditCashback } from '../_shared/cashback.ts'
import { isValidReferenceToken, tokenFromUrl } from '../_shared/webhook-token.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Create admin client for webhook processing
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const body = await req.json()

    // Extract reference and status from webhook payload
    // Albarka format: { "request-id", status, response }
    // iSquare format: { reference, status, message, ... }
    // RGC format: { reference, status, ... }
    const reference = body['request-id'] || body.reference || body.transaction_reference
    const status = body.status?.toLowerCase()
    const message = body.response || body.message || body.description || ''

    if (!reference) {
      console.error('Missing reference in webhook payload')
      return new Response(JSON.stringify({ error: 'Missing reference' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    // Only the provider that was handed this purchase's address may confirm or fail it
    const webhookSecret = Deno.env.get('DATA_WEBHOOK_SECRET')
    if (!webhookSecret) {
      console.error('DATA_WEBHOOK_SECRET is not set; refusing confirmation')
      return new Response(JSON.stringify({ error: 'Not configured' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }
    if (!(await isValidReferenceToken(webhookSecret, String(reference), tokenFromUrl(req.url)))) {
      console.warn('Refused confirmation with a missing or wrong token:', String(reference).slice(0, 60))
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log('Data webhook received:', JSON.stringify(body, null, 2))
    console.log('Processing webhook:', { reference, status, message, provider: body['request-id'] ? 'albarka' : 'other' })

    // Find the transaction by reference
    const { data: transaction, error: txError } = await supabase
      .from('transactions')
      .select('*')
      .eq('reference', reference)
      .maybeSingle()

    if (txError || !transaction) {
      console.error('Transaction not found:', reference, txError)
      return new Response(JSON.stringify({ error: 'Transaction not found' }), { 
        status: 404, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    const baseTxMetadata = transaction.metadata && typeof transaction.metadata === 'object' && !Array.isArray(transaction.metadata)
      ? (transaction.metadata as Record<string, unknown>)
      : {}

    // Already processed?
    if (transaction.status !== 'pending') {
      console.log('Transaction already processed:', transaction.status)
      return new Response(JSON.stringify({ message: 'Already processed' }), { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      })
    }

    const isSuccess = status === 'success' || status === 'successful' || status === 'completed'
    const isFailed = status === 'failed' || status === 'error' || status === 'unsuccessful'

    if (isSuccess) {
      // Update transaction as success, only if it is still pending
      const { data: claimed } = await supabase
        .from('transactions')
        .update({ 
          status: 'completed',
          metadata: {
            ...baseTxMetadata,
            webhook_data: body,
            completed_at: new Date().toISOString()
          }
        })
        .eq('id', transaction.id)
        .eq('status', 'pending')
        .select('id')

      if (!claimed || claimed.length === 0) {
        return new Response(JSON.stringify({ message: 'Already processed' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Data purchases earn their cashback once delivery is confirmed
      const cashbackEarned = await creditCashback(supabase, transaction.id)

      // Send success notification
      const category = transaction.category === 'data' ? 'Data' : 'Airtime'
      await supabase.from('notifications').insert({
        user_id: transaction.user_id,
        title: `${category} Purchase Successful`,
        message: `${transaction.description}.${cashbackNote(cashbackEarned)}`,
        type: 'success'
      })

      console.log('Transaction marked as success:', reference)

    } else if (isFailed) {
      // Update transaction as failed, only if it is still pending (so it is refunded once)
      const { data: claimed } = await supabase
        .from('transactions')
        .update({ 
          status: 'failed',
          metadata: {
            ...baseTxMetadata,
            webhook_data: body,
            failure_reason: message,
            failed_at: new Date().toISOString()
          }
        })
        .eq('id', transaction.id)
        .eq('status', 'pending')
        .select('id')

      if (!claimed || claimed.length === 0) {
        return new Response(JSON.stringify({ message: 'Already processed' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Refund the user's wallet
      const { data: wallet, error: walletError } = await supabase
        .from('wallets')
        .select('balance')
        .eq('user_id', transaction.user_id)
        .maybeSingle()

      if (wallet) {
        const newBalance = Number(wallet.balance) + Number(transaction.amount)
        await supabase
          .from('wallets')
          .update({ balance: newBalance })
          .eq('user_id', transaction.user_id)

        console.log('Wallet refunded:', { userId: transaction.user_id, amount: transaction.amount, newBalance })
      }

      // Send failure notification with refund info
      const category = transaction.category === 'data' ? 'Data' : 'Airtime'
      await supabase.from('notifications').insert({
        user_id: transaction.user_id,
        title: `${category} Purchase Failed`,
        message: `${transaction.description} failed. ₦${Number(transaction.amount).toLocaleString()} has been refunded to your wallet.`,
        type: 'error'
      })

      console.log('Transaction marked as failed and refunded:', reference)
    } else {
      console.log('Unknown status, keeping as pending:', status)
    }

    return new Response(JSON.stringify({ success: true }), { 
      status: 200, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })

  } catch (error) {
    console.error('Data webhook error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), { 
      status: 500, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })
  }
})
