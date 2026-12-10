import { Landmark } from 'lucide-react';

/** Small coloured tile that identifies the bank beside an account number. */
export function BankBadge({ bank }: { bank: string }) {
  const name = bank.toLowerCase();
  const tone = name.includes('paga') ? 'bg-paga' : name.includes('palm') ? 'bg-palmpay' : 'bg-accent';
  return (
    <div
      className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-primary-foreground shadow-sm ${tone}`}
      aria-hidden="true"
    >
      {name.includes('paga') || name.includes('palm') ? (
        <span className="text-sm font-extrabold leading-none">{bank.trim().charAt(0).toUpperCase()}</span>
      ) : (
        <Landmark className="w-4 h-4" />
      )}
    </div>
  );
}
