import React from 'react';
import Link from 'next/link';
import AppLogo from '@/components/ui/AppLogo';

export default function FooterSection() {
  return (
    <footer className="border-t border-border bg-card py-12">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5 mb-4">
              <AppLogo size={32} />
              <span className="font-display text-lg font-bold uppercase text-foreground">NaijaFanLeague</span>
            </div>
            <p className="text-sm text-secondary-foreground max-w-xs leading-relaxed">
              The prediction game for Nigerian football fans during the 2026 FIFA World Cup. 
              Built for group chats. Fuelled by banter.
            </p>
            <p className="text-xs text-muted-foreground mt-4">
              © 2026 NaijaFanLeague · A product by{' '}
              <a href="https://design.chic.ai" className="text-primary hover:underline">@design.chic.ai</a>
            </p>
          </div>

          {/* Play */}
          <div>
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-4">Play</div>
            <ul className="space-y-2.5">
              {[
                { label: 'Create a League', href: '/create-league-form' },
                { label: 'Join a League', href: '/join-league-form' },
                { label: 'How It Works', href: '/#how-it-works' },
                { label: 'Scoring System', href: '/#scoring' },
              ]?.map((link) => (
                <li key={`footer-play-${link?.label}`}>
                  <Link href={link?.href} className="text-sm text-secondary-foreground hover:text-foreground transition-colors">
                    {link?.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Info */}
          <div>
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-4">Info</div>
            <ul className="space-y-2.5">
              {[
                { label: 'Premium Upgrade', href: '/#premium' },
                { label: 'Tournament Schedule', href: '#' },
                { label: 'Privacy Policy', href: '#' },
                { label: 'Terms of Use', href: '#' },
              ]?.map((link) => (
                <li key={`footer-info-${link?.label}`}>
                  <Link href={link?.href} className="text-sm text-secondary-foreground hover:text-foreground transition-colors">
                    {link?.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Not affiliated with FIFA. For entertainment purposes only.
          </p>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-xs text-muted-foreground">Tournament live · Matchday 1 started</span>
          </div>
        </div>
      </div>
    </footer>
  );
}