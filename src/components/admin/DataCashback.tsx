import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Gift, Loader2 } from 'lucide-react';

/** Admin setting: how much cashback a user earns for each gigabyte of data bought. */
export function DataCashback() {
  const { toast } = useToast();
  const [id, setId] = useState<string | null>(null);
  const [rate, setRate] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from('referral_settings')
      .select('id, cashback_per_gb')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setId(data.id);
          setRate(String(data.cashback_per_gb ?? 0));
        }
      });
  }, []);

  const save = async () => {
    const value = Number(rate);
    if (!id || rate.trim() === '' || !Number.isFinite(value) || value < 0) {
      toast({ variant: 'destructive', title: 'Invalid amount', description: 'Enter 0 or more.' });
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('referral_settings')
      .update({ cashback_per_gb: value, updated_at: new Date().toISOString() })
      .eq('id', id);
    setSaving(false);
    toast(
      error
        ? { variant: 'destructive', title: 'Error', description: error.message }
        : { title: 'Saved', description: value > 0 ? `Users now earn ₦${value} per 1GB of data` : 'Data cashback is off' }
    );
  };

  const example = Number(rate) > 0 ? Number(rate) : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Gift className="h-5 w-5" />Data Cashback</CardTitle>
        <CardDescription>Cashback users earn on data purchases only, per gigabyte</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <div className="flex-1 space-y-1">
            <Label htmlFor="cashback-per-gb" className="text-xs text-muted-foreground">Cashback per 1GB (₦)</Label>
            <Input
              id="cashback-per-gb"
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
          </div>
          <Button className="self-end" onClick={save} disabled={saving || !id}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {example > 0
            ? `500MB earns ₦${(example / 2).toFixed(2)}, 1GB earns ₦${example.toFixed(2)}, 10GB earns ₦${(example * 10).toFixed(2)}. Set 0 to turn cashback off.`
            : 'Cashback is off. Enter an amount above 0 to turn it on.'}
        </p>
      </CardContent>
    </Card>
  );
}
