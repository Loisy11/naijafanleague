'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle,
  Lock,
  Star,
  Users,
  Trophy,
  Zap,
  Shield,
} from 'lucide-react';
import Link from 'next/link';

// ─── Types ────────────────────────────────────────────────────────────────────

type FormStep = 'form' | 'redirecting' | 'error';

interface FormValues {
  full_name: string;
  email: string;
  league_code: string;
}

interface FormErrors {
  full_name?: string;
  email?: string;
  league_code?: string;
  general?: string;
}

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

// ─── Feature list ─────────────────────────────────────────────────────────────

const FEATURES = [
  { icon: <Trophy size={16} className="text-amber-400" />, text: 'Predict match scores & earn points' },
  { icon: <Users size={16} className="text-primary" />, text: 'Compete in private leagues with friends' },
  { icon: <Zap size={16} className="text-primary" />, text: 'Real-time leaderboard updates' },
  { icon: <Star size={16} className="text-amber-400" />, text: 'Unlimited banter with your league' },
  { icon: <Shield size={16} className="text-primary" />, text: 'One-time payment — no subscriptions' },
];

// ─── Main Component ───────────────────────────────────────────────────────────

export default function OnboardingContent() {
  const router = useRouter();
  const paystackLoaded = usePaystackScript();
  const isMounted = useRef(true);
  const paystackOpen = useRef(false);

  const [step, setStep] = useState<FormStep>('form');
  const [values, setValues] = useState<FormValues>({ full_name: '', email: '', league_code: '' });
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentRef, setCurrentRef] = useState('');

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  // ── Validation ────────────────────────────────────────────────────────────
  function validate(vals: FormValues): FormErrors {
    const errs: FormErrors = {};
    if (!vals.full_name.trim() || vals.full_name.trim().length < 2) {
      errs.full_name = 'Enter your full name (at least 2 characters).';
    }
    if (!vals.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    return errs;
  }

  // ── Handle field change ───────────────────────────────────────────────────
  function handleChange(field: keyof FormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  // ── Open Paystack popup ───────────────────────────────────────────────────
  function openPaystackPopup(authUrl: string, reference: string) {
    if (paystackOpen.current) return;

    // If PaystackPop is available, use inline popup
    if (window.PaystackPop) {
      paystackOpen.current = true;
      const handler = window.PaystackPop.setup({
        key: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY,
        email: values.email.trim().toLowerCase(),
        amount: 150000, // ₦1,500 in kobo
        ref: reference,
        metadata: {
          full_name: values.full_name.trim(),
          league_code: values.league_code.trim(),
          upgrade_type: 'onboarding',
          custom_fields: [
            { display_name: 'Full Name', variable_name: 'full_name', value: values.full_name.trim() },
            { display_name: 'League Code', variable_name: 'league_code', value: values.league_code.trim() },
            { display_name: 'Upgrade Type', variable_name: 'upgrade_type', value: 'onboarding' },
          ],
        },
        onClose: () => {
          paystackOpen.current = false;
          if (!isMounted.current) return;

          if (!currentRef) {
            setIsSubmitting(false);
            setStep('form');
            return;
          }
          const refToCheck = reference; 
          setTimeout(() => {
            fetch(`/api/paystack/check-payment?reference=${encodeURIComponent(refToCheck)}`)
              .then((r) => r.json())
              .then((data) => {
                if (!isMounted.current) return;
                if (data.found && data.status === 'success') {
                  setStep('redirecting');
                  router.push(
                    `/payment/success?ref=${encodeURIComponent(refToCheck)}&type=onboarding`
                  );
                } else {
                  setIsSubmitting(false);
                  setStep('form');
                }
              })
              .catch(() => {
                if (isMounted.current) {
                  setIsSubmitting(false);
                  setStep('form');
                }
              });
          }, 2000);
        },
        callback: (response: { reference: string }) => {
          paystackOpen.current = false;
          if (isMounted.current) {
            setStep('redirecting');
            // Redirect to success page — webhook will handle user creation
            router.push(
              `/payment/success?ref=${encodeURIComponent(response.reference)}&type=onboarding`
            );
          }
        },
      });
      handler.openIframe();
    } else {
      // Fallback: redirect to Paystack hosted page
      setStep('redirecting');
      window.location.href = authUrl;
    }
  }

  // ── Submit handler ────────────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate(values);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const res = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: values.email.trim().toLowerCase(),
          full_name: values.full_name.trim(),
          league_code: values.league_code.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!isMounted.current) return;

      if (!res.ok || !data.success) {
        setErrors({ general: data.error ?? 'Could not initialize payment. Please try again.' });
        setIsSubmitting(false);
        return;
      }

      setCurrentRef(data.reference);
      openPaystackPopup(data.authorization_url, data.reference);
    } catch {
      if (!isMounted.current) return;
      setErrors({ general: 'Network error. Please check your connection and try again.' });
      setIsSubmitting(false);
    }
  }

  // ── Redirecting state ─────────────────────────────────────────────────────
  if (step === 'redirecting') {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4">
        <div className="flex flex-col items-center gap-6 max-w-sm w-full text-center">
          <div className="w-20 h-20 rounded-full bg-primary/10 border-2 border-primary/30 flex items-center justify-center">
            <Loader2 size={32} className="text-primary animate-spin" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-extrabold text-foreground uppercase mb-2">
              Opening Payment…
            </h2>
            <p className="text-sm text-muted-foreground">
              You&apos;ll be redirected to complete your payment securely.
            </p>
            {currentRef && (
              <p className="text-xs text-muted-foreground mt-2">
                Ref: <span className="font-mono text-foreground/70">{currentRef}</span>
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Main form ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-[calc(100vh-4rem)] py-10 px-4 sm:px-6 lg:px-8">
      {/* Background blob */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[500px] blob-primary opacity-30" />
      </div>

      <div className="max-w-screen-md mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
          <ChevronRight size={14} />
          <span className="text-foreground">Get Started</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* ── Left: Form ─────────────────────────────────────────────────── */}
          <div>
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold mb-4">
                <Lock size={11} />
                One-time payment · No signup required
              </div>
              <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase leading-tight">
                Join NaijaFanLeague
              </h1>
              <p className="text-secondary-foreground mt-2 text-sm">
                Enter your details below and pay once to get full access. Your account is created automatically after payment.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {/* General error */}
              {errors.general && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-destructive/10 border border-destructive/30">
                  <AlertCircle size={16} className="text-destructive flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-destructive">{errors.general}</p>
                </div>
              )}

              {/* Full Name */}
              <div className="space-y-1.5">
                <label htmlFor="full_name" className="block text-sm font-semibold text-foreground">
                  Full Name <span className="text-destructive">*</span>
                </label>
                <input
                  id="full_name"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Emeka Okafor"
                  value={values.full_name}
                  onChange={(e) => handleChange('full_name', e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl bg-card border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all ${errors.full_name ? 'border-destructive/60' : 'border-border hover:border-primary/30'
                    }`}
                />
                {errors.full_name && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.full_name}
                  </p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-sm font-semibold text-foreground">
                  Email Address <span className="text-destructive">*</span>
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="e.g. emeka@gmail.com"
                  value={values.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl bg-card border text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all ${errors.email ? 'border-destructive/60' : 'border-border hover:border-primary/30'
                    }`}
                />
                {errors.email && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <AlertCircle size={11} /> {errors.email}
                  </p>
                )}
              </div>

              {/* League Code (optional) */}
              <div className="space-y-1.5">
                <label htmlFor="league_code" className="block text-sm font-semibold text-foreground">
                  League Code{' '}
                  <span className="text-muted-foreground font-normal text-xs">(optional)</span>
                </label>
                <input
                  id="league_code"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. NAIJA2025"
                  value={values.league_code}
                  onChange={(e) => handleChange('league_code', e.target.value.toUpperCase())}
                  className="w-full px-4 py-3 rounded-xl bg-card border border-border hover:border-primary/30 text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all font-mono tracking-wider"
                />
                <p className="text-xs text-muted-foreground">
                  Have a league code from a friend? Enter it here to join their league automatically.
                </p>
              </div>

              {/* Price summary */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-card border border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">Fan Pass — Full Access</p>
                  <p className="text-xs text-muted-foreground">One-time · AFCON 2025 season</p>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-extrabold text-foreground">₦1,500</p>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting || !paystackLoaded}
                className="w-full flex items-center justify-center gap-2 gradient-primary text-primary-foreground font-display font-bold py-4 rounded-xl hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-60 disabled:cursor-not-allowed disabled:active:scale-100 text-sm uppercase tracking-wide"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Initializing Payment…
                  </>
                ) : !paystackLoaded ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Loading…
                  </>
                ) : (
                  <>
                    <Lock size={15} />
                    Pay ₦1,500 &amp; Get Access
                    <ChevronRight size={15} />
                  </>
                )}
              </button>

              <p className="text-center text-xs text-muted-foreground">
                Secured by Paystack · Your account is created automatically after payment
              </p>
            </form>
          </div>

          {/* ── Right: Features ─────────────────────────────────────────────── */}
          <div className="lg:pt-16">
            <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-foreground uppercase mb-1">
                  What you get
                </h3>
                <p className="text-xs text-muted-foreground">Full access for the entire AFCON 2025 season</p>
              </div>

              <div className="space-y-3">
                {FEATURES.map((f, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      {f.icon}
                    </div>
                    <span className="text-sm text-foreground">{f.text}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-border">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CheckCircle size={13} className="text-success flex-shrink-0" />
                  No separate signup — payment creates your account
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1.5">
                  <CheckCircle size={13} className="text-success flex-shrink-0" />
                  Returning user? We&apos;ll find your account by email
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1.5">
                  <CheckCircle size={13} className="text-success flex-shrink-0" />
                  League assigned instantly after payment
                </div>
              </div>
            </div>

            {/* Already paid? */}
            <div className="mt-4 p-4 rounded-xl bg-muted/50 border border-border text-center">
              <p className="text-xs text-muted-foreground">
                Already paid?{' '}
                <Link href="/league-dashboard" className="text-primary hover:underline font-semibold">
                  Go to your dashboard →
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
