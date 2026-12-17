import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Landmark, Loader2 } from 'lucide-react';

interface Counts { total: number; with_paga: number; missing: number }

/** Admin view of how many users have a Paga account, with a button to create the missing ones. */
export function PagaAccounts() {
  const { toast } = useToast();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [running, setRunning] = useState(false);
  const timerRef = useRef<number | null>(null);

  const loadCounts = async () => {
    const { data, error } = await supabase.functions.invoke('sync-paga-accounts', { body: { action: 'status' } });
    if (!error && data?.success) setCounts({ total: data.total, with_paga: data.with_paga, missing: data.missing });
  };

  useEffect(() => {
    loadCounts();
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const start = async () => {
    setRunning(true);
    const { data, error } = await supabase.functions.invoke('sync-paga-accounts', { body: { action: 'run' } });
    if (error || !data?.success) {
      setRunning(false);
      toast({ variant: 'destructive', title: 'Could not start', description: data?.error || error?.message || 'Please try again.' });
      return;
    }
    toast({
      title: 'Creating Paga accounts',
      description: data.continues ? 'This continues in the background. The count below updates as it goes.' : `${data.created} created.`,
    });
    await loadCounts();
    if (!data.continues) {
      setRunning(false);
      return;
    }
    // Refresh the count for two minutes while the rest are created in the background
    let ticks = 0;
    timerRef.current = window.setInterval(() => {
      ticks += 1;
      loadCounts();
      if (ticks >= 12 && timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
        setRunning(false);
      }
    }, 10000);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Landmark className="h-5 w-5" />Paga Accounts</CardTitle>
        <CardDescription>Every user gets a Paga account automatically when they sign up</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm">
          {counts
            ? `${counts.with_paga} of ${counts.total} users have a Paga account. ${counts.missing} without one.`
            : 'Loading…'}
        </p>
        <Button onClick={start} disabled={running || !counts || counts.missing === 0}>
          {running && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create missing accounts
        </Button>
        <p className="text-xs text-muted-foreground">
          Blocked users and users without a valid phone number are skipped.
        </p>
      </CardContent>
    </Card>
  );
}
