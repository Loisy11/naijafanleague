'use client';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  CheckCircle,
  Star,
  MessageCircle,
  ArrowRight,
  Trophy,
  Zap,
  Users,
  Shield,
  Home,
  Plus,
  ChevronRight,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type UpgradeType = 'fan-pass' | 'banter-unlock' | 'league-premium' | 'onboarding';
type PageState = 'verifying' | 'confirming' | 'success' | 'failed';

interface CheckPaymentResponse {
  found: boolean;
  status: string | null;
  reference?: string;
  upgradeType?: UpgradeType;
  amount?: number;
  verifiedAt?: string;
  leagueId?: string;
  playerId?: string;
  error?: string;
  // Onboarding-specific
  email?: string;
  fullName?: string;
  leagueCode?: string;
  onboardingUserId?: string;
  onboardingUser?: { id: string; email: string; name: string | null } | null;
}

interface TierConfig {
  label: string;
  tagline: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ReactNode;
  nextSteps: { icon: React.ReactNode; title: string; description: string }[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const INITIAL_POLL_INTERVAL_MS = 2000;   // first few polls are fast
const MAX_POLL_INTERVAL_MS = 10000;      // cap backoff at 10 s
const BACKOFF_MULTIPLIER = 1.5;          // exponential growth factor
const TIMEOUT_THRESHOLD_MS = 60000;      // show "confirming" state after 60 s
const HARD_FAIL_THRESHOLD_MS = 120000;   // hard fail after 2 min total

// ─── Tier Configs ─────────────────────────────────────────────────────────────

const TIER_CONFIGS: Record<UpgradeType, TierConfig> = {
  'onboarding': {
    label: 'Welcome to NaijaFanLeague!',
    tagline: 'Your account is ready — start predicting',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    borderColor: 'border-primary/30',
    icon: <Trophy size={28} className="text-primary" />,
    nextSteps: [
      {
        icon: <Users size={16} className="text-primary" />,
        title: 'Join or create a league',
        description: 'Compete with friends in a private league',
      },
      {
        icon: <Zap size={16} className="text-primary" />,
        title: 'Predict match scores',
        description: 'Submit your predictions before kickoff',
      },
      {
        icon: <MessageCircle size={16} className="text-primary" />,
        title: 'Unlimited banter',
        description: 'No daily limits — talk as much as you want',
      },
      {
        icon: <Star size={16} className="text-amber-400" />,
        title: 'Fan Pass badge',
        description: 'Your badge shows on every leaderboard',
      },
    ],
  },
  'fan-pass': {
    label: 'Fan Pass',
    tagline: 'Your league is now premium',
    color: 'text-amber-400',
    bgColor: 'bg-amber-400/10',
    borderColor: 'border-amber-400/40',
    icon: <Star size={28} className="fill-amber-400 text-amber-400" />,
    nextSteps: [
      {
        icon: <Users size={16} className="text-primary" />,
        title: 'Join unlimited leagues',
        description: 'Explore and join as many leagues as you want',
      },
      {
        icon: <MessageCircle size={16} className="text-primary" />,
        title: 'Unlimited banter',
        description: 'No daily limits — talk as much as you want',
      },
      {
        icon: <Trophy size={16} className="text-amber-400" />,
        title: 'Fan Pass badge',
        description: 'Your badge now shows on every leaderboard',
      },
      {
        icon: <Zap size={16} className="text-primary" />,
        title: 'Create unlimited leagues',
        description: 'Start your own leagues and invite friends',
      },
    ],
  },
  'banter-unlock': {
    label: 'Banter Unlock',
    tagline: 'Unlimited messages in this league',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    borderColor: 'border-primary/30',
    icon: <MessageCircle size={28} className="text-primary" />,
    nextSteps: [
      {
        icon: <MessageCircle size={16} className="text-primary" />,
        title: 'Unlimited messages',
        description: 'No daily or matchday limits in this league',
      },
      {
        icon: <Zap size={16} className="text-primary" />,
        title: 'Instant activation',
        description: 'Your banter unlock is live right now',
      },
      {
        icon: <Shield size={16} className="text-primary" />,
        title: 'One-time payment',
        description: 'No recurring charges — ever',
      },
    ],
  },
  'league-premium': {
    label: 'League Premium',
    tagline: 'Your league is now premium',
    color: 'text-amber-400',
    bgColor: 'bg-amber-400/10',
    borderColor: 'border-amber-400/40',
    icon: <Star size={28} className="fill-amber-400 text-amber-400" />,
    nextSteps: [
      {
        icon: <Users size={16} className="text-primary" />,
        title: 'Unlimited players',
        description: 'No cap on how many players can join',
      },
      {
        icon: <Trophy size={16} className="text-amber-400" />,
        title: 'Trophy for the winner',
        description: 'League winner gets a trophy icon on their profile',
      },
      {
        icon: <Star size={16} className="text-amber-400" />,
        title: 'Custom badge on share cards',
        description: 'Premium badge on every share card from your league',
      },
      {
        icon: <Zap size={16} className="text-primary" />,
        title: 'Priority in league directory',
        description: 'Your league ranks higher for new players to discover',
      },
    ],
  },
};

// ─── Animated Check ───────────────────────────────────────────────────────────

function AnimatedCheck() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <div
      className={`relative w-24 h-24 transition-all duration-500 ${
        visible ? 'opacity-100 scale-100' : 'opacity-0 scale-75'
      }`}
    >
      <div className="absolute inset-0 rounded-full bg-success/10 animate-pulse" />
      <div className="absolute inset-2 rounded-full bg-success/15 border border-success/30" />
      <div className="absolute inset-4 rounded-full bg-success/20 border-2 border-success/50 flex items-center justify-center">
        <CheckCircle size={28} className="text-success" />
      </div>
    </div>
  );
}

