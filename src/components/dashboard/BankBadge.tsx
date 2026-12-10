import { Landmark } from 'lucide-react';
import palmpayLogo from '@/assets/bank-palmpay.png';
import pagaLogo from '@/assets/bank-paga.png';

/** Small tile with the bank's own logo beside an account number. */
export function BankBadge({ bank }: { bank: string }) {
  const name = bank.toLowerCase();
  const logo = name.includes('paga') ? pagaLogo : name.includes('palm') ? palmpayLogo : null;

  if (logo) {
    return (
      <img
        src={logo}
        alt=""
        aria-hidden="true"
        className="w-9 h-9 rounded-xl flex-shrink-0 object-cover shadow-sm"
      />
    );
  }

  return (
    <div
      className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-primary-foreground shadow-sm bg-accent"
      aria-hidden="true"
    >
      <Landmark className="w-4 h-4" />
    </div>
  );
}
