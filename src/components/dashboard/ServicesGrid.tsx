import { 
  Wifi, 
  Phone, 
  Zap, 
  Tv, 
  CreditCard,
  Gift,
  Banknote,
  Fingerprint
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const services = [
  { icon: Wifi, label: 'Data', path: '/data', comingSoon: false },
  { icon: Phone, label: 'Airtime', path: '/airtime', comingSoon: false },
  { icon: CreditCard, label: 'Exam Pins', path: '/exam-pins', comingSoon: false },
  { icon: Zap, label: 'Electricity', path: '/electricity', comingSoon: false },
  { icon: Tv, label: 'TV Sub', path: '/tv', comingSoon: false },
  { icon: Banknote, label: 'Airtime to Cash', path: '/airtime-to-cash', comingSoon: true },
  { icon: Fingerprint, label: 'BVN/NIN', path: '/bvn-nin', comingSoon: false },
  { icon: Gift, label: 'Refer & Earn', path: '/referral', comingSoon: false },
];

export function ServicesGrid() {
  const navigate = useNavigate();

  const handleServiceClick = (path: string, comingSoon: boolean) => {
    if (comingSoon) {
      return; // Don't navigate for coming soon items
    }
    navigate(path);
  };

  return (
    <div className="mx-4 my-5 p-4 sm:p-5 bg-card rounded-3xl shadow-sm border border-border/60">
      <h3 className="text-base font-bold text-foreground mb-4">Services</h3>
      <div className="grid grid-cols-4 gap-x-2 gap-y-4">
        {services.map(({ icon: Icon, label, path, comingSoon }) => (
          <button
            key={path}
            onClick={() => handleServiceClick(path, comingSoon)}
            className="flex flex-col items-center gap-1.5 group relative"
            aria-label={`${label}${comingSoon ? ' - Coming Soon' : ''}`}
          >
            <div className={`relative w-14 h-12 sm:w-16 sm:h-14 rounded-2xl bg-secondary flex items-center justify-center transition-transform ${
              comingSoon ? 'opacity-70' : 'group-active:scale-95'
            }`}>
              <Icon className="w-6 h-6 text-primary" strokeWidth={1.75} />
              {comingSoon && (
                <span className="absolute -top-2 -right-2 text-[9px] bg-secondary text-accent border border-card px-1.5 py-0.5 rounded-full font-semibold">
                  Soon
                </span>
              )}
            </div>
            <span className="text-[11px] sm:text-xs text-foreground font-semibold text-center leading-tight">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
