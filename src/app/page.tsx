'use client';
import React from 'react';
import Link from 'next/link';
import { ArrowRight, Zap, Users, Trophy } from 'lucide-react';
import Topbar from '@/components/Topbar';
import HowItWorksSection from '@/app/components/HowItWorksSection';
import ScoringSection from '@/app/components/ScoringSection';
import CountryShowcase from '@/app/components/CountryShowcase';
import PremiumSection from '@/app/components/PremiumSection';
import SocialProofSection from '@/app/components/SocialProofSection';
import FooterSection from '@/app/components/FooterSection';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-background">
      <Topbar />
      {/* Landing Hero */}
      <section className="relative min-h-screen flex flex-col justify-center overflow-hidden gradient-hero pt-16">
        <div className="absolute top-20 right-0 w-96 h-96 blob-primary pointer-events-none" />
        <div className="absolute bottom-20 left-10 w-80 h-80 blob-gold pointer-events-none" />
        <div className="relative max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32">
          <div className="max-w-4xl">
            <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/30 rounded-full px-4 py-1.5 mb-6">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse-glow" />
              <span className="text-primary text-sm font-semibold tracking-wide">
                2026 FIFA World Cup · June 11 – July 19
              </span>
            </div>
            <h1 className="font-display text-hero-xl font-extrabold text-foreground uppercase mb-2 leading-none">
              No Super Eagles?
            </h1>
            <h1 className="font-display text-hero-xl font-extrabold uppercase mb-6 leading-none">
              <span className="text-primary">No Problem.</span>
            </h1>
            <p className="text-lg sm:text-xl text-secondary-foreground max-w-2xl mb-8 leading-relaxed">
              Create a private prediction league with your WhatsApp group. Pick a country, predict match scores,
              earn points, and settle the banter for good.{' '}
              <strong className="text-foreground">104 matches. 39 days. One winner.</strong>
            </p>
            <div className="flex flex-wrap gap-6 mb-10">
              {[
                { icon: Users, value: '10+', label: 'Leagues Created' },
                { icon: Trophy, value: '48', label: 'Countries Available' },
                { icon: Zap, value: '104', label: 'Matches to Predict' },
              ]?.map((stat) => (
                <div key={`hero-stat-${stat?.label}`} className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center">
                    <stat.icon size={18} className="text-primary" />
                  </div>
                  <div>
                    <div className="text-lg font-bold text-foreground tabular-nums">{stat?.value}</div>
                    <div className="text-xs text-muted-foreground">{stat?.label}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link
                href="/create-league-form"
                className="inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold text-base px-8 py-4 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 shadow-lg"
              >
                Create a League
                <ArrowRight size={18} />
              </Link>
              <Link
                href="/join-league-form"
                className="inline-flex items-center justify-center gap-2 border border-border text-foreground font-bold text-base px-8 py-4 rounded-xl hover:border-primary hover:text-primary transition-all duration-150"
              >
                Join a League
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Free to play · No app download · Works on any phone</p>
          </div>

          {/* Hero visual */}
          <div className="hidden lg:block absolute right-8 xl:right-16 top-1/2 -translate-y-1/2 w-80">
            <div className="bg-card border border-border rounded-2xl p-5 card-glow">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-0.5">Warri Boys FC</div>
                  <div className="font-display text-lg font-bold text-foreground uppercase">Matchday 3 · Group Stage</div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-accent/20 flex items-center justify-center">
                  <Trophy size={16} className="text-accent" />
                </div>
              </div>
              <div className="space-y-2.5">
                {[
                  { rank: 1, name: 'Chukwuemeka O.', country: '🇧🇷', pts: 47, badge: 'rank-badge-1' },
                  { rank: 2, name: 'Adaeze N.', country: '🇫🇷', pts: 39, badge: 'rank-badge-2' },
                  { rank: 3, name: 'Tunde Bakare', country: '🇦🇷', pts: 35, badge: 'rank-badge-3' },
                  { rank: 4, name: 'Ngozi Okafor', country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', pts: 30, badge: null },
                  { rank: 5, name: 'Segun Adewale', country: '🇩🇪', pts: 27, badge: null },
                ]?.map((player) => (
                  <div key={`hero-player-${player?.rank}`} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${player?.badge || 'bg-muted text-muted-foreground'}`}>
                      {player?.rank}
                    </div>
                    <span className="text-base">{player?.country}</span>
                    <span className="text-sm font-medium text-foreground flex-1 truncate">{player?.name}</span>
                    <span className="text-sm font-bold text-accent tabular-nums">{player?.pts}pts</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Updated 2 min ago</span>
                <span className="text-xs font-semibold text-primary">Share Standings →</span>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <span className="text-xs text-muted-foreground">Scroll to learn more</span>
          <div className="w-0.5 h-8 bg-gradient-to-b from-primary to-transparent rounded-full" />
        </div>
      </section>
      <HowItWorksSection />
      <ScoringSection />
      <CountryShowcase />
      <SocialProofSection />
      <PremiumSection />
      <FooterSection />
    </main>
  );
}