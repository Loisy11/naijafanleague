import React from 'react';
import Link from 'next/link';
import { Check, Star, Zap } from 'lucide-react';

const freeTier = [
  { id: 'free-1', text: 'Up to 10 players per league' },
  { id: 'free-2', text: 'Full prediction & leaderboard features' },
  { id: 'free-3', text: 'Shareable standings card' },
  { id: 'free-4', text: 'All 104 matches' },
  { id: 'free-5', text: 'NaijaFanLeague branding on share cards' },
];

const premiumTier = [
  { id: 'prem-1', text: 'Unlimited players per league' },
  { id: 'prem-2', text: 'Full prediction & leaderboard features' },
  { id: 'prem-3', text: 'Custom league name badge on share cards' },
  { id: 'prem-4', text: 'All 104 matches' },
  { id: 'prem-5', text: 'Trophy icon for league winner' },
  { id: 'prem-6', text: 'Priority in league directory (Phase 2)' },
];

export default function PremiumSection() {
  return (
    <section id="premium" className="py-20 lg:py-28 bg-background">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <span className="text-accent text-sm font-semibold uppercase tracking-widest">Upgrade</span>
          <h2 className="font-display text-hero-md font-bold text-foreground uppercase mt-2">
            Go Premium. Go Unlimited.
          </h2>
          <p className="text-secondary-foreground mt-3 max-w-lg mx-auto">
            Free tier fills up fast. Upgrade for ₦1,500 — one-time per league — and open the doors to your whole viewing center crew.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {/* Free tier */}
          <div className="bg-card border border-border rounded-2xl p-6">
            <div className="mb-6">
              <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">Free</div>
              <div className="font-display text-4xl font-extrabold text-foreground">₦0</div>
              <div className="text-sm text-muted-foreground mt-1">Forever free</div>
            </div>
            <ul className="space-y-3 mb-8">
              {freeTier?.map((item) => (
                <li key={item?.id} className="flex items-start gap-3 text-sm text-secondary-foreground">
                  <Check size={16} className="text-primary flex-shrink-0 mt-0.5" />
                  {item?.text}
                </li>
              ))}
            </ul>
            <Link
              href="/create-league-form"
              className="block w-full text-center border border-border text-foreground font-semibold py-3 rounded-xl hover:border-primary hover:text-primary transition-all duration-150"
            >
              Create Free League
            </Link>
          </div>

          {/* Premium tier */}
          <div className="bg-card border-2 border-accent rounded-2xl p-6 relative card-glow-gold">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2">
              <div className="gradient-gold text-accent-foreground text-xs font-bold uppercase tracking-widest px-4 py-1 rounded-full flex items-center gap-1.5">
                <Star size={10} fill="currentColor" />
                Most Popular
              </div>
            </div>
            <div className="mb-6">
              <div className="text-sm font-semibold text-accent uppercase tracking-wider mb-1">Premium</div>
              <div className="font-display text-4xl font-extrabold text-foreground">₦1,500</div>
              <div className="text-sm text-muted-foreground mt-1">One-time per league</div>
            </div>
            <ul className="space-y-3 mb-8">
              {premiumTier?.map((item) => (
                <li key={item?.id} className="flex items-start gap-3 text-sm text-secondary-foreground">
                  <Check size={16} className="text-accent flex-shrink-0 mt-0.5" />
                  {item?.text}
                </li>
              ))}
            </ul>
            <Link
              href="/create-league-form?tier=premium"
              className="block w-full text-center gradient-gold text-accent-foreground font-bold py-3 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 flex items-center justify-center gap-2"
            >
              <Zap size={16} />
              Upgrade to Premium
            </Link>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Payments processed securely via Paystack · NGN only · No recurring charges
        </p>
      </div>
    </section>
  );
}