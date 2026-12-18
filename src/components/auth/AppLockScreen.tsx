import { useState, useCallback, useEffect } from 'react';
import { Delete, Fingerprint, Loader2, LogOut } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useBiometricAuth } from '@/hooks/useBiometricAuth';
import { useToast } from '@/hooks/use-toast';
import { verifyTransactionPin } from '@/components/auth/TransactionPinDialog';
import { PinResetDialog } from '@/components/auth/PinResetDialog';
import defaultAvatar from '@/assets/default-avatar.png';

interface StoredUserCredentials {
  email: string;
  fullName: string;
  avatarUrl?: string;
}

const PIN_LENGTH = 4;
const SUPPORT_URL = `https://wa.me/2347032168097?text=${encodeURIComponent('Hello! I have a question about Ramadan Data App.')}`;

interface AppLockScreenProps {
  storedUser: StoredUserCredentials;
  onUnlock: () => void;
  onLogout: () => void;
}

export function AppLockScreen({ storedUser, onUnlock, onLogout }: AppLockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const [showPinReset, setShowPinReset] = useState(false);

  const { toast } = useToast();

  const {
    isAvailable: biometricAvailable,
    isEnabled: biometricEnabled,
    verifyIdentity,
  } = useBiometricAuth();

  const showBiometricOption = biometricAvailable && biometricEnabled;

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const handleBiometricUnlock = useCallback(async () => {
    setBiometricLoading(true);
    try {
      const verified = await verifyIdentity('Unlock Ramadan Data');
      if (verified) {
        onUnlock();
      } else {
        setError('Biometric verification failed');
        triggerShake();
      }
    } catch {
      setError('Biometric verification failed');
      triggerShake();
    } finally {
      setBiometricLoading(false);
    }
  }, [verifyIdentity, onUnlock]);

  const handleDigit = async (digit: string) => {
    if (loading || pin.length >= PIN_LENGTH) return;
    setError('');
    const newPin = pin + digit;
    setPin(newPin);

    if (newPin.length === PIN_LENGTH) {
      setLoading(true);
      try {
        const isValid = await verifyTransactionPin(newPin);
        if (isValid) {
          onUnlock();
        } else {
          setError('Incorrect PIN');
          triggerShake();
          setPin('');
        }
      } catch {
        setError('Verification failed');
        triggerShake();
        setPin('');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleDelete = () => {
    setError('');
    setPin(prev => prev.slice(0, -1));
  };

  const handleUsePassword = () => {
    toast({
      title: 'Use Password',
      description: 'You will be logged out and can sign in with your email and password.',
    });
    onLogout();
  };

  // Auto-trigger biometric on mount if available
  useEffect(() => {
    if (showBiometricOption) {
      handleBiometricUnlock();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const keyClass =
    'h-full min-h-[60px] w-full rounded-[20px] bg-lock-key text-lock-foreground flex items-center justify-center text-[30px] font-medium ' +
    'transition-all duration-150 active:scale-95 active:bg-lock-key-active disabled:opacity-40';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-lock text-lock-foreground overflow-y-auto"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6">
        {/* Brand, avatar and greeting */}
        <div className="flex flex-col items-center pt-7">
          <p className="text-[13px] font-semibold uppercase tracking-[0.45em] text-lock-foreground/90 pl-[0.45em]">
            Ramadan Data
          </p>

          <div className="mt-6 h-[92px] w-[92px] rounded-full bg-lock-accent p-[3px] shadow-lg shadow-black/40">
            <Avatar className="h-full w-full bg-lock-foreground">
              <AvatarImage src={storedUser.avatarUrl || defaultAvatar} alt={storedUser.fullName} />
              <AvatarFallback className="bg-lock-foreground">
                <img src={defaultAvatar} alt="Default avatar" className="h-full w-full object-cover" />
              </AvatarFallback>
            </Avatar>
          </div>

          <h1 className="mt-5 text-[32px] font-bold leading-tight tracking-tight">Welcome back</h1>
          <p className="mt-1 text-base text-lock-muted">Enter your PIN to unlock</p>

          {/* PIN dots */}
          <div className={`mt-5 flex justify-center gap-6 ${shake ? 'animate-shake' : ''}`} aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
            {Array.from({ length: PIN_LENGTH }).map((_, i) => (
              <div
                key={i}
                className={`h-4 w-4 rounded-full border-2 transition-all duration-200 ${
                  i < pin.length ? 'border-lock-accent bg-lock-accent scale-110' : 'border-lock-foreground bg-transparent'
                }`}
              />
            ))}
          </div>

          {/* Status line */}
          <div className="mt-2 flex h-6 items-center" role="status">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-lock-accent" />
            ) : error ? (
              <p className="text-sm font-medium text-destructive">{error}</p>
            ) : null}
          </div>
        </div>

        {/* Keypad */}
        <div className="mx-auto mt-3 grid w-full max-w-[320px] flex-1 grid-cols-3 grid-rows-4 gap-x-6 gap-y-3" style={{ minHeight: 276, maxHeight: 352 }}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
            <button key={d} type="button" onClick={() => handleDigit(String(d))} disabled={loading} className={keyClass}>
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBiometricUnlock}
            disabled={loading || !showBiometricOption || biometricLoading}
            className={keyClass}
            aria-label="Unlock with fingerprint"
          >
            {biometricLoading ? (
              <Loader2 className="h-7 w-7 animate-spin text-lock-accent" />
            ) : (
              <Fingerprint className="h-8 w-8 text-lock-accent" />
            )}
          </button>
          <button type="button" onClick={() => handleDigit('0')} disabled={loading} className={keyClass}>
            0
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={loading || pin.length === 0}
            className={keyClass}
            aria-label="Delete last digit"
          >
            <Delete className="h-7 w-7 text-lock-muted" />
          </button>
        </div>

        {/* Forgot PIN / use password */}
        <div className="mx-auto mt-5 flex w-full max-w-[320px] items-center justify-between text-[15px] font-medium">
          <button
            type="button"
            onClick={() => {
              setError('');
              setPin('');
              setShowPinReset(true);
            }}
            disabled={loading}
            className="py-2 text-lock-foreground active:opacity-70"
          >
            Forgot PIN?
          </button>
          <button type="button" onClick={handleUsePassword} disabled={loading} className="py-2 text-lock-foreground active:opacity-70">
            Use password instead
          </button>
        </div>

        {/* Bottom actions */}
        <div className="mt-auto pt-4">
          <div className="h-px w-full bg-lock-line" />
          <div className="flex items-center justify-between py-4 text-[15px] font-medium">
            <button type="button" onClick={handleUsePassword} className="flex items-center gap-2 py-2 active:opacity-70">
              <LogOut className="h-6 w-6" />
              Sign out
            </button>
            <a
              href={SUPPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 py-2 active:opacity-70"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 text-whatsapp" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              Support
            </a>
          </div>
        </div>
      </div>

      <PinResetDialog open={showPinReset} onOpenChange={setShowPinReset} email={storedUser.email} />
    </div>
  );
}
