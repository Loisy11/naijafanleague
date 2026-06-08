'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ChevronRight, Star, MessageCircle, Users, Shield, CheckCircle,
  X, AlertCircle, ArrowLeft, Lock, Clock,
} from 'lucide-react';
import { setFanPass } from '@/lib/leagueSession';

// ─── Types ────────────────────────────────────────────────────────────────────

type UpgradeType = 'fan-pass' | 'banter-unlock' | 'league-premium';

interface Plan {
  id: UpgradeType;
  name: string;
  price: number;
  icon: React.ReactNode;
  tagline: string;
  features: string[];
  badge?: string;
  color: string;
  bgColor: string;
  borderColor: string;
  tierLabel: string;
  tierIcon: React.ReactNode;
}

type PaymentStatus = 'idle' | 'pending' | 'processing' | 'verifying' | 'success' | 'failed';

// ─── Persisted payment state — uses sessionStorage (tab-scoped, no persistence needed) ──

const STORAGE_KEY = 'nfl_payment_state';

interface PersistedPaymentState {
  status: PaymentStatus;
  reference: string;
  upgradeType: UpgradeType;
  leagueId?: string;
  returnTo?: string;
  timestamp: number;
}

function savePaymentState(state: PersistedPaymentState) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // Also write to localStorage as fallback for success page
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function loadPaymentState(): PersistedPaymentState | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: PersistedPaymentState = JSON.parse(raw);
    // Expire after 30 minutes
    if (Date.now() - parsed.timestamp > 30 * 60 * 1000) {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearPaymentState() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

// Track verified references — backed by Supabase verified_payment_refs table
// localStorage is used as a fast synchronous cache
const VERIFIED_REFS_KEY = 'nfl_verified_refs';

function isRefVerified(ref: string): boolean {
  try {
    const raw = localStorage.getItem(VERIFIED_REFS_KEY);
    if (!raw) return false;
    const refs: string[] = JSON.parse(raw);
    return refs.includes(ref);
  } catch {
    return false;
  }
}

function markRefVerified(ref: string, playerId?: string) {
  // Update local cache
  try {
    const raw = localStorage.getItem(VERIFIED_REFS_KEY);
    const refs: string[] = raw ? JSON.parse(raw) : [];
    if (!refs.includes(ref)) {
      refs.push(ref);
      localStorage.setItem(VERIFIED_REFS_KEY, JSON.stringify(refs.slice(-20)));
    }
  } catch { /* ignore */ }

  // Persist to Supabase
  import('@/lib/supabase/client').then(({ createClient }) => {
    const supabase = createClient();
    supabase
      .from('verified_payment_refs')
      .upsert({ reference: ref, player_id: playerId ?? null }, { onConflict: 'reference', ignoreDuplicates: true })
      .then(() => {});
  });
}

// Async check against Supabase (used on page load to sync local cache)
async function syncVerifiedRefsFromSupabase(refs: string[]): Promise<void> {
  if (refs.length === 0) return;
  try {
    const { createClient } = await import('@/lib/supabase/client');
    const supabase = createClient();
    const { data } = await supabase
      .from('verified_payment_refs')
      .select('reference')
      .in('reference', refs);
    if (data && data.length > 0) {
      const dbRefs = data.map((r: any) => r.reference as string);
      const merged = Array.from(new Set([...refs, ...dbRefs]));
      localStorage.setItem(VERIFIED_REFS_KEY, JSON.stringify(merged.slice(-20)));
    }
  } catch { /* non-fatal */ }
}

// ─── Plans ────────────────────────────────────────────────────────────────────

const PLANS: Plan[] = [
  {
    id: 'fan-pass',
    name: 'Fan Pass',
    price: 1500,
    icon: <Star size={20} className="fill-amber-400 text-amber-400" />,
    tagline: 'Unlock the full NaijaFanLeague experience',
    badge: 'Best Value',
    features: [
      'Join unlimited leagues',
      'Create unlimited leagues',
      'Unlimited banter messages across all leagues',
      'Fan Pass badge on every leaderboard',
      'Priority support',
    ],
    color: 'text-amber-400',
    bgColor: 'bg-amber-400/10',
    borderColor: 'border-amber-400/40',
    tierLabel: 'Fan Pass',
    tierIcon: <Star size={18} className="fill-amber-400 text-amber-400" />,
  },
  {
    id: 'banter-unlock',
    name: 'Banter Unlock',
    price: 500,
    icon: <MessageCircle size={20} className="text-primary" />,
    tagline: 'Unlimited messages in this league only',
    features: [
      'Unlimited banter messages in this league',
      'No daily or matchday limits',
      'One-time payment per league',
    ],
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    borderColor: 'border-primary/30',
    tierLabel: 'Banter Unlock',
    tierIcon: <MessageCircle size={18} className="text-primary" />,
  },
  {
    id: 'league-premium',
    name: 'League Premium',
    price: 1500,
    icon: <Star size={20} className="fill-amber-400 text-amber-400" />,
    tagline: 'Unlimited players for your league',
    features: [
      'Unlimited players per league',
      'Custom badge on share cards',
      'Trophy icon for league winner',
      'Priority in league directory',
    ],
    color: 'text-amber-400',
    bgColor: 'bg-amber-400/10',
    borderColor: 'border-amber-400/40',
    tierLabel: 'League Premium',
    tierIcon: <Star size={18} className="fill-amber-400 text-amber-400" />,
  },
];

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
    script.onerror = () => setLoaded(false);
    document.body.appendChild(script);
  }, []);

  return loaded;
}

