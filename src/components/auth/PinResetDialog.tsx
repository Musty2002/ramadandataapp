import { useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { saveTransactionPin } from '@/lib/transactionPin';

interface PinResetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The account's email; the 6-digit code is sent here. */
  email: string;
  onComplete?: () => void;
}

type Step = 'send' | 'otp' | 'newPin';

async function callOtpFunction(name: string, body: Record<string, unknown>) {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

const digitsOnly = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

/** Forgot PIN: email code, then a new 4-digit PIN — the same steps as password reset. */
export function PinResetDialog({ open, onOpenChange, email, onComplete }: PinResetDialogProps) {
  const [step, setStep] = useState<Step>('send');
  const [otpCode, setOtpCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setStep('send');
      setOtpCode('');
      setNewPin('');
      setConfirmPin('');
      setLoading(false);
    }
  }, [open]);

  const fail = (title: string, error: unknown) =>
    toast({
      variant: 'destructive',
      title,
      description: error instanceof Error ? error.message : 'Please try again.',
    });

  const sendCode = async () => {
    setLoading(true);
    try {
      await callOtpFunction('send-password-otp', { email, purpose: 'pin' });
      setOtpCode('');
      setStep('otp');
      toast({ title: 'Code Sent', description: 'Check your email for the 6-digit code.' });
    } catch (error) {
      fail('Error', error);
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) return;
    setLoading(true);
    try {
      await callOtpFunction('verify-password-otp', { email, otp: otpCode, purpose: 'pin' });
      setStep('newPin');
      toast({ title: 'Verified', description: 'Please choose your new PIN.' });
    } catch (error) {
      fail('Verification Failed', error);
    } finally {
      setLoading(false);
    }
  };

  const savePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length !== 4) {
      toast({ variant: 'destructive', title: 'Invalid PIN', description: 'PIN must be 4 digits.' });
      return;
    }
    if (newPin !== confirmPin) {
      toast({ variant: 'destructive', title: 'PIN Mismatch', description: 'PINs do not match.' });
      return;
    }
    setLoading(true);
    try {
      await saveTransactionPin(newPin);
      toast({ title: 'PIN Updated', description: 'Your PIN has been changed successfully.' });
      onOpenChange(false);
      onComplete?.();
    } catch (error) {
      fail('Error', error);
    } finally {
      setLoading(false);
    }
  };

  const descriptions: Record<Step, string> = {
    send: 'A 6-digit code will be sent to your email',
    otp: 'Enter the 6-digit code sent to your email',
    newPin: 'Create your new 4-digit PIN',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs sm:max-w-sm">
        <DialogHeader className="text-center">
          <DialogTitle className="text-center">Reset PIN</DialogTitle>
          <DialogDescription className="text-center">{descriptions[step]}</DialogDescription>
        </DialogHeader>

        {step !== 'newPin' && (
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3">
              <Mail className="w-8 h-8 text-primary" />
            </div>
            <p className="text-sm text-muted-foreground break-words">
              {step === 'send' ? 'The code will be sent to ' : 'A 6-digit code was sent to '}
              <strong>{email}</strong>
            </p>
          </div>
        )}

        {step === 'send' && (
          <div className="space-y-3">
            <Button className="w-full" onClick={sendCode} disabled={loading || !email}>
              {loading ? 'Sending...' : 'Send Code'}
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          </div>
        )}

        {step === 'otp' && (
          <form onSubmit={verifyCode} className="space-y-4">
            <div>
              <Label htmlFor="pinResetCode">Enter Code</Label>
              <Input
                id="pinResetCode"
                type="text"
                placeholder="000000"
                inputMode="tel"
                autoComplete="one-time-code"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(digitsOnly(e.target.value, 6))}
                className="mt-2 text-center text-2xl tracking-widest font-mono"
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading || otpCode.length !== 6}>
              {loading ? 'Verifying...' : 'Verify Code'}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={sendCode} disabled={loading}>
              Resend Code
            </Button>
          </form>
        )}

        {step === 'newPin' && (
          <form onSubmit={savePin} className="space-y-4">
            <div>
              <Label htmlFor="newPin">New PIN</Label>
              <Input
                id="newPin"
                type="password"
                placeholder="••••"
                inputMode="tel"
                autoComplete="off"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(digitsOnly(e.target.value, 4))}
                className="mt-2 text-center text-2xl tracking-widest font-mono"
              />
            </div>
            <div>
              <Label htmlFor="confirmNewPin">Confirm PIN</Label>
              <Input
                id="confirmNewPin"
                type="password"
                placeholder="••••"
                inputMode="tel"
                autoComplete="off"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(digitsOnly(e.target.value, 4))}
                className="mt-2 text-center text-2xl tracking-widest font-mono"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={loading || newPin.length !== 4 || confirmPin.length !== 4}
            >
              {loading ? 'Saving...' : 'Save New PIN'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
