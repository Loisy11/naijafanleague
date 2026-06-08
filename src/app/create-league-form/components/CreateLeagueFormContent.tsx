'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Trophy, Copy, Check, Share2, Zap, Lock, ChevronRight, AlertCircle, Loader2, Star, X, CheckCircle2, Globe, ArrowLeft, Search } from 'lucide-react';
import { toast } from 'sonner';
import { getAppTier, FREE_CREATE_LIMIT, FAN_PASS_CREATE_LIMIT, FAN_PASS_PRICE, getAllSessions, saveSession } from '@/lib/leagueSession';
import { createClient } from '@/lib/supabase/client';

// ─── Paystack inline loader ───────────────────────────────────────────────────

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    PaystackPop?: any;
  }
}

function usePaystackScript() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.PaystackPop) { setLoaded(true); return; }
    const script = document.createElement('script');
    script.src = 'https://js.paystack.co/v1/inline.js';
    script.async = true;
    script.onload = () => setLoaded(true);
    document.body.appendChild(script);
  }, []);
  return loaded;
}

type FormData = {
  leagueName: string;
  maxPlayers: string;
  tier: 'free' | 'premium';
};

function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function formatPrice(price: number): string {
  return price.toLocaleString('en-NG');
}

const ALL_COUNTRIES = [
  { id: 'country-usa', flag: '🇺🇸', name: 'USA', group: 'Group A' },
  { id: 'country-can', flag: '🇨🇦', name: 'Canada', group: 'Group A' },
  { id: 'country-mex', flag: '🇲🇽', name: 'Mexico', group: 'Group B' },
  { id: 'country-bra', flag: '🇧🇷', name: 'Brazil', group: 'Group C' },
  { id: 'country-arg', flag: '🇦🇷', name: 'Argentina', group: 'Group D' },
  { id: 'country-fra', flag: '🇫🇷', name: 'France', group: 'Group A' },
  { id: 'country-eng', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', name: 'England', group: 'Group B' },
  { id: 'country-ger', flag: '🇩🇪', name: 'Germany', group: 'Group E' },
  { id: 'country-spa', flag: '🇪🇸', name: 'Spain', group: 'Group G' },
  { id: 'country-por', flag: '🇵🇹', name: 'Portugal', group: 'Group H' },
  { id: 'country-mor', flag: '🇲🇦', name: 'Morocco', group: 'Group F' },
  { id: 'country-sen', flag: '🇸🇳', name: 'Senegal', group: 'Group C' },
  { id: 'country-ita', flag: '🇮🇹', name: 'Italy', group: 'Group D' },
  { id: 'country-ned', flag: '🇳🇱', name: 'Netherlands', group: 'Group E' },
  { id: 'country-bel', flag: '🇧🇪', name: 'Belgium', group: 'Group F' },
  { id: 'country-cro', flag: '🇭🇷', name: 'Croatia', group: 'Group G' },
  { id: 'country-den', flag: '🇩🇰', name: 'Denmark', group: 'Group H' },
  { id: 'country-uru', flag: '🇺🇾', name: 'Uruguay', group: 'Group A' },
  { id: 'country-col', flag: '🇨🇴', name: 'Colombia', group: 'Group B' },
  { id: 'country-ecu', flag: '🇪🇨', name: 'Ecuador', group: 'Group C' },
  { id: 'country-chi', flag: '🇨🇱', name: 'Chile', group: 'Group D' },
  { id: 'country-per', flag: '🇵🇪', name: 'Peru', group: 'Group E' },
  { id: 'country-ven', flag: '🇻🇪', name: 'Venezuela', group: 'Group F' },
  { id: 'country-par', flag: '🇵🇾', name: 'Paraguay', group: 'Group G' },
  { id: 'country-bol', flag: '🇧🇴', name: 'Bolivia', group: 'Group H' },
  { id: 'country-egy', flag: '🇪🇬', name: 'Egypt', group: 'Group A' },
  { id: 'country-nga', flag: '🇳🇬', name: 'Nigeria*', group: 'Group B' },
  { id: 'country-civ', flag: '🇨🇮', name: "Côte d\'Ivoire", group: 'Group C' },
  { id: 'country-gha', flag: '🇬🇭', name: 'Ghana', group: 'Group D' },
  { id: 'country-cam', flag: '🇨🇲', name: 'Cameroon', group: 'Group E' },
  { id: 'country-tun', flag: '🇹🇳', name: 'Tunisia', group: 'Group F' },
  { id: 'country-alg', flag: '🇩🇿', name: 'Algeria', group: 'Group G' },
  { id: 'country-sau', flag: '🇸🇦', name: 'Saudi Arabia', group: 'Group H' },
  { id: 'country-ira', flag: '🇮🇷', name: 'Iran', group: 'Group A' },
  { id: 'country-jap', flag: '🇯🇵', name: 'Japan', group: 'Group B' },
  { id: 'country-kor', flag: '🇰🇷', name: 'South Korea', group: 'Group C' },
  { id: 'country-aus', flag: '🇦🇺', name: 'Australia', group: 'Group D' },
  { id: 'country-nzl', flag: '🇳🇿', name: 'New Zealand', group: 'Group E' },
  { id: 'country-swi', flag: '🇨🇭', name: 'Switzerland', group: 'Group F' },
  { id: 'country-aut', flag: '🇦🇹', name: 'Austria', group: 'Group G' },
  { id: 'country-sco', flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', name: 'Scotland', group: 'Group H' },
  { id: 'country-tur', flag: '🇹🇷', name: 'Turkey', group: 'Group A' },
  { id: 'country-ukr', flag: '🇺🇦', name: 'Ukraine', group: 'Group B' },
  { id: 'country-pol', flag: '🇵🇱', name: 'Poland', group: 'Group C' },
  { id: 'country-hun', flag: '🇭🇺', name: 'Hungary', group: 'Group D' },
  { id: 'country-slo', flag: '🇸🇮', name: 'Slovenia', group: 'Group E' },
  { id: 'country-alb', flag: '🇦🇱', name: 'Albania', group: 'Group F' },
  { id: 'country-geo', flag: '🇬🇪', name: 'Georgia', group: 'Group G' },
];

interface FanPassModalProps {
  onClose: () => void;
  onUpgrade: () => void;
}

function FanPassModal({ onClose, onUpgrade }: FanPassModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-xl gradient-gold flex items-center justify-center flex-shrink-0">
            <Star size={18} className="text-accent-foreground" fill="currentColor" />
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>
        <h3 className="font-display text-lg font-bold text-foreground uppercase mb-1">Upgrade to Premium</h3>
        <p className="text-sm text-secondary-foreground mb-4">
          Free tier allows creating 1 league. Upgrade to Premium to create up to 2 leagues.
        </p>
        <div className="bg-accent/8 border border-accent/25 rounded-xl p-4 mb-5 space-y-2">
          {['Join up to 5 leagues', 'Create up to 2 leagues', 'Unlimited banter messages', 'Premium badge on leaderboards'].map((f) => (
            <div key={f} className="flex items-center gap-2 text-sm text-foreground">
              <CheckCircle2 size={14} className="text-accent flex-shrink-0" />
              {f}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-muted-foreground">One-time per tournament</span>
          <span className="font-display text-2xl font-extrabold text-accent">₦{formatPrice(FAN_PASS_PRICE)}</span>
        </div>
        <button onClick={onUpgrade} className="w-full flex items-center justify-center gap-2 gradient-gold text-accent-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all mb-3">
          <Star size={15} fill="currentColor" />
          Get Premium — ₦{formatPrice(FAN_PASS_PRICE)}
        </button>
        <button onClick={onClose} className="w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          Maybe later
        </button>
      </div>
    </div>
  );
}

// ─── Premium Payment Modal (inline Paystack) ──────────────────────────────────

interface PremiumPaymentModalProps {
  leagueId: string;
  onClose: () => void;
  onSuccess: () => void;
}

function PremiumPaymentModal({ leagueId, onClose, onSuccess }: PremiumPaymentModalProps) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<'idle' | 'processing' | 'verifying' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const paystackLoaded = usePaystackScript();
  const router = useRouter();

  const handlePay = useCallback(() => {
    if (!email.trim() || !name.trim()) {
      setErrorMsg('Please enter your name and email.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!paystackLoaded || !window.PaystackPop) {
      setErrorMsg('Payment gateway loading. Try again in a moment.');
      return;
    }
    setErrorMsg('');
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    const ref = `NFL-PREM-${ts}-${rand}`;
    setStatus('processing');

    console.log(process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY, 'Paystack public key loaded:', !!process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY);
    console.log('Initiating Paystack payment with:', { email, name, leagueId, ref });
    const handler = window.PaystackPop.setup({
      key: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '',
      email: email.trim(),
      amount: 150000, // ₦1,500 in kobo
      currency: 'NGN',
      ref,
      metadata: {
        custom_fields: [
          { display_name: 'Player Name', variable_name: 'player_name', value: name.trim() },
          { display_name: 'Upgrade Type', variable_name: 'upgrade_type', value: 'league-premium' },
          { display_name: 'League ID', variable_name: 'league_id', value: leagueId },
        ],
      },
      onSuccess: async (transaction: any) => {
        const {reference} = transaction;
        console.log('Payment successful, verifying with backend...', reference);
        setStatus('verifying');
        try {
          const res = await fetch('/api/paystack/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              reference: transaction.reference || ref,
              upgradeType: 'league-premium',
              leagueId,
            }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) {
            console.error('Payment verification failed.......hahahaha:', data);
            setErrorMsg(data.error ?? 'Verification failed. Contact support.');
            setStatus('error');
            return;
          }

          const redirect_url = data?.redirecturl || data?.data?.redirectUrl;
          const params = new URLSearchParams({ type: 'league-premium', ref: transaction.reference });
          params.set('leagueId', leagueId);
          params.set('returnTo', 'league-dashboard');
          router.push(redirect_url);
        } catch {
          setErrorMsg('Could not verify payment. Contact support with ref: ' + ref);
          setStatus('error');
        }
      },
      onCancel: () => {
        setStatus('idle');
      },
    });
    handler.openIframe();
  }, [email, name, paystackLoaded, leagueId, router]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-xl gradient-gold flex items-center justify-center flex-shrink-0">
            <Zap size={18} className="text-accent-foreground" />
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>
        <h3 className="font-display text-lg font-bold text-foreground uppercase mb-1">League Premium</h3>
        <p className="text-sm text-secondary-foreground mb-4">
          Unlock unlimited players for this league. One-time ₦1,500 charge.
        </p>

        <div className="space-y-3 mb-4">
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">Your Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chukwuemeka Obi"
              className="w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-input border border-border rounded-xl px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl p-3 mb-4">
            <AlertCircle size={14} className="text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-xs text-foreground">{errorMsg}</p>
          </div>
        )}

        <button
          onClick={handlePay}
          disabled={status === 'processing' || status === 'verifying' || !paystackLoaded}
          className="w-full flex items-center justify-center gap-2 gradient-gold text-accent-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed mb-3"
        >
          {status === 'processing' || status === 'verifying' ? (
            <><div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />{status === 'verifying' ? 'Verifying…' : 'Processing…'}</>
          ) : !paystackLoaded ? (
            <><div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />Loading gateway…</>
          ) : (
            <><Lock size={15} />Pay ₦1,500 Securely</>
          )}
        </button>
        <button onClick={onClose} className="w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          Maybe later
        </button>
      </div>
    </div>
  );
}

export default function CreateLeagueFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [joinCode, setJoinCode] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedTier, setSelectedTier] = useState<'free' | 'premium'>('free');
  const [showFanPassModal, setShowFanPassModal] = useState(false);
  const [showPremiumPayModal, setShowPremiumPayModal] = useState(false);
  const [pendingLeagueId, setPendingLeagueId] = useState<string>('');
  const [canCreate, setCanCreate] = useState(true);
  const [dbCountries, setDbCountries] = useState<typeof ALL_COUNTRIES>([]);

  // Country selection step
  const [step, setStep] = useState<1 | 2>(1);
  const [pendingFormData, setPendingFormData] = useState<FormData | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [countrySearch, setCountrySearch] = useState('');

  useEffect(() => {
    // Load countries from Supabase
    const loadCountries = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('countries')
          .select('id, name, flag_emoji, group_letter')
          .order('name', { ascending: true });
        if (data && data.length > 0) {
          setDbCountries(data.map((c: any) => ({
            id: c.id,
            flag: c.flag_emoji,
            name: c.name,
            group: c.group_letter ? `Group ${c.group_letter}` : 'Group Stage',
          })));
        }
      } catch { /* fallback to ALL_COUNTRIES */ }
    };
    loadCountries();

    // If user returned from payment with upgraded=true, allow access
    const upgraded = searchParams.get('upgraded') === 'true';
    if (upgraded) {
      setCanCreate(true);
      setShowFanPassModal(false);
      setJoinCode(generateJoinCode());
      return;
    }
    const tier = getAppTier();
    const sessions = getAllSessions();
    const createdCount = sessions.filter((s) => s.isCreator).length;
    const limit = tier.hasFanPass ? FAN_PASS_CREATE_LIMIT : FREE_CREATE_LIMIT;
    if (createdCount >= limit) {
      setCanCreate(false);
      setShowFanPassModal(true);
    }
    setJoinCode(generateJoinCode());
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    defaultValues: { leagueName: '', maxPlayers: '10', tier: 'free' },
  });

  const leagueName = watch('leagueName');
  const shareLink = `https://naijafanleague.com/join?code=${joinCode}`;
  const whatsappText = `Join my NaijaFanLeague prediction league! 🇳🇬⚽\n\nLeague: ${leagueName || 'My League'}\nJoin Code: ${joinCode}\nLink: ${shareLink}\n\nPick your country, predict scores, win bragging rights 🏆`;

  // Use Supabase countries when loaded, fall back to static list
  const activeCountries = dbCountries.length > 0 ? dbCountries : ALL_COUNTRIES;
  const filteredCountries = activeCountries.filter((c) =>
    c.name.toLowerCase().includes(countrySearch.toLowerCase())
  );
  const selectedCountryData = activeCountries.find((c) => c.id === selectedCountry);

  const copyCode = async () => {
    await navigator.clipboard.writeText(joinCode);
    setCodeCopied(true);
    toast.success('Join code copied!');
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(shareLink);
    setLinkCopied(true);
    toast.success('Share link copied!');
    setTimeout(() => setLinkCopied(false), 2000);
  };

  // Step 1: validate form and move to country picker
  const onSubmit = (data: FormData) => {
    if (!canCreate) {
      setShowFanPassModal(true);
      return;
    }
    setPendingFormData(data);
    setStep(2);
  };

  // Step 2: finalize creation with chosen country
  const onFinalCreate = async () => {
    if (!selectedCountry) {
      toast.error('Please pick a country first');
      return;
    }
    if (!pendingFormData) return;
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/create-league', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leagueName: pendingFormData.leagueName,
          maxPlayers: parseInt(pendingFormData.maxPlayers, 10),
          displayName: 'Creator',
          countryId: selectedCountry,
          isPremium: pendingFormData.tier === 'premium',
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? 'Failed to create league. Please try again.');
        setIsSubmitting(false);
        return;
      }

      saveSession({
        leagueId: data.leagueId,
        leagueName: data.leagueName,
        playerId: data.playerId,
        playerName: data.playerName,
        countryId: data.countryId,
        countryFlag: data.countryFlag,
        countryName: data.countryName,
        joinCode: data.joinCode,
        isCreator: true,
        totalPoints: 0,
        rank: 1,
        totalPlayers: 1,
        matchday: 1,
        nextDeadline: null,
        hasFanPass: data.hasFanPass ?? false,
        hasUnlimitedMessages: data.hasUnlimitedMessages ?? false,
        joinedAt: data.joinedAt ?? new Date().toISOString(),
      });

      // Update the displayed join code to match what Supabase generated
      setJoinCode(data.joinCode);

      // Notify Topbar to refresh league state immediately
      window.dispatchEvent(new Event('nfl_league_updated'));

      setIsSubmitting(false);

      // If premium tier selected, trigger payment before redirecting
      if (pendingFormData.tier === 'premium') {
        setPendingLeagueId(data.leagueId);
        setShowPremiumPayModal(true);
        return;
      }

      toast.success('League created! Redirecting to your dashboard…');
      setTimeout(() => router.push(`/league-dashboard?league=${data.leagueId}`), 1000);
    } catch {
      toast.error('Failed to create league. Please try again.');
      setIsSubmitting(false);
    }
  };

  const handlePremiumPaySuccess = () => {
    setShowPremiumPayModal(false);
    toast.success('League upgraded to Premium! 🏆');
    setTimeout(() => router.push(`/league-dashboard?league=${pendingLeagueId}&upgraded=true`), 800);
  };

  const handleTierSelect = (tier: 'free' | 'premium') => {
    setSelectedTier(tier);
    setValue('tier', tier);
    if (tier === 'free') setValue('maxPlayers', '10');
  };

  if (!canCreate && !showFanPassModal) {
    return (
      <div className="min-h-[calc(100vh-4rem)] py-10 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-sm w-full text-center">
          <div className="w-16 h-16 rounded-2xl gradient-gold flex items-center justify-center mx-auto mb-5">
            <Star size={28} className="text-accent-foreground" fill="currentColor" />
          </div>
          <h2 className="font-display text-xl font-bold text-foreground uppercase mb-2">Premium Required</h2>
          <p className="text-sm text-secondary-foreground mb-6">
            You've reached the free tier league creation limit. Upgrade to Premium to create more leagues.
          </p>
          <button
            onClick={() => setShowFanPassModal(true)}
            className="w-full flex items-center justify-center gap-2 gradient-gold text-accent-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all mb-3"
          >
            <Star size={15} fill="currentColor" />
            Upgrade to Premium
          </button>
          <Link href="/my-leagues" className="block w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors text-center">
            Back to My Leagues
          </Link>
        </div>
      </div>
    );
  }

  // ── Step 2: Country Picker ──────────────────────────────────────────────────
  if (step === 2) {
    return (
      <>
        <div className="min-h-[calc(100vh-4rem)] py-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-screen-md mx-auto">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight size={14} />
              <span className="text-foreground">Create League</span>
            </div>

            {/* Step indicator */}
            <div className="flex items-center gap-3 mb-8">
              {[
                { num: 1, label: 'League Details' },
                { num: 2, label: 'Pick Country' },
                { num: 3, label: 'Confirm' },
              ].map((s, i) => (
                <React.Fragment key={s.num}>
                  <div className="flex items-center gap-2">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${s.num < 2 ? 'bg-primary text-primary-foreground' : s.num === 2 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                      {s.num < 2 ? <Check size={13} /> : s.num}
                    </div>
                    <span className={`text-xs font-medium hidden sm:block ${s.num === 2 ? 'text-foreground' : 'text-muted-foreground'}`}>{s.label}</span>
                  </div>
                  {i < 2 && <div className={`flex-1 h-px ${s.num < 2 ? 'bg-primary' : 'bg-border'}`} />}
                </React.Fragment>
              ))}
            </div>

            <div className="mb-8">
              <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase">Pick Your Country</h1>
              <p className="text-secondary-foreground mt-2">As the league creator, choose the country you'll represent.</p>
            </div>

            {/* Search */}
            <div className="relative mb-5">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search countries…"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                className="w-full bg-input border border-border rounded-xl pl-10 pr-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all"
              />
            </div>

            {/* Country grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-8 max-h-[420px] overflow-y-auto pr-1">
              {filteredCountries.map((country) => {
                const isSelected = selectedCountry === country.id;
                return (
                  <button
                    key={country.id}
                    type="button"
                    onClick={() => setSelectedCountry(country.id)}
                    className={`relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all duration-150 text-center ${
                      isSelected
                        ? 'border-primary bg-primary/10 shadow-sm'
                        : 'border-border hover:border-primary/40 hover:bg-muted/40'
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                        <Check size={10} className="text-primary-foreground" />
                      </div>
                    )}
                    <span className="text-3xl leading-none">{country.flag}</span>
                    <span className="text-xs font-semibold text-foreground leading-tight">{country.name}</span>
                    <span className="text-[10px] text-muted-foreground">{country.group}</span>
                  </button>
                );
              })}
              {filteredCountries.length === 0 && (
                <div className="col-span-full py-10 text-center text-sm text-muted-foreground">
                  No countries match your search.
                </div>
              )}
            </div>

            {/* Selected country summary */}
            {selectedCountryData && (
              <div className="flex items-center gap-3 bg-primary/8 border border-primary/25 rounded-xl px-4 py-3 mb-6">
                <span className="text-2xl">{selectedCountryData.flag}</span>
                <div>
                  <div className="text-sm font-semibold text-foreground">{selectedCountryData.name}</div>
                  <div className="text-xs text-muted-foreground">{selectedCountryData.group}</div>
                </div>
                <div className="ml-auto">
                  <span className="text-xs font-medium text-primary">Selected</span>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex items-center gap-2 px-5 py-3.5 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted transition-all"
              >
                <ArrowLeft size={16} />
                Back
              </button>
              <button
                type="button"
                onClick={onFinalCreate}
                disabled={!selectedCountry || isSubmitting}
                className="flex-1 flex items-center justify-center gap-3 bg-primary text-primary-foreground font-bold text-base py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed disabled:scale-100"
              >
                {isSubmitting ? (
                  <><Loader2 size={18} className="animate-spin" />Creating League…</>
                ) : (
                  <><Trophy size={18} />{pendingFormData?.tier === 'premium' ? 'Create & Pay for Premium' : 'Create League'}</>
                )}
              </button>
            </div>
          </div>
        </div>

        {showFanPassModal && (
          <FanPassModal
            onClose={() => {
              setShowFanPassModal(false);
              if (!canCreate) router.push('/my-leagues');
            }}
            onUpgrade={() => {
              router.push('/payment?plan=fan-pass&returnTo=create-league-form');
            }}
          />
        )}

        {showPremiumPayModal && pendingLeagueId && (
          <PremiumPaymentModal
            leagueId={pendingLeagueId}
            onClose={() => {
              setShowPremiumPayModal(false);
              // Still redirect to dashboard even if payment cancelled
              router.push(`/league-dashboard?league=${pendingLeagueId}`);
            }}
            onSuccess={handlePremiumPaySuccess}
          />
        )}
      </>
    );
  }

  // ── Step 1: League Details Form ─────────────────────────────────────────────
  return (
    <>
      <div className="min-h-[calc(100vh-4rem)] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-screen-lg mx-auto">
          <div className="mb-10">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-3">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <ChevronRight size={14} />
              <span className="text-foreground">Create League</span>
            </div>
            <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase">Create Your League</h1>
            <p className="text-secondary-foreground mt-2">Set up in 60 seconds. Share the code. Let the banter begin.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
              <div className="lg:col-span-3 space-y-6">
                <div className="bg-card border border-border rounded-2xl p-6">
                  <h2 className="font-display text-lg font-bold text-foreground uppercase mb-5 flex items-center gap-2">
                    <Trophy size={18} className="text-primary" />
                    League Details
                  </h2>

                  <div className="mb-5">
                    <label className="block text-sm font-semibold text-foreground mb-1.5" htmlFor="leagueName">
                      League Name <span className="text-destructive">*</span>
                    </label>
                    <p className="text-xs text-muted-foreground mb-2">Give your league a name your group will recognise — make it spicy.</p>
                    <input
                      id="leagueName"
                      type="text"
                      placeholder="e.g. Warri Boys FC, Lekki Ballers 2026"
                      className={`w-full bg-input border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all text-sm ${errors.leagueName ? 'border-destructive' : 'border-border'}`}
                      {...register('leagueName', {
                        required: 'League name is required',
                        minLength: { value: 3, message: 'Minimum 3 characters' },
                        maxLength: { value: 40, message: 'Maximum 40 characters' },
                      })}
                    />
                    {errors.leagueName && (
                      <p className="flex items-center gap-1.5 text-xs text-destructive mt-1.5">
                        <AlertCircle size={12} />{errors.leagueName.message}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1.5 text-right">{leagueName.length}/40</p>
                  </div>

                  {selectedTier === 'free' && (
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5" htmlFor="maxPlayers">Player Limit</label>
                      <p className="text-xs text-muted-foreground mb-2">Free leagues support up to 10 players. Upgrade to remove this limit.</p>
                      <div className="flex items-center gap-3">
                        {['5', '8', '10'].map((val) => (
                          <label key={`players-${val}`} className={`flex-1 flex items-center justify-center py-3 rounded-xl border cursor-pointer transition-all duration-150 text-sm font-semibold ${watch('maxPlayers') === val ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40'}`}>
                            <input type="radio" value={val} className="sr-only" {...register('maxPlayers')} />
                            {val} players
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedTier === 'premium' && (
                    <div className="flex items-center gap-3 bg-accent/10 border border-accent/30 rounded-xl px-4 py-3">
                      <Zap size={16} className="text-accent flex-shrink-0" />
                      <div className="text-sm text-foreground">
                        <span className="font-semibold text-accent">Unlimited players</span> — Premium league. Invite your whole viewing center.
                      </div>
                    </div>
                  )}
                </div>

                <div className="bg-card border border-border rounded-2xl p-6">
                  <h2 className="font-display text-lg font-bold text-foreground uppercase mb-5 flex items-center gap-2">
                    <Star size={18} className="text-accent" />
                    Choose Your Tier
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button type="button" onClick={() => handleTierSelect('free')} className={`relative p-5 rounded-xl border-2 text-left transition-all duration-200 ${selectedTier === 'free' ? 'border-primary bg-primary/8' : 'border-border hover:border-primary/40'}`}>
                      {selectedTier === 'free' && (
                        <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                          <Check size={12} className="text-primary-foreground" />
                        </div>
                      )}
                      <div className="font-display text-2xl font-extrabold text-foreground mb-1">Free</div>
                      <div className="text-xl font-bold text-primary mb-3">₦0</div>
                      <ul className="space-y-1.5 text-xs text-secondary-foreground">
                        {['Up to 10 players', 'All predictions', 'Shareable card', 'NFL branding'].map((f) => (
                          <li key={`free-feat-${f}`} className="flex items-center gap-1.5"><Check size={11} className="text-primary" /> {f}</li>
                        ))}
                      </ul>
                    </button>

                    <button type="button" onClick={() => handleTierSelect('premium')} className={`relative p-5 rounded-xl border-2 text-left transition-all duration-200 ${selectedTier === 'premium' ? 'border-accent bg-accent/8' : 'border-border hover:border-accent/40'}`}>
                      <div className="absolute -top-2.5 left-4">
                        <span className="gradient-gold text-accent-foreground text-xs font-bold px-2.5 py-0.5 rounded-full">Popular</span>
                      </div>
                      {selectedTier === 'premium' && (
                        <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-accent flex items-center justify-center">
                          <Check size={12} className="text-accent-foreground" />
                        </div>
                      )}
                      <div className="font-display text-2xl font-extrabold text-foreground mb-1">Premium</div>
                      <div className="text-xl font-bold text-accent mb-3">₦1,500</div>
                      <ul className="space-y-1.5 text-xs text-secondary-foreground">
                        {['Unlimited players', 'All predictions', 'Custom badge on card', 'Winner trophy icon'].map((f) => (
                          <li key={`prem-feat-${f}`} className="flex items-center gap-1.5"><Check size={11} className="text-accent" /> {f}</li>
                        ))}
                      </ul>
                    </button>
                  </div>

                  {selectedTier === 'premium' && (
                    <div className="mt-4 flex items-start gap-2 bg-muted/50 rounded-xl p-3">
                      <Lock size={14} className="text-muted-foreground flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-muted-foreground">Paystack payment will open after you pick your country. ₦1,500 one-time charge. No recurring fees.</p>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-3 bg-primary text-primary-foreground font-bold text-base py-4 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed disabled:scale-100"
                >
                  <Globe size={18} />
                  Next: Pick Your Country
                </button>
              </div>

              {/* Right: Join Code Preview */}
              <div className="lg:col-span-2 space-y-5">
                <div className="bg-card border border-border rounded-2xl p-6 sticky top-24">
                  <h3 className="font-display text-base font-bold text-foreground uppercase mb-1 flex items-center gap-2">
                    <Share2 size={16} className="text-primary" />
                    Your Join Code
                  </h3>
                  <p className="text-xs text-secondary-foreground mb-5">Share this with your group. Players enter it to join.</p>

                  <div className="bg-muted/60 rounded-xl p-4 mb-4 text-center">
                    <div className="font-display text-5xl font-extrabold text-foreground tracking-[0.25em] mb-2 tabular-nums">{joinCode}</div>
                    <button type="button" onClick={copyCode} className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 font-semibold transition-colors">
                      {codeCopied ? <Check size={13} /> : <Copy size={13} />}
                      {codeCopied ? 'Copied!' : 'Copy code'}
                    </button>
                  </div>

                  <div className="bg-secondary/50 rounded-lg px-3 py-2 mb-4">
                    <div className="text-xs text-muted-foreground">League name</div>
                    <div className="text-sm font-semibold text-foreground truncate">
                      {leagueName || <span className="text-muted-foreground italic">Enter a name above…</span>}
                    </div>
                  </div>

                  <div className="mb-4">
                    <div className="text-xs font-medium text-muted-foreground mb-1.5">Share link</div>
                    <div className="flex items-center gap-2 bg-input border border-border rounded-lg px-3 py-2">
                      <span className="text-xs text-muted-foreground truncate flex-1">{shareLink}</span>
                      <button type="button" onClick={copyLink} className="text-primary hover:text-primary/80 transition-colors flex-shrink-0">
                        {linkCopied ? <Check size={14} /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 text-sm font-semibold text-[#25D366] hover:bg-[#25D366]/25 transition-all duration-150"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    Share on WhatsApp
                  </a>

                  {selectedTier === 'premium' && (
                    <div className="mt-4 flex items-center gap-2 bg-accent/10 border border-accent/25 rounded-lg px-3 py-2">
                      <Zap size={13} className="text-accent" />
                      <span className="text-xs text-accent font-semibold">Premium League · Unlimited Players</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>
        </div>
      </div>

      {showFanPassModal && (
        <FanPassModal
          onClose={() => {
            setShowFanPassModal(false);
            if (!canCreate) {
              router.push('/my-leagues');
            }
          }}
          onUpgrade={() => {
            router.push('/payment?plan=fan-pass&returnTo=create-league-form');
          }}
        />
      )}
    </>
  );
}