// ─── Verifying State ──────────────────────────────────────────────────────────

function VerifyingState({ attempt, maxAttempts }: { attempt: number; maxAttempts: number }) {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] blob-primary opacity-40" />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-sm w-full text-center">
        <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center">
          <Loader2 size={32} className="text-primary animate-spin" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-extrabold text-foreground uppercase mb-2">
            Verifying Payment…
          </h2>
          <p className="text-sm text-muted-foreground">
            Confirming your transaction with our server. This usually takes a few seconds.
          </p>
        </div>
        {attempt > 3 && (
          <p className="text-xs text-muted-foreground bg-muted px-4 py-2 rounded-xl">
            Still checking… ({attempt}/{maxAttempts})
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Confirming State (webhook delayed) ──────────────────────────────────────

function ConfirmingState({
  reference,
  elapsed,
  onRetry,
}: {
  reference: string;
  elapsed: number;
  onRetry: () => void;
}) {
  const router = useRouter();
  const secondsLeft = Math.max(0, Math.ceil((HARD_FAIL_THRESHOLD_MS - elapsed) / 1000));

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] blob-primary opacity-30" />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-sm w-full text-center">
        {/* Pulsing amber ring */}
        <div className="relative w-24 h-24">
          <div className="absolute inset-0 rounded-full bg-amber-400/10 animate-pulse" />
          <div className="absolute inset-2 rounded-full bg-amber-400/15 border border-amber-400/30" />
          <div className="absolute inset-4 rounded-full bg-amber-400/20 border-2 border-amber-400/50 flex items-center justify-center">
            <Loader2 size={28} className="text-amber-400 animate-spin" />
          </div>
        </div>

        <div>
          <h2 className="font-display text-2xl font-extrabold text-foreground uppercase mb-2">
            Payment Confirming…
          </h2>
          <p className="text-sm text-muted-foreground mb-3">
            Your payment was received but our server is still processing the confirmation.
            This can take up to a minute with some banks.
          </p>
          {reference && (
            <p className="text-xs text-muted-foreground">
              Reference:{' '}
              <span className="font-mono text-foreground/80 bg-muted px-1.5 py-0.5 rounded">
                {reference}
              </span>
            </p>
          )}
        </div>

        {/* Countdown pill */}
        <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-amber-400/10 border border-amber-400/30">
          <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-xs text-amber-400 font-semibold">
            Still checking… retrying automatically ({secondsLeft}s remaining)
          </span>
        </div>

        <div className="w-full flex flex-col gap-3">
          <button
            onClick={onRetry}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl gradient-primary text-primary-foreground font-display font-bold text-sm uppercase tracking-wide hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            <RefreshCw size={15} />
            Check Now
          </button>
          <button
            onClick={() => router.push('/league-dashboard')}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 hover:bg-primary/5 transition-all"
          >
            <Home size={14} />
            Return to Dashboard
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          If you were charged, your access will activate automatically once confirmed.
        </p>
      </div>
    </div>
  );
}

