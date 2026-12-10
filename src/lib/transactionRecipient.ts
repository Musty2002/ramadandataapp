/** The phone, meter, smartcard or ID number a purchase was sent to; empty for deposits and bonuses. */
export function getTransactionRecipient(metadata: unknown): string {
  const m = (metadata || {}) as Record<string, unknown>;
  const value =
    m.phone_number || m.phone || m.meter_number || m.smartcard_number || m.smart_card_number || m.id_number_masked;
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}
