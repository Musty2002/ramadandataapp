// Follow-up work after a wallet has been credited from a bank transfer:
// in-app notification, push alert and the referral bonus trigger.
// Nothing here may fail the deposit itself.

interface DepositEffectInput {
  userId: string
  amount: number
  newBalance: number
  reference: string
}

// deno-lint-ignore no-explicit-any
export async function runDepositEffects(supabase: any, input: DepositEffectInput): Promise<void> {
  const { userId, amount, newBalance, reference } = input
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  try {
    await supabase.from('notifications').insert({
      user_id: userId,
      title: 'Deposit Successful',
      message: `Your wallet has been credited with ₦${amount.toLocaleString()}`,
      type: 'success',
    })
  } catch (error) {
    console.error('Deposit notification error (non-fatal):', error)
  }

  try {
    const { data: pushTokens } = await supabase.from('push_subscriptions').select('endpoint').eq('user_id', userId)
    for (const tokenRecord of pushTokens ?? []) {
      try {
        const pushResponse = await fetch(`${supabaseUrl}/functions/v1/send-push-notification`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${serviceKey}` },
          body: JSON.stringify({
            token: tokenRecord.endpoint,
            title: '💰 Credit Alert!',
            body: `₦${amount.toLocaleString()} has been credited to your wallet. New balance: ₦${newBalance.toLocaleString()}`,
            data: { type: 'credit', amount: String(amount), new_balance: String(newBalance), transaction_reference: reference },
          }),
        })
        const pushResult = await pushResponse.json()
        if (pushResult.errorCode === 'UNREGISTERED') {
          await supabase.from('push_subscriptions').delete().eq('endpoint', tokenRecord.endpoint)
        }
      } catch (pushError) {
        console.error('Push notification error (non-fatal):', pushError)
      }
    }
  } catch (error) {
    console.error('Push lookup error (non-fatal):', error)
  }

  try {
    await triggerReferralBonus(supabase, userId, amount)
  } catch (error) {
    console.error('Referral processing error (non-fatal):', error)
  }
}

// deno-lint-ignore no-explicit-any
async function triggerReferralBonus(supabase: any, userId: string, amount: number): Promise<void> {
  const { data: settings } = await supabase
    .from('referral_settings')
    .select('min_funding_amount, referrer_bonus, is_enabled, requires_approval')
    .limit(1)
    .single()
  if (!settings?.is_enabled) return

  const { data: profile } = await supabase.from('profiles').select('id, referred_by').eq('user_id', userId).single()
  if (!profile?.referred_by) return

  const { data: referral } = await supabase
    .from('referrals')
    .select('id, funding_triggered_at')
    .eq('referee_id', profile.id)
    .maybeSingle()
  if (!referral || referral.funding_triggered_at || amount < Number(settings.min_funding_amount)) return

  // Claim the referral only if nobody has triggered it yet
  const { data: claimed } = await supabase
    .from('referrals')
    .update({
      funding_amount: amount,
      funding_triggered_at: new Date().toISOString(),
      status: 'completed',
      referrer_bonus: settings.referrer_bonus,
    })
    .eq('id', referral.id)
    .is('funding_triggered_at', null)
    .select('id')
  if (!claimed?.length || settings.requires_approval) return

  const { data: referrer } = await supabase.from('profiles').select('user_id').eq('id', profile.referred_by).single()
  if (!referrer) return

  const { data: credited, error } = await supabase.rpc('credit_wallet_deposit', {
    p_user_id: referrer.user_id,
    p_amount: Number(settings.referrer_bonus),
    p_reference: `REF-BONUS-${referral.id}`,
    p_description: 'Referral bonus',
    p_metadata: { source: 'referral', referral_id: referral.id },
  })
  if (error || credited === null) return

  await supabase.from('transactions').update({ category: 'referral_bonus' }).eq('reference', `REF-BONUS-${referral.id}`)
  await supabase.from('referrals').update({ status: 'bonus_paid', bonus_paid_at: new Date().toISOString() }).eq('id', referral.id)
  await supabase.from('notifications').insert({
    user_id: referrer.user_id,
    title: 'Referral Bonus Received! 🎉',
    message: `You've earned ₦${settings.referrer_bonus} from your referral!`,
    type: 'success',
  })
}
