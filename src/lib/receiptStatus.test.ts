import { describe, expect, it } from 'vitest';
import { receiptStatusView } from './receiptStatus';

describe('receipt status', () => {
  it('shows success only for a completed transaction', () => {
    expect(receiptStatusView('completed').title).toBe('Transaction Successful');
    expect(receiptStatusView('completed').label).toBe('Completed');
  });
  it('shows a failed transaction as failed', () => {
    const view = receiptStatusView('failed');
    expect(view.status).toBe('failed');
    expect(view.title).toBe('Transaction Failed');
  });
  it('shows a pending transaction as processing', () => {
    expect(receiptStatusView('pending').title).toBe('Transaction Processing');
  });
  it('never shows success when the status is missing or unknown', () => {
    expect(receiptStatusView(undefined).status).toBe('pending');
    expect(receiptStatusView('').status).toBe('pending');
    expect(receiptStatusView('something-else').status).toBe('pending');
  });
});
