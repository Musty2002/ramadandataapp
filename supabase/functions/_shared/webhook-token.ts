// Delivery confirmations (data-webhook) carry a per-purchase token in their address.
// The token is an HMAC of the purchase reference, so only the provider that was handed
// the address for that purchase can confirm or fail it.

const encoder = new TextEncoder()

export async function signReference(secret: string, reference: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(reference))
  return Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function isValidReferenceToken(
  secret: string | undefined | null,
  reference: unknown,
  token: unknown,
): Promise<boolean> {
  if (!secret || typeof reference !== 'string' || !reference || typeof token !== 'string' || !token) return false
  const expected = await signReference(secret, reference)
  if (expected.length !== token.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i)
  return diff === 0
}

/** Address a provider calls back for one purchase; without a secret the bare address is returned (and will be refused). */
export async function confirmationUrl(baseUrl: string, secret: string | undefined | null, reference: string): Promise<string> {
  const base = `${baseUrl}/functions/v1/data-webhook`
  return secret ? `${base}/${await signReference(secret, reference)}` : base
}

/** Token from the last path segment (…/data-webhook/<token>) or a `t` query parameter. */
export function tokenFromUrl(url: string): string | null {
  const u = new URL(url)
  const query = u.searchParams.get('t')
  if (query) return query
  const parts = u.pathname.split('/').filter(Boolean)
  const i = parts.lastIndexOf('data-webhook')
  return i >= 0 && parts[i + 1] ? parts[i + 1] : null
}
