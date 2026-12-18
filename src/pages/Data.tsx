import { useState, useEffect, useCallback, useRef } from 'react';
import { MobileLayout } from '@/components/layout/MobileLayout';
import { ArrowLeft, Check, Loader2, ChevronRight, RefreshCw, WifiOff, AlertTriangle, Pencil, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { supabase } from '@/integrations/supabase/client';
import { TransactionReceipt } from '@/components/TransactionReceipt';
import { TransactionPinDialog, isTransactionPinSetup } from '@/components/auth/TransactionPinDialog';
import { withTimeout } from '@/lib/supabaseWithTimeout';
import { useConnectionTimeout } from '@/hooks/useConnectionTimeout';
import { ConnectionTimeoutOverlay } from '@/components/NetworkStatus';
import { useRecentRecipients } from '@/hooks/useRecentRecipients';
import { ContactPickerButton } from '@/components/ContactPickerButton';
import { SavedRecipients } from '@/components/SavedRecipients';

import mtnLogo from '@/assets/mtn-logo.png';
import airtelLogo from '@/assets/airtel-logo.jpg';
import gloLogo from '@/assets/glo-logo.jpg';
import nineMobileLogo from '@/assets/9mobile-logo.jpg';

const networks = [
  { id: 'mtn', name: 'MTN', logo: mtnLogo },
  { id: 'airtel', name: 'Airtel', logo: airtelLogo },
  { id: 'glo', name: 'Glo', logo: gloLogo },
  { id: '9mobile', name: '9mobile', logo: nineMobileLogo },
];

interface DataPlan {
  id: string;
  provider: string;
  network: string;
  service_id: number;
  plan_id: number;
  product_id: string | null;
  name: string;
  display_name: string;
  data_amount: string | null;
  validity: string | null;
  api_price: number;
  selling_price: number;
  category: string;
}

type Step = 'network' | 'plan' | 'confirm';

const STEPS: { id: Step; label: string }[] = [
  { id: 'network', label: 'Number' },
  { id: 'plan', label: 'Plan' },
  { id: 'confirm', label: 'Confirm' },
];

const NETWORK_PREFIXES: Record<string, string[]> = {
  mtn: ['0803', '0806', '0703', '0706', '0810', '0813', '0814', '0816', '0903', '0906', '0913', '0916', '0704', '07025', '07026'],
  airtel: ['0802', '0808', '0708', '0812', '0701', '0902', '0901', '0904', '0907', '0912', '0911'],
  glo: ['0805', '0807', '0705', '0815', '0811', '0905', '0915'],
  '9mobile': ['0809', '0818', '0817', '0909', '0908'],
};

function detectNetwork(phone: string): string | null {
  const p = phone.replace(/\D/g, '').replace(/^234/, '0');
  if (p.length < 4) return null;
  // Check longer prefixes first
  for (const len of [5, 4]) {
    for (const [net, prefixes] of Object.entries(NETWORK_PREFIXES)) {
      if (prefixes.some((pre) => pre.length === len && p.startsWith(pre))) return net;
    }
  }
  return null;
}

// Derive plan groups, combining SME 1 and SME 2 under SME.
const getPlanGroup = (plan: DataPlan): string => {
  if (/^sme(?:[\s_-]*(?:1|2|i|ii))?$/i.test(plan.category || '')) return 'sme';
  const name = (plan.name || '').toUpperCase();
  if (name.includes('AWOOF')) return 'awoof';
  if (name.includes('HOT')) return 'hot';
  if (name.includes('SMART DATA') || name.includes('SMARTDATA')) return 'smart-data';
  if (name.includes('DATA SHARE') || name.includes('DATASHARE')) return 'datashare';
  if (name.includes('COUPON')) return 'coupon';
  if (
    name.includes('COOPERATE GIFTING') ||
    name.includes('CORPORATE GIFTING') ||
    name.includes('COOPERATION') ||
    name.includes('CORPORATION') ||
    /\bCG\b/.test(name)
  ) return 'corporate-gifting';
  if (name.includes('SME')) return 'sme';
  if (name.includes('GIFTING')) return 'gifting';
  return (plan.category || 'other').toLowerCase();
};

const getCategoryLabel = (category: string) => {
  const labels: Record<string, string> = {
    sme: 'SME',
    corporate: 'Corporate Data',
    'corporate-gifting': 'Corporate Gifting',
    'cooperate-gifting': 'Corporate Gifting',
    awoof: 'Awoof Data',
    hot: 'Hot Data',
    'smart-data': 'Smart Data',
    coupon: 'Coupon',
    gifting: 'Gifting',
    datashare: 'DataShare',
    other: 'Other Plans',
  };
  return labels[category] || category.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
};

export default function Data() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [step, setStep] = useState<Step>('network');
  const [selectedNetwork, setSelectedNetwork] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<DataPlan | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [plans, setPlans] = useState<DataPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);

  // Prevent stale in-flight requests (e.g., after minimize/resume) from overwriting newer results.
  const fetchPlansRequestIdRef = useRef(0);
  
  // Receipt state
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastTransaction, setLastTransaction] = useState<{
    id: string;
    date: Date;
    phoneNumber: string;
    network: string;
    amount: number;
    type: 'data';
    dataPlan: string;
    status: string;
  } | null>(null);
  
  // PIN verification state
  const [showPinDialog, setShowPinDialog] = useState(false);

  // Connection timeout detection - shows overlay if stuck loading for 12s
  const { isTimedOut, resetTimeout } = useConnectionTimeout(loading, { timeout: 12000 });
  const { recipients, saveRecipient, removeRecipient } = useRecentRecipients('data');

  const handlePickFromContacts = ({ phone, name }: { phone: string; name?: string }) => {
    applyPhone(phone);
    if (name) saveRecipient(phone, name);
  };

  useEffect(() => {
    if (selectedNetwork) {
      fetchPlans(selectedNetwork);
    } else {
      setPlans([]);
      setCategories([]);
      setSelectedCategory(null);
    }
    setSelectedPlan(null);
  }, [selectedNetwork]);

  const fetchPlans = useCallback(async (network: string) => {
    const requestId = ++fetchPlansRequestIdRef.current;
    const hasExisting = plans.length > 0 && categories.length > 0;

    setLoading(true);
    setLoadError(null);
    
    try {
      // Create a fresh query each time
      const fetchQuery = () => supabase
        .from('data_plans')
        .select('*')
        .eq('network', network)
        .eq('is_active', true)
        .order('selling_price', { ascending: true });

      // Use a slightly longer timeout; backgrounding can pause timers/network.
      const { data, error } = await withTimeout(
        fetchQuery(),
        15000,
        'Connection timed out'
      );

      if (error) throw error;

       if (requestId !== fetchPlansRequestIdRef.current) return;

       const allPlans = (data || []) as unknown as DataPlan[];
       setPlans(allPlans);

       const uniqueCategories = [...new Set(allPlans.map(getPlanGroup).filter(Boolean))] as string[];
       setCategories(uniqueCategories.sort((a, b) => getCategoryLabel(a).localeCompare(getCategoryLabel(b))));

       setLoadError(null);
    } catch (error) {
      console.error('Error fetching plans:', error);
      const message = error instanceof Error ? error.message : 'Failed to load data plans';
      if (requestId !== fetchPlansRequestIdRef.current) return;

      // If we already have plans/categories on screen, keep them (don’t brick the flow on resume).
      if (!hasExisting) {
        setLoadError(message);
        setPlans([]);
        setCategories([]);
      } else {
        setLoadError(null);
      }
      
      toast({
        variant: 'destructive',
        title: 'Connection Issue',
        description: message.includes('timed out') || message.includes('timeout')
          ? 'Network is slow. Tap Retry to try again.'
          : 'Could not load plans. Please try again.',
      });
    } finally {
      if (requestId === fetchPlansRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [toast, plans.length, categories.length]);

  // Handler for timeout retry - defined after fetchPlans
  const handleTimeoutRetry = useCallback(() => {
    resetTimeout();
    if (selectedNetwork) {
      fetchPlans(selectedNetwork);
    }
  }, [resetTimeout, selectedNetwork, fetchPlans]);

  // The number the plan is sent to; a detected network replaces the choice only when the detection changes
  const lastDetectedRef = useRef<string | null>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const applyPhone = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    setPhoneNumber(digits);
    const detected = detectNetwork(digits);
    if (detected && detected !== lastDetectedRef.current) setSelectedNetwork(detected);
    lastDetectedRef.current = detected;
  };

  const handleCategorySelect = (category: string) => {
    if (phoneNumber.length !== 11) {
      toast({
        variant: 'destructive',
        title: 'Enter the phone number',
        description: 'Type the full 11-digit number before choosing a plan.',
      });
      phoneInputRef.current?.focus();
      return;
    }
    setSelectedCategory(category);
    setStep('plan');
  };

  const handlePlanSelect = (plan: DataPlan) => {
    setSelectedPlan(plan);
    setStep('confirm');
  };

  const handleBack = () => {
    switch (step) {
      case 'plan':
        setStep('network');
        setSelectedCategory(null);
        break;
      case 'confirm':
        setStep('plan');
        setSelectedPlan(null);
        break;
      default:
        navigate('/dashboard');
    }
  };

  const initiateTransaction = () => {
    if (!selectedNetwork || !selectedPlan || !phoneNumber) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Please fill in all fields',
      });
      return;
    }

    const cleanPhone = phoneNumber.replace(/\D/g, '');
    if (cleanPhone.length !== 11) {
      toast({
        variant: 'destructive',
        title: 'Invalid Phone Number',
        description: 'Please enter a valid 11-digit phone number',
      });
      return;
    }

    // Check if PIN is setup
    if (isTransactionPinSetup()) {
      setShowPinDialog(true);
    } else {
      handlePurchase();
    }
  };

  const handlePurchase = async () => {
    setShowPinDialog(false);
    setPurchasing(true);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast({
          variant: 'destructive',
          title: 'Not Logged In',
          description: 'Please log in to purchase data',
        });
        navigate('/auth');
        return;
      }

      const cleanPhone = phoneNumber.replace(/\D/g, '');

      const { data, error } = await supabase.functions.invoke('buy-data', {
        body: {
          plan_id: selectedPlan!.id,
          phone_number: cleanPhone,
        },
      });

      // Handle errors - the SDK puts non-2xx responses in error, with body in error.context
      if (error) {
        // Try to extract the actual error message from the response
        let errorMessage = 'Purchase failed';
        try {
          // error.context contains the response body for non-2xx responses
          const context = (error as any).context;
          if (context?.body) {
            const bodyText = await new Response(context.body).text();
            const parsed = JSON.parse(bodyText);
            errorMessage = parsed.error || parsed.message || parsed.details || errorMessage;
          } else if (error.message) {
            // Try to extract JSON from error message
            const jsonMatch = error.message.match(/\{[^}]+\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              errorMessage = parsed.error || parsed.message || errorMessage;
            }
          }
        } catch {
          errorMessage = error.message || 'Purchase failed';
        }
        throw new Error(errorMessage);
      }

      // Check for API-level errors (returned in data.error)
      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.success) {
        saveRecipient(cleanPhone);
        // Show receipt
        setLastTransaction({
          id: data.transaction_id || crypto.randomUUID(),
          date: new Date(),
          phoneNumber: cleanPhone,
          network: selectedNetwork!,
          amount: selectedPlan!.selling_price,
          type: 'data',
          dataPlan: selectedPlan!.display_name || selectedPlan!.data_amount || selectedPlan!.name,
          status: data.status || 'pending',
        });
        setShowReceipt(true);
        
        toast({
          title: 'Success',
          description: data.message || 'Data purchase successful!',
        });
      } else {
        throw new Error(data?.details || 'Purchase failed');
      }
    } catch (error: unknown) {
      console.error('Purchase error:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Check for insufficient balance
      const isInsufficientBalance = /insufficient (balance|funds)/i.test(errorMessage);
      
      toast({
        variant: 'destructive',
        title: isInsufficientBalance ? 'Insufficient Balance' : 'Purchase Failed',
        description: isInsufficientBalance 
          ? "You don't have enough funds in your wallet. Please add money to continue."
          : errorMessage || 'Failed to purchase data. Please try again.',
        action: isInsufficientBalance ? (
          <ToastAction altText="Add Money" onClick={() => navigate('/add-money')}>
            Add Money
          </ToastAction>
        ) : undefined,
      });
    } finally {
      setPurchasing(false);
    }
  };

  const handleReceiptClose = () => {
    setShowReceipt(false);
    setSelectedPlan(null);
    setPhoneNumber('');
    setStep('network');
    setSelectedNetwork(null);
    lastDetectedRef.current = null;
    navigate('/history');
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const filteredPlans = plans.filter(p => getPlanGroup(p) === selectedCategory);


  const stepTitle = { network: 'Buy Data', plan: 'Choose a Plan', confirm: 'Confirm Purchase' }[step];
  const stepIndex = STEPS.findIndex((item) => item.id === step);
  const networkData = networks.find(n => n.id === selectedNetwork);
  const planCount = (category: string) => plans.filter(p => getPlanGroup(p) === category).length;
  const planTitle = (plan: DataPlan) => plan.display_name || plan.data_amount || plan.name;

  return (
    <MobileLayout showNav={false}>
      <div className="safe-area-top">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <button
            onClick={handleBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-card border border-border shadow-sm flex items-center justify-center active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-foreground leading-tight">{stepTitle}</h1>
            <p className="text-xs text-muted-foreground">Step {stepIndex + 1} of {STEPS.length}</p>
          </div>
        </div>

        {/* Step indicator */}
        <div className="px-4 mb-5">
          <div className="flex items-center rounded-2xl bg-card border border-border shadow-sm px-4 py-3">
            {STEPS.map((item, i) => {
              const done = i < stepIndex;
              const current = i === stepIndex;
              return (
                <div key={item.id} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                        current
                          ? 'bg-primary text-primary-foreground'
                          : done
                            ? 'bg-success text-success-foreground'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : i + 1}
                    </div>
                    <span className={`text-xs font-semibold ${current || done ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {item.label}
                    </span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-3 rounded-full ${done ? 'bg-success' : 'bg-muted'}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-4 pb-8">
          {/* Step 1: number, network and category on one screen */}
          {step === 'network' && (
            <div className="space-y-5">
              <section className="rounded-2xl bg-card border border-border shadow-sm p-4">
                <div className="flex items-center justify-between mb-3">
                  <Label htmlFor="phone-first" className="text-base font-semibold">Phone Number</Label>
                  <ContactPickerButton onPick={handlePickFromContacts} />
                </div>
                <div className="relative">
                  <Input
                    ref={phoneInputRef}
                    id="phone-first"
                    type="tel"
                    inputMode="tel"
                    placeholder="08012345678"
                    value={phoneNumber}
                    onChange={(e) => applyPhone(e.target.value)}
                    className="h-14 rounded-xl border-2 text-xl font-semibold tracking-wide pr-14 focus-visible:ring-0 focus-visible:border-accent"
                    maxLength={11}
                    autoComplete="tel"
                  />
                  {networkData && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full overflow-hidden shadow">
                      <img src={networkData.logo} alt={networkData.name} className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
                <SavedRecipients recipients={recipients} onSelect={applyPhone} onRemove={removeRecipient} />
              </section>

              <section>
                <p className="text-sm font-semibold text-foreground mb-2 px-1">
                  {selectedNetwork ? 'Network detected — tap to change' : 'Select Network'}
                </p>
                <div className="grid grid-cols-4 gap-3">
                  {networks.map((network) => {
                    const active = selectedNetwork === network.id;
                    return (
                      <button
                        key={network.id}
                        onClick={() => setSelectedNetwork(network.id)}
                        aria-pressed={active}
                        className={`relative py-3 px-1 rounded-2xl border-2 bg-card transition-all active:scale-95 ${
                          active ? 'border-primary shadow-md' : 'border-border shadow-sm'
                        }`}
                      >
                        {active && (
                          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                        <div className="w-11 h-11 rounded-full mx-auto mb-1.5 overflow-hidden shadow">
                          <img src={network.logo} alt={`${network.name} logo`} className="w-full h-full object-cover" />
                        </div>
                        <p className="text-xs font-semibold text-center text-foreground">{network.name}</p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {selectedNetwork && (
                <section>
                  <p className="text-sm font-semibold text-foreground mb-2 px-1">Choose a category</p>
                  {loading ? (
                    <div className="space-y-3" aria-label="Loading categories">
                      {[0, 1, 2, 3].map((i) => (
                        <div key={i} className="h-[68px] rounded-2xl bg-card border border-border animate-pulse" />
                      ))}
                    </div>
                  ) : loadError ? (
                    <div className="rounded-2xl bg-card border border-border p-6 text-center">
                      <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-destructive/10 flex items-center justify-center">
                        <WifiOff className="w-7 h-7 text-destructive" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-4">
                        {loadError.includes('timed out') ? 'Connection is slow. Please try again.' : 'Failed to load data plans'}
                      </p>
                      <Button onClick={() => fetchPlans(selectedNetwork)} variant="outline" size="sm">
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Retry
                      </Button>
                    </div>
                  ) : categories.length === 0 ? (
                    <p className="rounded-2xl bg-card border border-border p-6 text-center text-sm text-muted-foreground">
                      No data plans available for this network
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {categories.map((category) => (
                        <button
                          key={category}
                          onClick={() => handleCategorySelect(category)}
                          className="w-full p-3.5 rounded-2xl bg-card border border-border shadow-sm flex items-center gap-3 text-left transition-all active:scale-[0.98] active:border-primary"
                        >
                          {networkData && (
                            <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 shadow">
                              <img src={networkData.logo} alt="" className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground truncate">{getCategoryLabel(category)}</p>
                            <p className="text-xs text-muted-foreground">
                              {planCount(category)} {planCount(category) === 1 ? 'plan' : 'plans'}
                            </p>
                          </div>
                          <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {/* Step 2: Plan Selection */}
          {step === 'plan' && (
            <div className="space-y-4">
              <button
                onClick={handleBack}
                className="w-full p-3 rounded-2xl bg-card border border-border shadow-sm flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
              >
                {networkData && (
                  <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 shadow">
                    <img src={networkData.logo} alt={networkData.name} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground truncate">{phoneNumber}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {networkData?.name} · {getCategoryLabel(selectedCategory || '')}
                  </p>
                </div>
                <span className="text-xs font-semibold text-accent flex items-center gap-1">
                  <Pencil className="w-3.5 h-3.5" />
                  Change
                </span>
              </button>

              {loading ? (
                <div className="grid grid-cols-2 gap-3" aria-label="Loading plans">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-28 rounded-2xl bg-card border border-border animate-pulse" />
                  ))}
                </div>
              ) : filteredPlans.length === 0 ? (
                <p className="rounded-2xl bg-card border border-border p-6 text-center text-sm text-muted-foreground">
                  No plans available for this category
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredPlans.map((plan) => (
                    <button
                      key={plan.id}
                      onClick={() => handlePlanSelect(plan)}
                      className="p-4 rounded-2xl bg-card border border-border shadow-sm text-left flex flex-col transition-all active:scale-[0.97] active:border-primary"
                    >
                      <p className="text-lg font-bold text-foreground leading-snug break-words">{planTitle(plan)}</p>
                      {plan.validity && (
                        <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          {plan.validity}
                        </p>
                      )}
                      <span className="mt-3 self-start rounded-full bg-secondary px-3 py-1 text-sm font-bold text-primary">
                        {formatPrice(plan.selling_price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Confirm */}
          {step === 'confirm' && selectedPlan && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-card border border-border shadow-sm overflow-hidden">
                <div className="bg-wallet-card px-5 py-6 text-center text-primary-foreground">
                  {networkData && (
                    <div className="w-14 h-14 rounded-full overflow-hidden mx-auto mb-3 ring-4 ring-primary-foreground/25">
                      <img src={networkData.logo} alt={networkData.name} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <p className="text-sm opacity-90">You are paying</p>
                  <p className="text-4xl font-bold mt-1">{formatPrice(selectedPlan.selling_price)}</p>
                </div>

                <dl className="px-5 py-2 divide-y divide-border text-sm">
                  {[
                    ['Phone number', phoneNumber],
                    ['Network', networkData?.name || ''],
                    ['Category', getCategoryLabel(selectedCategory || '')],
                    ['Plan', planTitle(selectedPlan)],
                    ['Validity', selectedPlan.validity || ''],
                  ].filter(([, value]) => value).map(([label, value]) => (
                    <div key={label} className="flex items-start justify-between gap-4 py-3">
                      <dt className="text-muted-foreground shrink-0">{label}</dt>
                      <dd className="font-semibold text-foreground text-right break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {/* Owing warning for gifting bundles */}
              {getPlanGroup(selectedPlan).includes('gifting') && (
                <div className="flex gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-300">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <p className="font-semibold">Don't buy if you're owing</p>
                    <p className="mt-1">
                      If this line owes the network (borrowed airtime or data), the bundle may be
                      used to clear the debt and will not be delivered. Purchases are non-refundable
                      in that case.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <Button
                  className="w-full h-14 rounded-2xl text-lg font-semibold"
                  onClick={initiateTransaction}
                  disabled={!phoneNumber || purchasing}
                >
                  {purchasing ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    `Pay ${formatPrice(selectedPlan.selling_price)}`
                  )}
                </Button>
                <Button
                  variant="ghost"
                  className="w-full h-11 text-muted-foreground"
                  onClick={() => { setSelectedPlan(null); setSelectedCategory(null); setStep('network'); }}
                  disabled={purchasing}
                >
                  Change number or plan
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transaction PIN Dialog */}
      <TransactionPinDialog
        open={showPinDialog}
        onOpenChange={setShowPinDialog}
        onComplete={handlePurchase}
        mode="verify"
      />

      {/* Transaction Receipt */}
      {lastTransaction && (
        <TransactionReceipt
          open={showReceipt}
          onClose={handleReceiptClose}
          transaction={lastTransaction}
        />
      )}

      {/* Connection Timeout Overlay - safety net for stuck loading */}
      <ConnectionTimeoutOverlay
        isVisible={isTimedOut}
        onRetry={handleTimeoutRetry}
        message="Taking too long"
      />
    </MobileLayout>
  );
}
