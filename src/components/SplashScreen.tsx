import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import ramadanLogo from '@/assets/ramadan-logo.jpeg';

interface SplashScreenProps {
  onComplete: () => void;
  minDisplayTime?: number;
}

const SplashScreen = ({ onComplete, minDisplayTime = 2000 }: SplashScreenProps) => {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const init = async () => {
      // On native platforms, hide the native splash screen
      if (Capacitor.isNativePlatform()) {
        try {
          const { SplashScreen: NativeSplash } = await import('@capacitor/splash-screen');
          // Small delay to ensure smooth transition
          await new Promise(resolve => setTimeout(resolve, 100));
          await NativeSplash.hide();
        } catch (error) {
          console.warn('[SplashScreen] Failed to hide native splash:', error);
        }
      }
      
      // Wait for minimum display time then fade out
      const timer = setTimeout(() => {
        setFadeOut(true);
        setTimeout(onComplete, 500); // Wait for fade animation
      }, minDisplayTime);

      return () => clearTimeout(timer);
    };

    init();
  }, [onComplete, minDisplayTime]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-splash text-splash-foreground transition-opacity duration-500 overflow-hidden ${
        fadeOut ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Thin light lines top and bottom */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-brand-glow/60 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-brand-glow/60 to-transparent" />

      <div className="relative z-10 flex flex-col items-center px-8">
        <div className="relative animate-[splash-logo_1s_ease-out_both]" style={{ willChange: 'transform, opacity' }}>
          {/* Soft blue light behind the logo; the logo's black blends into it */}
          <div
            className="absolute -inset-16 rounded-full pointer-events-none animate-[glow-pulse_3s_ease-in-out_infinite]"
            style={{
              background:
                'radial-gradient(circle, hsl(var(--brand-glow) / 0.45) 0%, hsl(var(--brand-glow) / 0.16) 42%, transparent 70%)',
            }}
          />
          <img
            src={ramadanLogo}
            alt="Ramadan Data App"
            className="relative w-60 h-60 sm:w-72 sm:h-72 object-contain mix-blend-screen"
          />
          {/* Light sweep across the logo */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute inset-y-0 w-1/3 animate-[splash-sweep_2.6s_ease-in-out_0.9s_infinite_both]">
              <div className="h-full w-full -skew-x-12 bg-gradient-to-r from-transparent via-splash-foreground/10 to-transparent" />
            </div>
          </div>
        </div>

        <p className="mt-2 text-[11px] sm:text-xs uppercase tracking-[0.35em] text-splash-foreground/60 animate-[fade-in_0.8s_ease-out_0.5s_both]">
          Fast · Secure · Reliable
        </p>

        {/* Loading line */}
        <div className="mt-10 w-40 h-[3px] rounded-full bg-splash-foreground/10 overflow-hidden animate-[fade-in_0.6s_ease-out_0.7s_both]">
          <div
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-brand-glow/70 to-brand-glow"
            style={{
              animation: `splash-progress ${Math.max(minDisplayTime - 300, 500)}ms ease-out both`,
              boxShadow: '0 0 12px hsl(var(--brand-glow) / 0.8)',
              willChange: 'transform',
            }}
          />
        </div>
      </div>

      <div
        className="absolute left-0 right-0 text-center animate-[fade-in_0.8s_ease-out_0.9s_both]"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' }}
      >
        <p className="text-splash-foreground/40 text-xs">Your trusted VTU partner</p>
      </div>
    </div>
  );
};

export default SplashScreen;
