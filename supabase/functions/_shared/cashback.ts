// Cashback on data purchases: a fixed amount per gigabyte, set by the admin.
// Shared by buy-data (instant deliveries) and data-webhook (deliveries confirmed later).

/** Gigabytes in a plan label such as "1.5GB 30 DAYS" or "500MB"; 0 when it names no data size. */
export function gigabytesFromLabel(label: unknown): number {
  if (typeof label !== 'string') return 0
  const match = label.match(/(\d+(?:\.\d+)?)\s*(TB|GB|MB)(?![a-z])/i)
  if (!match) return 0
  const size = Number(match[1])
  if (!Number.isFinite(size) || size <= 0) return 0
  const unit = match[2].toUpperCase()
  if (unit === 'TB') return size * 1000
  if (unit === 'MB') return size / 1000
  return size
}

/** Cashback in naira for a plan, rounded to kobo. */
export function cashbackFor(label: unknown, ratePerGb: unknown): number {
  const rate = Number(ratePerGb)
  if (!Number.isFinite(rate) || rate <= 0) return 0
  return Math.round(gigabytesFromLabel(label) * rate * 100) / 100
}

/** Cashback for the first label that names a data size. */
export function cashbackForPlan(labels: unknown[], ratePerGb: unknown): number {
  for (const label of labels) {
    if (gigabytesFromLabel(label) > 0) return cashbackFor(label, ratePerGb)
  }
  return 0
}

// deno-lint-ignore no-explicit-any
export async function loadCashbackRate(admin: any): Promise<number> {
  try {
    const { data, error } = await admin.from('referral_settings').select('cashback_per_gb').limit(1).maybeSingle()
    if (error) return 0
    const rate = Number(data?.cashback_per_gb)
    return Number.isFinite(rate) && rate > 0 ? rate : 0
  } catch (_e) {
    return 0
  }
}

/** Credits the cashback saved on a completed data purchase, once. Returns the amount credited. */
// deno-lint-ignore no-explicit-any
export async function creditCashback(admin: any, transactionId: string): Promise<number> {
  try {
    const { data, error } = await admin.rpc('credit_data_cashback', { p_transaction_id: transactionId })
    if (error) {
      console.error('Cashback credit failed:', error.message)
      return 0
    }
    const amount = Number(data)
    return Number.isFinite(amount) && amount > 0 ? amount : 0
  } catch (e) {
    console.error('Cashback credit failed:', e)
    return 0
  }
}

export function cashbackNote(amount: number): string {
  return amount > 0 ? ` You earned ₦${amount.toLocaleString('en-NG', { maximumFractionDigits: 2 })} cashback.` : ''
}
