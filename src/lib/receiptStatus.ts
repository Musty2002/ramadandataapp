export type ReceiptStatus = 'completed' | 'pending' | 'failed';

export interface ReceiptStatusView {
  status: ReceiptStatus;
  title: string;
  label: string;
  note: string | null;
}

/**
 * What a receipt says about a transaction. Only a transaction recorded as completed is shown as
 * successful; anything unknown is shown as still processing, never as a success.
 */
export function receiptStatusView(raw: string | null | undefined): ReceiptStatusView {
  const value = (raw || '').toLowerCase().trim();
  if (value === 'completed' || value === 'success' || value === 'successful') {
    return { status: 'completed', title: 'Transaction Successful', label: 'Completed', note: null };
  }
  if (value === 'failed' || value === 'fail' || value === 'error' || value === 'reversed' || value === 'refunded') {
    return {
      status: 'failed',
      title: 'Transaction Failed',
      label: 'Failed',
      note: 'This transaction did not go through.',
    };
  }
  return {
    status: 'pending',
    title: 'Transaction Processing',
    label: 'Pending',
    note: 'This transaction is still being processed. The status updates in History once it is confirmed.',
  };
}