// ─── Failed State ─────────────────────────────────────────────────────────────

function FailedState({
  reference,
  onRetry,
}: {
  reference: string;
  onRetry: () => void;
}) {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] blob-primary opacity-20" />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-6 max-w-sm w-full text-center">
        <div className="w-20 h-20 rounded-full bg-destructive/10 border-2 border-destructive/30 flex items-center justify-center">
          <AlertCircle size={32} className="text-destructive" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-extrabold text-foreground uppercase mb-2">
            Payment Not Confirmed
          </h2>
          <p className="text-sm text-muted-foreground mb-3">
            We could not confirm your payment yet. This may be due to a processing delay.
          </p>
          {reference && (
            <p className="text-xs text-muted-foreground">
              Reference:{' '}
              <span className="font-mono text-foreground/80 bg-muted px-1.5 py-0.5 rounded">
                {reference}
              </span>
            </p>
          )}
        </div>
        <div className="w-full flex flex-col gap-3">
          <button
            onClick={onRetry}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl gradient-primary text-primary-foreground font-display font-bold text-sm uppercase tracking-wide hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            <RefreshCw size={15} />
            Retry Verification
          </button>
          <button
            onClick={() => router.push('/league-dashboard')}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 hover:bg-primary/5 transition-all"
          >
            <Home size={14} />
            Return to Dashboard
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          If you were charged, please contact support with your reference number.
        </p>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // Extract reference from URL — this is the ONLY source of truth
  const reference = (searchParams.get('reference') ?? searchParams.get('ref') ?? '').trim();

  // Optional URL hints (used only for UI display fallback, not for access unlock)
  const upgradeTypeHint = (searchParams.get('type') as UpgradeType) ?? 'fan-pass';
  const returnTo = searchParams.get('returnTo');
  const leagueIdHint = searchParams.get('leagueId') ?? undefined;

  // ── State ──────────────────────────────────────────────────────────────────
  const [pageState, setPageState] = useState<PageState>('verifying');
  const [txData, setTxData] = useState<CheckPaymentResponse | null>(null);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [stepsVisible, setStepsVisible] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [countdown, setCountdown] = useState(3);

  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollAttemptRef = useRef(0);
  const isMountedRef = useRef(true);
  const startTimeRef = useRef<number>(Date.now());
  const currentIntervalRef = useRef<number>(INITIAL_POLL_INTERVAL_MS);
  const pageStateRef = useRef<PageState>('verifying');
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Keep pageStateRef in sync with pageState
  useEffect(() => {
    pageStateRef.current = pageState;
  }, [pageState]);

  // ── Navigate based on returnTo param ─────────────────────────────────────
  const navigateToDestination = useCallback((txLeagueId?: string | null) => {
    const leagueId = txLeagueId ?? leagueIdHint;
    switch (returnTo) {
      case 'league-dashboard':
        router.push(leagueId ? `/league-dashboard?league=${leagueId}` : '/league-dashboard');
        break;
      case 'predict': router.push('/predict');
        break;
      case 'rankings': router.push('/rankings');
        break;
      case 'onboarding':
        router.push(leagueId ? `/league-dashboard?league=${leagueId}` : '/');
        break;
      case 'banter':
        router.push(leagueId ? `/league-dashboard?league=${leagueId}#banter` : '/league-dashboard');
        break;
      default:
        router.push('/');
    }
  }, [returnTo, leagueIdHint, router]);

  // ── Poll /api/paystack/check-payment with exponential backoff ─────────────
  const checkPayment = useCallback(async (): Promise<void> => {
    if (!isMountedRef.current) return;

    // No reference in URL — immediately fail
    if (!reference) {
      setPageState('failed');
      pageStateRef.current = 'failed';
      return;
    }

    pollAttemptRef.current += 1;
    setPollAttempt(pollAttemptRef.current);

    const elapsed = Date.now() - startTimeRef.current;
    setElapsedMs(elapsed);

    // Hard fail after 2 minutes total
    if (elapsed >= HARD_FAIL_THRESHOLD_MS) {
      setPageState('failed');
      pageStateRef.current = 'failed';
      return;
    }

    try {
      const res = await fetch(
        `/api/paystack/check-payment?reference=${encodeURIComponent(reference)}`
      );
      const data: CheckPaymentResponse = await res.json();

      if (!isMountedRef.current) return;

      console.log('Check payment response:', data);

      if (data.status === 'success') {
        // ✅ Supabase confirms success — show success UI
        setTxData(data);
        setPageState('success');
        pageStateRef.current = 'success';
        // Clear transient payment state from sessionStorage
        try {
          sessionStorage.removeItem('nfl_payment_state');
          localStorage.removeItem('nfl_payment_state');
        } catch {
          // ignore
        }
        return;
      }

      // On the 3rd poll attempt, actively call the verify endpoint to record
      // the transaction in case the webhook hasn't fired yet
      if (pollAttemptRef.current === 3) {
        try {
          // Read from sessionStorage first, then localStorage as fallback
          const savedState = (() => {
            try {
              const raw = sessionStorage.getItem('nfl_payment_state') ?? localStorage.getItem('nfl_payment_state');
              return raw ? JSON.parse(raw) : null;
            } catch {
              return null;
            }
          })();

          const verifyPayload = {
            reference,
            upgradeType: savedState?.upgradeType ?? upgradeTypeHint ?? 'fan-pass',
            leagueId: savedState?.leagueId ?? leagueIdHint ?? undefined,
            playerId: savedState?.playerId ?? undefined,
          };

          const verifyRes = await fetch('/api/paystack/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(verifyPayload),
          });

          if (verifyRes.ok) {
            const verifyData = await verifyRes.json();
            if (verifyData.success && isMountedRef.current) {
              // Verify succeeded — poll once more immediately to get full tx data
              const checkRes = await fetch(
                `/api/paystack/check-payment?reference=${encodeURIComponent(reference)}`
              );
              const checkData: CheckPaymentResponse = await checkRes.json();
              if (checkData.status === 'success' && isMountedRef.current) {
                setTxData(checkData);
                setPageState('success');
                pageStateRef.current = 'success';
                try {
                  sessionStorage.removeItem('nfl_payment_state');
                  localStorage.removeItem('nfl_payment_state');
                } catch { /* ignore */ }
                return;
              }
            }
          }
        } catch {
          // Verify call failed — continue normal polling
        }
      }

      // After 60 s without confirmation, switch to "confirming" state
      const nowElapsed = Date.now() - startTimeRef.current;
      if (nowElapsed >= TIMEOUT_THRESHOLD_MS && pageStateRef.current !== 'confirming') {
        setPageState('confirming');
        pageStateRef.current = 'confirming';
      }

      // Compute next backoff interval (exponential, capped)
      currentIntervalRef.current = Math.min(
        currentIntervalRef.current * BACKOFF_MULTIPLIER,
        MAX_POLL_INTERVAL_MS
      );

      // Schedule next poll
      pollTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) checkPayment();
      }, currentIntervalRef.current);
    } catch {
      if (!isMountedRef.current) return;

      const nowElapsed = Date.now() - startTimeRef.current;

      // Hard fail after 2 minutes
      if (nowElapsed >= HARD_FAIL_THRESHOLD_MS) {
        setPageState('failed');
        pageStateRef.current = 'failed';
        return;
      }

      // Switch to confirming state after 60 s
      if (nowElapsed >= TIMEOUT_THRESHOLD_MS && pageStateRef.current !== 'confirming') {
        setPageState('confirming');
        pageStateRef.current = 'confirming';
      }

      // Exponential backoff on network errors too
      currentIntervalRef.current = Math.min(
        currentIntervalRef.current * BACKOFF_MULTIPLIER,
        MAX_POLL_INTERVAL_MS
      );

      pollTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) checkPayment();
      }, currentIntervalRef.current);
    }
  }, [reference]);

  // ── Start polling on mount ─────────────────────────────────────────────────
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    // Wait until reference is available from useSearchParams (async-ish in App Router)
    if (!reference) return;
    // Only initialize once — prevent double-firing if reference changes identity
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;

    isMountedRef.current = true;
    pollAttemptRef.current = 0;
    startTimeRef.current = Date.now();
    currentIntervalRef.current = INITIAL_POLL_INTERVAL_MS;
    checkPayment();

    return () => {
      isMountedRef.current = false;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  // ── Animate steps after success + start countdown ─────────────────────────
  useEffect(() => {
    if (pageState === 'success') {
      const t = setTimeout(() => setStepsVisible(true), 400);
      // Start 3-second countdown then auto-navigate
      setCountdown(3);
      countdownTimerRef.current = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
            // Auto-navigate after countdown
            const leagueId = txData?.leagueId ?? leagueIdHint;
            navigateToDestination(leagueId);
            return 0;
          }
          return c - 1;
        });
      }, 1000);
      return () => {
        clearTimeout(t);
        if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      };
    }
  }, [pageState, txData, leagueIdHint, navigateToDestination]);

  // ── Retry handler (manual "Check Now") ───────────────────────────────────
  const handleRetry = useCallback(() => {
    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    pollAttemptRef.current = 0;
    startTimeRef.current = Date.now();
    currentIntervalRef.current = INITIAL_POLL_INTERVAL_MS;
    setPollAttempt(0);
    setElapsedMs(0);
    setPageState('verifying');
    checkPayment();
  }, [checkPayment]);

  // ── Render: VERIFYING ─────────────────────────────────────────────────────
  if (pageState === 'verifying') {
    return <VerifyingState attempt={pollAttempt} maxAttempts={20} />;
  }

  // ── Render: CONFIRMING (webhook delayed > 60 s) ───────────────────────────
  if (pageState === 'confirming') {
    return (
      <ConfirmingState
        reference={reference}
        elapsed={elapsedMs}
        onRetry={handleRetry}
      />
    );
  }

  // ── Render: FAILED ────────────────────────────────────────────────────────
  if (pageState === 'failed') {
    return <FailedState reference={reference} onRetry={handleRetry} />;
  }

  // ── Render: SUCCESS ───────────────────────────────────────────────────────
  // Use upgrade type from Supabase data; fall back to URL hint only for display
  const upgradeType: UpgradeType =
    (txData?.upgradeType as UpgradeType) ?? upgradeTypeHint;
  const confirmedRef = txData?.reference ?? reference;
  const leagueId = txData?.leagueId ?? searchParams.get('leagueId');
  const isOnboarding = upgradeType === 'onboarding';
  const onboardingName = txData?.onboardingUser?.name ?? txData?.fullName ?? null;
  const onboardingLeagueCode = txData?.leagueCode ?? null;

  const tier = TIER_CONFIGS[upgradeType] ?? TIER_CONFIGS['fan-pass'];

  const handleContinue = () => {
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    navigateToDestination(leagueId);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] blob-primary opacity-60" />
        <div className="absolute bottom-0 right-0 w-[400px] h-[300px] blob-gold opacity-40" />
      </div>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-start px-4 pt-10 pb-16 max-w-lg mx-auto w-full">

        {/* Breadcrumb */}
        <div className="w-full flex items-center gap-2 text-xs text-muted-foreground mb-8">
          <Link href="/" className="hover:text-foreground transition-colors flex items-center gap-1">
            <Home size={12} />
            Home
          </Link>
          <ChevronRight size={12} />
          <Link href="/payment" className="hover:text-foreground transition-colors">Upgrade</Link>
          <ChevronRight size={12} />
          <span className="text-success font-medium">Success</span>
        </div>

        {/* Check animation */}
        <div className="flex flex-col items-center mb-6">
          <AnimatedCheck />
          <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase mt-5 mb-1 text-center">
            {isOnboarding
              ? onboardingName
                ? `Welcome, ${onboardingName.split(' ')[0]}! 🎉`
                : 'Welcome! 🎉' :'Payment Successful!'}
          </h1>
          <p className="text-secondary-foreground text-sm text-center">
            {isOnboarding
              ? 'Your account has been created. You\'re ready to play!' :'Your upgrade is now active — enjoy unlimited access'}
          </p>
          {confirmedRef && (
            <p className="text-xs text-muted-foreground mt-2">
              Transaction Ref:{' '}
              <span className="font-mono text-foreground/80 bg-muted px-1.5 py-0.5 rounded">
                {confirmedRef}
              </span>
            </p>
          )}
          {/* Supabase-confirmed badge */}
          <div className="flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-full bg-success/10 border border-success/30">
            <CheckCircle size={12} className="text-success" />
            <span className="text-xs text-success font-semibold">Verified by server</span>
          </div>

          {/* Transaction verification details */}
          {(confirmedRef || txData?.amount) && (
            <div className="w-full mt-4 bg-muted/50 border border-border rounded-xl px-4 py-3 text-left">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <CheckCircle size={11} className="text-success" />
                Supabase Record Confirmed
              </p>
              <div className="space-y-1.5">
                {confirmedRef && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">Transaction ID</span>
                    <span className="font-mono text-xs text-foreground bg-background px-2 py-0.5 rounded border border-border truncate max-w-[180px]">
                      {confirmedRef}
                    </span>
                  </div>
                )}
                {txData?.amount != null && (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">Amount Recorded</span>
                    <span className="text-xs font-bold text-success">
                      ₦{(txData.amount / 100).toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Countdown banner */}
        <div className="w-full mb-5 flex items-center gap-3 bg-primary/5 border border-primary/25 rounded-xl px-4 py-3">
          <Loader2 size={16} className="text-primary animate-spin flex-shrink-0" />
          <p className="text-sm text-foreground flex-1">
            Returning you in <span className="font-bold text-primary">{countdown}</span>…
          </p>
          <button
            onClick={handleContinue}
            className="flex-shrink-0 flex items-center gap-1.5 bg-primary text-primary-foreground text-xs font-bold px-3 py-1.5 rounded-lg hover:opacity-90 active:scale-95 transition-all"
          >
            Continue
            <ArrowRight size={12} />
          </button>
        </div>

        {/* Tier badge */}
        <div
          className={`flex items-center gap-3 px-6 py-4 rounded-2xl border-2 ${tier.borderColor} ${tier.bgColor} mb-6 w-full`}
        >
          {tier.icon}
          <div>
            <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
              Your new tier
            </p>
            <p className={`font-display text-2xl font-extrabold uppercase ${tier.color}`}>
              {tier.label}
            </p>
            <p className="text-sm text-secondary-foreground mt-0.5">{tier.tagline}</p>
          </div>
        </div>

        {/* League access unlocked confirmation */}
        <div className="w-full mb-5 flex items-center gap-3 bg-success/5 border border-success/25 rounded-xl px-4 py-3">
          <CheckCircle size={18} className="text-success flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {isOnboarding ? 'Account created & access activated' : 'League access unlocked'}
            </p>
            <p className="text-xs text-muted-foreground">
              {isOnboarding
                ? onboardingLeagueCode
                  ? `League "${onboardingLeagueCode}" has been assigned to your account`
                  : 'Your account is ready — join or create a league to start' :'Your access has been confirmed and activated'}
            </p>
          </div>
        </div>

        {/* Next steps */}
        <div className="w-full mb-6">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">
            What&apos;s unlocked for you
          </p>
          <div className="space-y-2.5">
            {tier.nextSteps.map((step, i) => (
              <div
                key={step.title}
                className={`flex items-start gap-3 bg-card border border-border rounded-xl p-3.5 transition-all duration-500 ${
                  stepsVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                }`}
                style={{ transitionDelay: `${i * 80}ms` }}
              >
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  {step.icon}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{step.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                </div>
                <CheckCircle size={14} className="text-success flex-shrink-0 mt-1 ml-auto" />
              </div>
            ))}
          </div>
        </div>

        {/* Primary CTA — Continue button */}
        <div className="w-full flex flex-col gap-3 mb-4">
          <button
            onClick={handleContinue}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl gradient-primary text-primary-foreground font-display font-bold text-sm uppercase tracking-wide hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            Continue
            <ArrowRight size={15} />
          </button>
        </div>

        {/* Secondary actions */}
        <div className="w-full grid grid-cols-2 gap-3 mb-6">
          <Link
            href="/join-league-form"
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 hover:bg-primary/5 transition-all text-center"
          >
            <Users size={14} />
            Join a League
          </Link>
          <Link
            href="/create-league-form"
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 hover:bg-primary/5 transition-all text-center"
          >
            <Plus size={14} />
            Create a League
          </Link>
          <Link
            href="/my-leagues"
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 hover:bg-primary/5 transition-all text-center"
          >
            <Trophy size={14} />
            My Leagues
          </Link>
          <Link
            href="/"
            className="flex items-center justify-center gap-1.5 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 hover:bg-primary/5 transition-all text-center"
          >
            <Home size={14} />
            Home
          </Link>
        </div>

        {/* Trust note */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Shield size={12} className="text-success" />
          Secured by Paystack · No recurring charges
        </div>
      </div>
    </div>
  );
}
