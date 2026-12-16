// The 4-digit PIN lives on the phone only, as a salted hash.
const TRANSACTION_PIN_HASH_KEY = 'transaction_pin_hash';

async function hashPin(pin: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(pin + 'rds_data_salt_2024');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function saveTransactionPin(pin: string): Promise<void> {
  localStorage.setItem(TRANSACTION_PIN_HASH_KEY, await hashPin(pin));
}

export async function verifyTransactionPin(pin: string): Promise<boolean> {
  const storedHash = localStorage.getItem(TRANSACTION_PIN_HASH_KEY);
  if (!storedHash) return false;
  const inputHash = await hashPin(pin);
  return storedHash === inputHash;
}

export function isTransactionPinSetup(): boolean {
  return !!localStorage.getItem(TRANSACTION_PIN_HASH_KEY);
}

export function clearTransactionPin(): void {
  localStorage.removeItem(TRANSACTION_PIN_HASH_KEY);
}
