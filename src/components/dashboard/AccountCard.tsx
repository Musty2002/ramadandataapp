import { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, Copy, Plus, History, Loader2 } from 'lucide-react';
import { BankBadge } from '@/components/dashboard/BankBadge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

export function AccountCard() {
  const { profile, wallet, user, refreshProfile } = useAuth();
  const [showBalance, setShowBalance] = useState(true);
  const [liveBalance, setLiveBalance] = useState<number>(wallet?.balance || 0);
  const [liveCashback, setLiveCashback] = useState<number>(Number(wallet?.cashback_balance) || 0);
  const [redeeming, setRedeeming] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [retryScheduled, setRetryScheduled] = useState(false);
  const retryCountRef = useRef(0);
  const retryTimeoutRef = useRef<number | null>(null);
  const maxRetries = 3;
  const [creatingPaga, setCreatingPaga] = useState(false);
  const pagaTriedRef = useRef(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Sync live balance with wallet prop
  useEffect(() => {
    if (wallet?.balance !== undefined) {
      setLiveBalance(wallet.balance);
    }
    if (wallet?.cashback_balance !== undefined) {
      setLiveCashback(Number(wallet.cashback_balance) || 0);
    }
  }, [wallet?.balance, wallet?.cashback_balance]);

  // Clear scheduled retries on unmount
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        window.clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
    };
  }, []);

  // Auto-create virtual account if not exists
  useEffect(() => {
    if (!user?.id || !profile) return;

    if (!profile.virtual_account_number && !creatingAccount && !retryScheduled && retryCountRef.current < maxRetries) {
      createVirtualAccount();
    }
  }, [user?.id, profile?.id, profile?.virtual_account_number, creatingAccount, retryScheduled]);

  // Request the alternate Paga account once per visit; the user can tap the row to try again
  const createPagaAccount = async () => {
    if (creatingPaga) return;
    setCreatingPaga(true);
    try {
      const response = await supabase.functions.invoke('create-paga-account');
      if (!response.error && response.data?.success) {
        await refreshProfile();
      }
    } catch (err) {
      console.error('Error creating Paga account:', err);
    } finally {
      setCreatingPaga(false);
    }
  };

  useEffect(() => {
    if (!user?.id || !profile || profile.paga_account_number || pagaTriedRef.current) return;
    pagaTriedRef.current = true;
    createPagaAccount();
  }, [user?.id, profile?.id, profile?.paga_account_number]);

  const createVirtualAccount = async () => {
    if (creatingAccount) return;

    // Cancel any scheduled retry
    if (retryTimeoutRef.current) {
      window.clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }

    setRetryScheduled(false);
    setCreatingAccount(true);
    retryCountRef.current += 1;

    try {
      const response = await supabase.functions.invoke('create-virtual-account');

      if (response.error || response.data?.error) {
        const message = response.error?.message || response.data?.error || 'Failed to create virtual account';
        console.error('Virtual account creation failed:', message);

        if (retryCountRef.current < maxRetries) {
          const backoffMs = 5000 * retryCountRef.current; // 5s, 10s, 15s
          setCreatingAccount(false);
          setRetryScheduled(true);

          retryTimeoutRef.current = window.setTimeout(() => {
            setRetryScheduled(false);
            createVirtualAccount();
          }, backoffMs);
        } else {
          toast({
            variant: 'destructive',
            title: 'Account Setup Failed',
            description: 'The PalmPay account could not be created right now. The Paga account can be used to add money meanwhile.',
          });
          setCreatingAccount(false);
          setRetryScheduled(false);
        }

        return;
      }

      // Success - refresh profile to get new account details
      await refreshProfile();
      retryCountRef.current = 0;
      setCreatingAccount(false);
      setRetryScheduled(false);
    } catch (err) {
      console.error('Error creating virtual account:', err);

      if (retryCountRef.current < maxRetries) {
        const backoffMs = 5000 * retryCountRef.current;
        setCreatingAccount(false);
        setRetryScheduled(true);

        retryTimeoutRef.current = window.setTimeout(() => {
          setRetryScheduled(false);
          createVirtualAccount();
        }, backoffMs);
      } else {
        setCreatingAccount(false);
        setRetryScheduled(false);
      }
    }
  };

  // Subscribe to realtime wallet updates with error handling
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('wallet-balance')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'wallets',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          if (payload.new && payload.new.balance !== undefined) {
            const nextBalance = Number((payload.new as any).balance);
            if (Number.isFinite(nextBalance)) setLiveBalance(nextBalance);
          }
          if (payload.new && (payload.new as any).cashback_balance !== undefined) {
            const nextCashback = Number((payload.new as any).cashback_balance);
            if (Number.isFinite(nextCashback)) setLiveCashback(nextCashback);
          }
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          console.log('[AccountCard] Wallet realtime subscription active');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('[AccountCard] Wallet subscription error:', err);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Subscribe to profile updates (for virtual account creation) with error handling
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('profile-updates')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          refreshProfile?.();
        }
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          console.log('[AccountCard] Profile realtime subscription active');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('[AccountCard] Profile subscription error:', err);
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, refreshProfile]);

  const copyAccountNumber = (accountNumber?: string | null) => {
    if (accountNumber) {
      navigator.clipboard.writeText(accountNumber);
      toast({
        title: 'Copied!',
        description: 'Account number copied to clipboard',
      });
    }
  };

  // Cashback is earned on data purchases; tapping it moves the whole amount into the wallet.
  const redeemCashback = async () => {
    if (redeeming) return;
    if (liveCashback <= 0) {
      toast({ title: 'No cashback yet', description: 'Buy data to earn cashback.' });
      return;
    }
    setRedeeming(true);
    const { data, error } = await supabase.rpc('redeem_cashback');
    setRedeeming(false);
    if (error) {
      toast({
        variant: 'destructive',
        title: 'Could not move cashback',
        description: error.message.includes('NO_CASHBACK') ? 'There is no cashback to move.' : 'Please try again.',
      });
      return;
    }
    const moved = Number(data) || 0;
    setLiveCashback(0);
    setLiveBalance((b) => b + moved);
    toast({ title: 'Cashback moved', description: `${formatBalance(moved)} added to your wallet.` });
  };

  const formatBalance = (balance: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 2,
    }).format(balance);
  };

  const hasVirtualAccount = !!profile?.virtual_account_number;
  const isLoading = !hasVirtualAccount && (creatingAccount || retryScheduled);
  const displayName = profile?.full_name || 'User';
  const hasPagaAccount = !!profile?.paga_account_number;
  const rowClass =
    'flex items-center gap-3 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/10 px-3 py-2.5';

  return (
    <div className="bg-wallet-card rounded-3xl p-4 sm:p-5 text-primary-foreground mx-4">
      {/* Greeting & Name */}
      <div className="mb-3">
        <p className="text-sm opacity-80">Hello,</p>
        <h2 className="text-lg sm:text-xl font-bold truncate">{displayName}</h2>
      </div>

      {/* Balance Section */}
      <div className="mb-4 flex items-stretch gap-3">
        <div className="min-w-0">
          <p className="text-xs opacity-75 mb-0.5">Available Balance</p>
          <div className="flex items-center gap-1">
            <span className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {showBalance ? formatBalance(liveBalance) : '₦ ****'}
            </span>
            <button
              onClick={() => setShowBalance(!showBalance)}
              className="p-1.5 hover:bg-primary-foreground/10 rounded-full transition-colors"
              aria-label={showBalance ? 'Hide balance' : 'Show balance'}
            >
              {showBalance ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </div>
        <span className="w-px bg-primary-foreground/25 flex-shrink-0" aria-hidden="true" />
        <button
          type="button"
          onClick={redeemCashback}
          disabled={redeeming}
          className="min-w-0 text-left rounded-xl -my-1 py-1 px-1 hover:bg-primary-foreground/10 transition-colors"
          aria-label={liveCashback > 0 ? 'Cashback balance, tap to move to wallet' : 'Cashback balance'}
        >
          <p className="text-xs opacity-75 mb-0.5">Cashback Balance</p>
          <span className="flex items-center gap-1.5 text-lg sm:text-xl font-bold tracking-tight">
            {showBalance ? formatBalance(liveCashback) : '₦ ****'}
            {redeeming && <Loader2 className="w-4 h-4 animate-spin" />}
          </span>
          {liveCashback > 0 && <p className="text-[10px] opacity-75 leading-tight">Tap to move to wallet</p>}
        </button>
      </div>

      {/* Bank accounts */}
      <div className="space-y-2 mb-4">
        <div className={rowClass}>
          <BankBadge bank={profile?.virtual_account_bank || 'PalmPay'} />
          <span className="h-8 w-px bg-primary-foreground/25" />
          {isLoading ? (
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold">Setting up your account...</p>
                <p className="text-xs opacity-75 truncate">Creating virtual bank account</p>
              </div>
            </div>
          ) : hasVirtualAccount ? (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{profile.virtual_account_bank}</p>
                <p className="text-sm opacity-85 tracking-wide truncate">{profile.virtual_account_number}</p>
              </div>
              <button
                onClick={() => copyAccountNumber(profile.virtual_account_number)}
                className="p-2 hover:bg-primary-foreground/10 rounded-full transition-colors flex-shrink-0"
                aria-label={`Copy ${profile.virtual_account_bank} account number`}
              >
                <Copy className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">Account setup failed</p>
              <button
                onClick={() => { retryCountRef.current = 0; createVirtualAccount(); }}
                className="text-xs underline opacity-85"
              >
                Tap to retry
              </button>
            </div>
          )}
        </div>

        <div className={rowClass}>
          <BankBadge bank="Paga" />
          <span className="h-8 w-px bg-primary-foreground/25" />
          {hasPagaAccount ? (
            <>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{profile.paga_account_bank || 'Paga'}</p>
                <p className="text-sm opacity-85 tracking-wide truncate">{profile.paga_account_number}</p>
              </div>
              <button
                onClick={() => copyAccountNumber(profile.paga_account_number)}
                className="p-2 hover:bg-primary-foreground/10 rounded-full transition-colors flex-shrink-0"
                aria-label="Copy Paga account number"
              >
                <Copy className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              onClick={createPagaAccount}
              disabled={creatingPaga}
              className="flex-1 min-w-0 text-left flex items-center gap-2"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold">Paga</p>
                <p className="text-sm opacity-75 truncate">
                  {creatingPaga ? 'Getting account number...' : 'Account number pending'}
                </p>
              </div>
              {creatingPaga ? (
                <Loader2 className="w-4 h-4 animate-spin flex-shrink-0 mr-2" />
              ) : (
                <Copy className="w-4 h-4 opacity-40 flex-shrink-0 mr-2" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        <Button
          variant="secondary"
          className="flex-1 h-11 rounded-2xl bg-primary-foreground/15 hover:bg-primary-foreground/25 text-primary-foreground border-0 font-semibold"
          onClick={() => navigate('/add-money')}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add Money
        </Button>
        <Button
          variant="secondary"
          className="flex-1 h-11 rounded-2xl bg-primary-foreground/15 hover:bg-primary-foreground/25 text-primary-foreground border-0 font-semibold"
          onClick={() => navigate('/history')}
        >
          <History className="w-4 h-4 mr-1.5" />
          History
        </Button>
      </div>
    </div>
  );
}