// ─── Pending Screen (popup closed) ───────────────────────────────────────────

function PendingScreen({
  reference,
  onRetry,
  onCancel,
}: {
  reference: string;
  onRetry: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-20 h-20 rounded-full bg-amber-400/15 border-2 border-amber-400/40 flex items-center justify-center mb-6">
        <Clock size={36} className="text-amber-400" />
      </div>
      <h2 className="font-display text-2xl font-extrabold text-foreground uppercase mb-2">
        Payment Pending
      </h2>
      <p className="text-secondary-foreground text-sm mb-1">
        You closed the payment window before completing.
      </p>
      {reference && (
        <p className="text-xs text-muted-foreground mb-6">
          Reference: <span className="font-mono text-foreground">{reference}</span>
        </p>
      )}
      <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm mt-4">
        <button
          onClick={onRetry}
          className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 active:scale-95 transition-all"
        >
          Try Again
        </button>
        <button
          onClick={onCancel}
          className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

// ─── Verifying Screen ─────────────────────────────────────────────────────────

function VerifyingScreen({ reference }: { reference: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center mb-6">
        <div className="w-10 h-10 border-[3px] border-primary border-t-transparent rounded-full animate-spin" />
      </div>
      <h2 className="font-display text-2xl font-extrabold text-foreground uppercase mb-2">
        Verifying Payment…
      </h2>
      <p className="text-secondary-foreground text-sm mb-1">
        Confirming your transaction with Paystack
      </p>
      {reference && (
        <p className="text-xs text-muted-foreground">
          Ref: <span className="font-mono text-foreground">{reference}</span>
        </p>
      )}
      <p className="text-xs text-muted-foreground mt-4">This usually takes a few seconds…</p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PaymentContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const queryPlan = searchParams.get('plan') as UpgradeType | null;
  const queryType = searchParams.get('type') as UpgradeType | null;
  const returnTo = searchParams.get('returnTo');
  const leagueIdParam = searchParams.get('leagueId') ?? undefined;
  const playerIdParam = searchParams.get('playerId') ?? undefined;

  // Resolve initial plan from query params
  const resolvedPlan = (queryType || queryPlan) as UpgradeType | null;

  const [selectedPlan, setSelectedPlan] = useState<UpgradeType>(
    resolvedPlan && PLANS.find((p) => p.id === resolvedPlan) ? resolvedPlan : 'fan-pass'
  );
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<PaymentStatus>('idle');
  const [currentRef, setCurrentRef] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const paystackLoaded = usePaystackScript();

  // Track if component is still mounted to avoid state updates after unmount
  const isMounted = useRef(true);
  // Track if Paystack popup is currently open to prevent double-open
  const paystackOpen = useRef(false);
  // Track the active plan at time of payment (avoids stale closure)
  const activePlanRef = useRef<UpgradeType>(selectedPlan);
  // Prevent multiple simultaneous verification calls
  const verificationInProgress = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  // ── Hydration: restore persisted state ──────────────────────────────────
  useEffect(() => {
    setHydrated(true);
    const saved = loadPaymentState();
    if (!saved) return;

    // If we have a saved verifying/processing state, resume it
    if (saved.status === 'verifying' && saved.reference) {
      // Prevent re-running if already in progress
      if (verificationInProgress.current) return;
      setCurrentRef(saved.reference);
      setStatus('verifying');
      // Re-trigger verification in case page was refreshed mid-verify
      resumeVerification(saved.reference, saved.upgradeType, saved.leagueId, saved.returnTo);
    } else if (saved.status === 'pending' && saved.reference) {
      setCurrentRef(saved.reference);
      setStatus('pending');
    }
    // success/failed states redirect immediately — don't restore them
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep activePlanRef in sync
  useEffect(() => {
    activePlanRef.current = selectedPlan;
  }, [selectedPlan]);

  const visiblePlans = PLANS.filter((p) =>
    resolvedPlan === 'league-premium' ? p.id !== 'banter-unlock' : p.id !== 'league-premium'
  );

  const plan = PLANS.find((p) => p.id === selectedPlan)!;

  const formatPrice = (amount: number) => {
    const str = String(Math.floor(amount));
    let result = '';
    for (let i = 0; i < str.length; i++) {
      if (i > 0 && (str.length - i) % 3 === 0) result += ',';
      result += str[i];
    }
    return result;
  };

  // ── Resume verification after page refresh ───────────────────────────────
  const resumeVerification = useCallback(
    async (
      reference: string,
      upgradeType: UpgradeType,
      leagueId?: string,
      savedReturnTo?: string
    ) => {
      // Prevent duplicate simultaneous calls
      if (verificationInProgress.current) return;
      verificationInProgress.current = true;

      // Check localStorage duplicate guard
      if (isRefVerified(reference)) {
        // Already verified — go straight to success
        clearPaymentState();
        verificationInProgress.current = false;
        if (upgradeType === 'fan-pass') setFanPass(true);
        const params = new URLSearchParams({ type: upgradeType, ref: reference });
        if (leagueId) params.set('leagueId', leagueId);
        if (savedReturnTo) params.set('returnTo', savedReturnTo);
        router.replace(`/payment/success?${params.toString()}`);
        return;
      }

      try {
        const res = await fetch('/api/paystack/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reference, upgradeType, leagueId, playerId: playerIdParam }),
        });
        const data = await res.json();

        if (!isMounted.current) return;

        verificationInProgress.current = false;

        if (!res.ok || !data.success) {
          clearPaymentState();
          const params = new URLSearchParams({
            ref: reference,
            reason: data.error ?? 'Payment verification failed.',
          });
          if (savedReturnTo) params.set('returnTo', savedReturnTo);
          if (leagueId) params.set('leagueId', leagueId);
          router.replace(`/payment/failed?${params.toString()}`);
          return;
        }

        markRefVerified(reference, playerIdParam ?? undefined);
        clearPaymentState();
        if (upgradeType === 'fan-pass') setFanPass(true);

        const params = new URLSearchParams({ type: upgradeType, ref: reference });
        if (leagueId) params.set('leagueId', leagueId);
        if (savedReturnTo) params.set('returnTo', savedReturnTo);
        router.replace(`/payment/success?${params.toString()}`);
      } catch {
        if (!isMounted.current) return;
        verificationInProgress.current = false;
        clearPaymentState();
        const params = new URLSearchParams({
          ref: reference,
          reason: 'Could not verify payment. Please contact support.',
        });
        if (savedReturnTo) params.set('returnTo', savedReturnTo);
        router.replace(`/payment/failed?${params.toString()}`);
      }
    },
    [playerIdParam, router]
  );

  // ── Server-side verification ─────────────────────────────────────────────
  const verifyPayment = useCallback(
    async (reference: string, planAtPayment: UpgradeType) => {
      // Prevent duplicate verification for same reference (localStorage-backed)
      if (isRefVerified(reference)) {
        console.warn('Duplicate payment attempt blocked for ref:', reference);
        clearPaymentState();
        if (planAtPayment === 'fan-pass') setFanPass(true);
        const params = new URLSearchParams({ type: planAtPayment, ref: reference });
        if (leagueIdParam) params.set('leagueId', leagueIdParam);
        if (returnTo) params.set('returnTo', returnTo);
        router.push(`/payment/success?${params.toString()}`);
        return;
      }

      // Prevent duplicate simultaneous calls
      if (verificationInProgress.current) return;
      verificationInProgress.current = true;

      if (isMounted.current) {
        setStatus('verifying');
        savePaymentState({
          status: 'verifying',
          reference,
          upgradeType: planAtPayment,
          leagueId: leagueIdParam,
          returnTo: returnTo ?? undefined,
          timestamp: Date.now(),
        });
      }

      try {
        const res = await fetch('/api/paystack/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reference,
            upgradeType: planAtPayment,
            leagueId: leagueIdParam,
            playerId: playerIdParam,
          }),
        });

        const data = await res.json();

        if (!isMounted.current) return;

        verificationInProgress.current = false;

        if (!res.ok || !data.success) {
          const errMsg = data.error ?? 'Payment verification failed. Contact support with your reference.';
          clearPaymentState();
          const params = new URLSearchParams({ ref: reference, reason: errMsg });
          if (returnTo) params.set('returnTo', returnTo);
          if (leagueIdParam) params.set('leagueId', leagueIdParam);
          router.push(`/payment/failed?${params.toString()}`);
          return;
        }

        // Mark as verified in localStorage to prevent duplicates
        markRefVerified(reference, playerIdParam ?? undefined);
        clearPaymentState();

        // Update fan pass state for immediate UI feedback
        if (planAtPayment === 'fan-pass') {
          setFanPass(true);
        }

        // Redirect to success page
        const params = new URLSearchParams({
          type: planAtPayment,
          ref: reference,
        });
        if (leagueIdParam) params.set('leagueId', leagueIdParam);
        if (returnTo) params.set('returnTo', returnTo);
        router.push(`/payment/success?${params.toString()}`);
      } catch (err) {
        console.error('Verify error:', err);
        if (!isMounted.current) return;
        verificationInProgress.current = false;
        clearPaymentState();
        const params = new URLSearchParams({
          ref: reference,
          reason: 'Could not verify payment. Please contact support with your reference.',
        });
        if (returnTo) params.set('returnTo', returnTo);
        if (leagueIdParam) params.set('leagueId', leagueIdParam);
        router.push(`/payment/failed?${params.toString()}`);
      }
    },
    [leagueIdParam, playerIdParam, returnTo, router]
  );

  const handlePay = useCallback(() => {
    if (!email.trim() || !name.trim()) {
      setErrorMsg('Please enter your name and email to continue.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setErrorMsg('');

    if (!paystackLoaded || !window.PaystackPop) {
      setErrorMsg('Payment gateway is loading. Please try again in a moment.');
      return;
    }

    // Prevent double-open
    if (paystackOpen.current) return;

    const planAtPayment = activePlanRef.current;
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    const ref = `NFL-${ts}-${rand}`;

    setCurrentRef(ref);
    setStatus('processing');
    paystackOpen.current = true;

    // Persist processing state so refresh doesn't lose context
    savePaymentState({
      status: 'processing',
      reference: ref,
      upgradeType: planAtPayment,
      leagueId: leagueIdParam,
      returnTo: returnTo ?? undefined,
      timestamp: Date.now(),
    });

    const handler = window.PaystackPop.setup({
      key: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY!,
      email: email.trim(),
      amount: (PLANS.find((p) => p.id === planAtPayment)?.price ?? 1500) * 100,
      currency: 'NGN',
      ref,
      metadata: {
        custom_fields: [
          { display_name: 'Player Name', variable_name: 'player_name', value: name.trim() },
          { display_name: 'Upgrade Type', variable_name: 'upgrade_type', value: planAtPayment },
          { display_name: 'League ID', variable_name: 'league_id', value: leagueIdParam ?? '' },
          { display_name: 'Player ID', variable_name: 'player_id', value: playerIdParam ?? '' },
        ],
      },
      callback: (transaction: { reference: string }) => {
        paystackOpen.current = false;
        // Paystack popup closed with success — immediately verify server-side
        verifyPayment(transaction.reference || ref, planAtPayment);
      },
      onClose: () => {
        paystackOpen.current = false;
        if (!isMounted.current) return;

        // Paystack test mode sometimes fires onClose instead of callback after
        // a successful payment. Check the DB before treating this as a cancellation.
        setTimeout(() => {
          fetch(`/api/paystack/check-payment?reference=${encodeURIComponent(ref)}`)
            .then((r) => r.json())
            .then((data) => {
              if (!isMounted.current) return;
              if (data.found && data.status === 'success') {
                // Payment actually succeeded — treat as callback
                verifyPayment(ref, planAtPayment);
              } else {
                // Genuine cancel/close — show pending state
                setStatus('pending');
                savePaymentState({
                  status: 'pending',
                  reference: ref,
                  upgradeType: planAtPayment,
                  leagueId: leagueIdParam,
                  returnTo: returnTo ?? undefined,
                  timestamp: Date.now(),
                });
              }
            })
            .catch(() => {
              if (!isMounted.current) return;
              setStatus('pending');
              savePaymentState({
                status: 'pending',
                reference: ref,
                upgradeType: planAtPayment,
                leagueId: leagueIdParam,
                returnTo: returnTo ?? undefined,
                timestamp: Date.now(),
              });
            });
        }, 2000);
      },
    });

    handler.openIframe();
  }, [email, name, paystackLoaded, leagueIdParam, playerIdParam, returnTo, verifyPayment]);

  const handleRetryFromPending = useCallback(() => {
    clearPaymentState();
    setStatus('idle');
    setCurrentRef('');
  }, []);

  const handleCancelFromPending = useCallback(() => {
    clearPaymentState();
    setStatus('idle');
    setCurrentRef('');
  }, []);

  // ── Verifying screen (full-page, no form) ────────────────────────────────
  if (status === 'verifying') {
    return (
      <div className="max-w-screen-sm mx-auto px-4 sm:px-6 py-8" suppressHydrationWarning>
        <VerifyingScreen reference={currentRef} />
      </div>
    );
  }

  // ── Pending screen (popup was closed) ───────────────────────────────────
  if (status === 'pending') {
    return (
      <div className="max-w-screen-sm mx-auto px-4 sm:px-6 py-8" suppressHydrationWarning>
        <PendingScreen
          reference={currentRef}
          onRetry={handleRetryFromPending}
          onCancel={handleCancelFromPending}
        />
      </div>
    );
  }

  // Don't render the form until hydrated (prevents flash of wrong state)
  if (!hydrated) {
    return (
      <div className="max-w-screen-sm mx-auto px-4 sm:px-6 py-8 flex items-center justify-center min-h-[300px]">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-screen-sm mx-auto px-4 sm:px-6 py-8" suppressHydrationWarning>
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/league-dashboard" className="hover:text-foreground transition-colors flex items-center gap-1">
          <ArrowLeft size={13} />
          Dashboard
        </Link>
        <ChevronRight size={14} />
        <span className="text-foreground">Upgrade</span>
      </div>

      {/* Header */}
      <div className="mb-8">
        <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase leading-none mb-1">
          Upgrade to Fan Pass
        </h1>
        <p className="text-secondary-foreground text-sm">
          Choose your upgrade and pay securely in NGN via Paystack
        </p>
      </div>

      {/* Plan selector */}
      <div className="space-y-3 mb-8">
        {visiblePlans.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelectedPlan(p.id)}
            disabled={status === 'processing'}
            className={`w-full text-left rounded-2xl border-2 p-4 transition-all duration-150 ${
              selectedPlan === p.id
                ? `${p.borderColor} ${p.bgColor}`
                : 'border-border bg-card hover:border-primary/30'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all ${
                selectedPlan === p.id ? 'border-primary bg-primary' : 'border-border'
              }`}>
                {selectedPlan === p.id && <div className="w-2 h-2 rounded-full bg-white" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  {p.icon}
                  <span className="font-display text-base font-bold text-foreground uppercase">{p.name}</span>
                  {p.badge && (
                    <span className="text-xs font-bold text-amber-400 bg-amber-400/15 px-2 py-0.5 rounded-full">
                      {p.badge}
                    </span>
                  )}
                  <span className={`ml-auto font-display text-xl font-extrabold ${p.color} tabular-nums`}>
                    ₦{formatPrice(p.price)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mb-3">{p.tagline}</p>
                <ul className="space-y-1.5">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-foreground">
                      <CheckCircle size={12} className="text-success flex-shrink-0 mt-0.5" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Order summary */}
      <div className="bg-card border border-border rounded-2xl p-4 mb-6">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">Order Summary</p>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-foreground">{plan.name}</span>
          <span className="text-sm font-semibold text-foreground tabular-nums">₦{formatPrice(plan.price)}</span>
        </div>
        {leagueIdParam && (
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">League</span>
            <span className="text-xs font-mono text-muted-foreground truncate max-w-[160px]">{leagueIdParam}</span>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-border pt-2 mt-2">
          <span className="text-sm font-bold text-foreground">Total</span>
          <span className="font-display text-lg font-extrabold text-foreground tabular-nums">₦{formatPrice(plan.price)}</span>
        </div>
        <p className="text-xs text-muted-foreground mt-2">One-time payment · No recurring charges</p>
      </div>

      {/* Contact details */}
      <div className="space-y-3 mb-6">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Your Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Chukwuemeka Obi"
            disabled={status === 'processing'}
            className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50"
            suppressHydrationWarning
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Email Address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            disabled={status === 'processing'}
            className="w-full bg-card border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50"
            suppressHydrationWarning
          />
          <p className="text-xs text-muted-foreground mt-1">Used for payment receipt only</p>
        </div>
      </div>

      {/* Error */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 bg-destructive/10 border border-destructive/30 rounded-xl p-3 mb-4">
          <AlertCircle size={15} className="text-destructive flex-shrink-0 mt-0.5" />
          <p className="text-sm text-foreground">{errorMsg}</p>
          <button onClick={() => setErrorMsg('')} className="ml-auto text-muted-foreground hover:text-foreground">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Pay button — disabled after success, during processing, or while gateway loads */}
      <button
        onClick={handlePay}
        disabled={status === 'processing' || status === 'success' || !paystackLoaded}
        className={`w-full py-4 rounded-2xl font-display text-base font-extrabold uppercase tracking-wide transition-all duration-150 flex items-center justify-center gap-2 ${
          status === 'processing' || status === 'success' || !paystackLoaded ?'bg-muted text-muted-foreground cursor-not-allowed' :'gradient-gold text-accent-foreground hover:opacity-90 active:scale-95 shadow-lg shadow-accent/20'
        }`}
      >
        {!paystackLoaded ? (
          <>
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            Loading gateway…
          </>
        ) : (
          <>
            <Lock size={16} />
            Pay ₦{formatPrice(plan.price)} Securely
          </>
        )}
      </button>

      {/* Trust badges */}
      <div className="flex items-center justify-center gap-4 mt-4 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Shield size={12} className="text-success" />
          Secured by Paystack
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock size={12} />
          256-bit SSL
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users size={12} />
          Trusted by 1M+ Nigerians
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground mt-4">
        By paying you agree to our{' '}
        <Link href="/" className="text-primary hover:underline">Terms of Service</Link>
        {' '}and{' '}
        <Link href="/" className="text-primary hover:underline">Privacy Policy</Link>
      </p>
    </div>
  );
}