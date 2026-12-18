import { getTransactionRecipient } from '@/lib/transactionRecipient';
import { useEffect, useState, useCallback, useRef } from 'react';
import { MobileLayout } from '@/components/layout/MobileLayout';
import { ArrowUpRight, ArrowDownLeft, Filter } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Transaction, TransactionCategory } from '@/types/database';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { TransactionReceipt } from '@/components/TransactionReceipt';

function cacheKey(userId: string) {
  return `history_transactions_v1:${userId}`;
}

function readCache(userId: string): Transaction[] {
  try {
    const raw = localStorage.getItem(cacheKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Transaction[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCache(userId: string, txs: Transaction[]) {
  try {
    // keep the cache bounded
    localStorage.setItem(cacheKey(userId), JSON.stringify(txs.slice(0, 200)));
  } catch {
    // ignore
  }
}

const categoryFilters: { label: string; value: TransactionCategory | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Data', value: 'data' },
  { label: 'Airtime', value: 'airtime' },
  { label: 'Bills', value: 'electricity' },
  { label: 'Transfer', value: 'transfer' },
  { label: 'Deposit', value: 'deposit' },
  { label: 'Referral', value: 'referral_bonus' },
];

export default function History() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TransactionCategory | 'all'>('all');
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);

  // Hydrate from cache to prevent empty/skeleton UI after background reload
  useEffect(() => {
    if (!user?.id) return;
    const cached = readCache(user.id);
    if (cached.length) {
      setTransactions(cached);
      setLoading(false);
    }
  }, [user?.id]);

  // Read through a ref so a refreshed list or session does not start the fetch again
  const hasTransactionsRef = useRef(false);
  hasTransactionsRef.current = transactions.length > 0;

  const fetchTransactions = useCallback(async () => {
    if (!user?.id) return;
    if (!hasTransactionsRef.current) setLoading(true);
    let query = supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (filter !== 'all') {
      query = query.eq('category', filter);
    }

    try {
      const { data, error } = await query;
      if (error) throw error;
      if (data) {
        const normalized = (data as any[]).map((row) => ({
          ...row,
          amount: Number(row.amount),
        }));
        const next = normalized as Transaction[];
        setTransactions(next);
        writeCache(user.id, next);
      }
    } catch (err) {
      // Keep existing transactions if we fail to refresh (offline/resume).
      console.error('[History] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, filter]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  // Realtime subscription for new/updated transactions
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('history-transactions')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const newTx = {
            ...(payload.new as any),
            amount: Number((payload.new as any).amount),
          } as Transaction;
          // Prepend if matches current filter or filter is 'all'
          if (filter === 'all' || newTx.category === filter) {
            setTransactions((prev) => [newTx, ...prev]);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const updated = {
            ...(payload.new as any),
            amount: Number((payload.new as any).amount),
          } as Transaction;
          setTransactions((prev) =>
            prev.map((tx) => (tx.id === updated.id ? updated : tx))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, filter]);

  const getCategoryLabel = (category: string) => {
    const labels: Record<string, string> = {
      deposit: 'Wallet Top Up',
      airtime: 'Airtime Purchase',
      data: 'Data Purchase',
      electricity: 'Electricity Bill',
      tv: 'TV Subscription',
      transfer: 'Transfer',
      referral_bonus: 'Referral Bonus',
      cashback: 'Cashback',
    };
    return labels[category] || category;
  };

  const formatAmount = (amount: number, type: string) => {
    const formatted = new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
    }).format(amount);
    return type === 'credit' ? `+${formatted}` : `-${formatted}`;
  };

  const groupTransactionsByDate = (txs: Transaction[]) => {
    const groups: Record<string, Transaction[]> = {};
    txs.forEach((tx) => {
      const date = format(new Date(tx.created_at), 'MMM d, yyyy');
      if (!groups[date]) {
        groups[date] = [];
      }
      groups[date].push(tx);
    });
    return groups;
  };

  const groupedTransactions = groupTransactionsByDate(transactions);

  return (
    <MobileLayout>
      <div className="safe-area-top px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold text-foreground">Transaction History</h1>
          <Button variant="outline" size="icon" className="h-9 w-9">
            <Filter className="w-4 h-4" />
          </Button>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-4 -mx-4 px-4 no-scrollbar">
          {categoryFilters.map(({ label, value }) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                filter === value
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-foreground border border-border'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="animate-pulse space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-16 bg-muted rounded-lg" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <p>No transactions found</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedTransactions).map(([date, txs]) => (
              <div key={date}>
                <p className="text-xs font-medium text-muted-foreground mb-2">{date}</p>
                <div className="space-y-2">
                  {txs.map((tx) => (
                    <button
                      type="button"
                      key={tx.id}
                      onClick={() => setReceiptTx(tx)}
                      className="w-full text-left bg-card rounded-xl p-4 flex items-center gap-3 shadow-sm active:scale-[0.99] transition-transform"
                    >
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          tx.type === 'credit'
                            ? 'bg-green-100 text-green-600'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {tx.type === 'credit' ? (
                          <ArrowDownLeft className="w-5 h-5" />
                        ) : (
                          <ArrowUpRight className="w-5 h-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {getCategoryLabel(tx.category)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(tx.created_at), 'h:mm a')}
                        </p>
                        {/* Show fee breakdown for deposits */}
                        {tx.category === 'deposit' && tx.metadata && (tx.metadata as any).raw?.settlement_fee && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Paid: ₦{Number((tx.metadata as any).raw.amount_paid).toLocaleString()} • Fee: ₦{Number((tx.metadata as any).raw.settlement_fee).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-sm font-semibold ${
                            tx.type === 'credit' ? 'text-green-600' : 'text-red-600'
                          }`}
                        >
                          {formatAmount(tx.amount, tx.type)}
                        </span>
                        <p className={`text-xs ${
                          tx.status === 'completed' ? 'text-green-600' : 
                          tx.status === 'failed' ? 'text-red-600' : 'text-yellow-600'
                        }`}>
                          {tx.status}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {receiptTx && (() => {
        const m = (receiptTx.metadata || {}) as Record<string, any>;
        const typeMap: Record<string, 'airtime' | 'data' | 'electricity' | 'tv' | 'exam'> = {
          airtime: 'airtime', data: 'data', electricity: 'electricity', tv: 'tv', cable: 'tv', exam: 'exam',
        };
        return (
          <TransactionReceipt
            open={!!receiptTx}
            onClose={() => setReceiptTx(null)}
            transaction={{
              id: receiptTx.reference || receiptTx.id,
              date: new Date(receiptTx.created_at),
              phoneNumber: getTransactionRecipient(receiptTx.metadata),
              network: m.network || m.disco || m.provider_code || '',
              amount: Number(receiptTx.amount),
              type: typeMap[receiptTx.category] || 'data',
              dataPlan: m.plan_name || m.display_name || undefined,
              description: receiptTx.description,
              status: receiptTx.status,
            }}
          />
        );
      })()}
    </MobileLayout>
  );
}