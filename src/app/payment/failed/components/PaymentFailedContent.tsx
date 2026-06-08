'use client';
import React from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { XCircle, RefreshCw, Home, ArrowLeft, Shield, AlertCircle } from 'lucide-react';

export default function PaymentFailedContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const reference = searchParams?.get('ref') ?? '';
  const reason = searchParams?.get('reason') ?? 'Your payment could not be completed.';
  const returnTo = searchParams?.get('returnTo');
  const leagueId = searchParams?.get('leagueId');

  const handleRetry = () => {
    // Build retry URL preserving original context
    const params = new URLSearchParams();
    if (returnTo) params?.set('returnTo', returnTo);
    if (leagueId) params?.set('leagueId', leagueId);
    router?.push(`/payment?${params?.toString()}`);
  };

  const handleGoBack = () => {
    if (returnTo === 'create-league-form') {
      router?.push('/create-league-form');
    } else if (returnTo === 'join-league-form') {
      router?.push('/join-league-form');
    } else if (returnTo === 'league-dashboard' && leagueId) {
      router?.push(`/league-dashboard?league=${leagueId}`);
    } else {
      router?.push('/league-dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] blob-primary opacity-30" />
      </div>
      <div className="relative z-10 flex-1 flex flex-col items-center justify-start px-4 pt-10 pb-16 max-w-lg mx-auto w-full">

        {/* Breadcrumb */}
        <div className="w-full flex items-center gap-2 text-xs text-muted-foreground mb-8">
          <Link href="/league-dashboard" className="hover:text-foreground transition-colors flex items-center gap-1">
            <Home size={12} />
            Dashboard
          </Link>
          <span className="text-muted-foreground">/</span>
          <Link href="/payment" className="hover:text-foreground transition-colors">Upgrade</Link>
          <span className="text-muted-foreground">/</span>
          <span className="text-destructive">Failed</span>
        </div>

        {/* Failed icon */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative w-24 h-24 mb-5">
            <div className="absolute inset-0 rounded-full bg-destructive/10 animate-pulse" />
            <div className="absolute inset-2 rounded-full bg-destructive/15 border border-destructive/30" />
            <div className="absolute inset-4 rounded-full bg-destructive/20 border-2 border-destructive/50 flex items-center justify-center">
              <XCircle size={28} className="text-destructive" />
            </div>
          </div>

          <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase mb-2 text-center">
            Payment Failed
          </h1>
          <p className="text-secondary-foreground text-sm text-center max-w-xs">
            Your payment was not completed. No charges were made.
          </p>
          {reference && (
            <p className="text-xs text-muted-foreground mt-2">
              Ref: <span className="font-mono text-foreground/70">{reference}</span>
            </p>
          )}
        </div>

        {/* Reason card */}
        <div className="w-full bg-destructive/5 border border-destructive/20 rounded-2xl p-4 mb-6 flex items-start gap-3">
          <AlertCircle size={16} className="text-destructive flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-foreground mb-0.5">What happened?</p>
            <p className="text-sm text-secondary-foreground">{reason}</p>
          </div>
        </div>

        {/* What to do next */}
        <div className="w-full bg-card border border-border rounded-2xl p-4 mb-8">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3">What you can do</p>
          <ul className="space-y-2.5">
            {[
              'Check your card details and try again',
              'Ensure your card has sufficient funds',
              'Try a different payment method',
              'Contact your bank if the issue persists',
            ]?.map((tip) => (
              <li key={tip} className="flex items-start gap-2 text-sm text-foreground">
                <div className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-1.5" />
                {tip}
              </li>
            ))}
          </ul>
        </div>

        {/* CTA buttons */}
        <div className="w-full flex flex-col sm:flex-row gap-3 mb-6">
          <button
            onClick={handleRetry}
            className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl gradient-primary text-primary-foreground font-display font-bold text-sm uppercase tracking-wide hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            <RefreshCw size={15} />
            Retry Payment
          </button>
          <button
            onClick={handleGoBack}
            className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors"
          >
            <ArrowLeft size={15} />
            Go Back
          </button>
        </div>

        <Link
          href="/my-leagues"
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Home size={14} />
          Return to My Leagues
        </Link>

        {/* Trust note */}
        <div className="flex items-center gap-1.5 mt-8 text-xs text-muted-foreground">
          <Shield size={12} className="text-success" />
          Secured by Paystack · No charges were made
        </div>
      </div>
    </div>
  );
}
