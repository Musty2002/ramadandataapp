import { describe, expect, test } from 'bun:test'
import { confirmationUrl, isValidReferenceToken, signReference, tokenFromUrl } from './webhook-token'

const secret = 'test-secret'

describe('delivery confirmation token', () => {
  test('the address handed to the provider is accepted for that purchase', async () => {
    const url = await confirmationUrl('https://x.example', secret, 'DATA-1-ABC')
    expect(await isValidReferenceToken(secret, 'DATA-1-ABC', tokenFromUrl(url))).toBe(true)
  })

  test('a token for one purchase is refused for another', async () => {
    const token = await signReference(secret, 'DATA-1-ABC')
    expect(await isValidReferenceToken(secret, 'DATA-2-XYZ', token)).toBe(false)
  })

  test('calls with no token, a wrong token or no secret are refused', async () => {
    expect(await isValidReferenceToken(secret, 'DATA-1-ABC', tokenFromUrl('https://x.example/functions/v1/data-webhook'))).toBe(false)
    expect(await isValidReferenceToken(secret, 'DATA-1-ABC', 'deadbeef')).toBe(false)
    expect(await isValidReferenceToken('', 'DATA-1-ABC', await signReference(secret, 'DATA-1-ABC'))).toBe(false)
    expect(await isValidReferenceToken(secret, undefined, 'abc')).toBe(false)
  })

  test('reads the token from the path or the query', () => {
    expect(tokenFromUrl('https://x.example/functions/v1/data-webhook/abc123')).toBe('abc123')
    expect(tokenFromUrl('https://x.example/data-webhook/abc123')).toBe('abc123')
    expect(tokenFromUrl('https://x.example/functions/v1/data-webhook?t=q1')).toBe('q1')
  })
})
