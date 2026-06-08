import React from 'react';
import Link from 'next/link';

const featuredCountries = [
  { id: 'c-bra', flag: '🇧🇷', name: 'Brazil', group: 'Group C', odds: 'Fan Favourite' },
  { id: 'c-arg', flag: '🇦🇷', name: 'Argentina', group: 'Group D', odds: 'Defending Champs' },
  { id: 'c-fra', flag: '🇫🇷', name: 'France', group: 'Group A', odds: 'Strong Contender' },
  { id: 'c-eng', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', name: 'England', group: 'Group B', odds: 'Dark Horse' },
  { id: 'c-ger', flag: '🇩🇪', name: 'Germany', group: 'Group E', odds: 'Host Nation' },
  { id: 'c-mor', flag: '🇲🇦', name: 'Morocco', group: 'Group F', odds: 'African Pride' },
  { id: 'c-esp', flag: '🇪🇸', name: 'Spain', group: 'Group G', odds: 'Technical Pick' },
  { id: 'c-por', flag: '🇵🇹', name: 'Portugal', group: 'Group H', odds: 'Ronaldo\'s Last Dance' },
];

export default function CountryShowcase() {
  return (
    <section className="py-20 lg:py-28 bg-background">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <span className="text-primary text-sm font-semibold uppercase tracking-widest">48 Countries</span>
          <h2 className="font-display text-hero-md font-bold text-foreground uppercase mt-2">
            Who Are You Riding With?
          </h2>
          <p className="text-secondary-foreground mt-3 max-w-lg mx-auto">
            Every nation in the 2026 World Cup is available. 
            First player to claim a country in your league owns it for the whole tournament.
          </p>
        </div>

        {/* Country grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3 mb-10">
          {featuredCountries?.map((country) => (
            <div
              key={country?.id}
              className="bg-card border border-border rounded-xl p-4 flex flex-col items-center gap-2 hover:border-primary/40 hover:bg-primary/5 transition-all duration-200 cursor-pointer group"
            >
              <span className="text-4xl">{country?.flag}</span>
              <div className="font-display font-bold text-sm text-foreground uppercase text-center leading-tight">
                {country?.name}
              </div>
              <div className="text-xs text-muted-foreground text-center">{country?.group}</div>
              <div className="text-xs text-primary font-medium text-center opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                {country?.odds}
              </div>
            </div>
          ))}
        </div>

        {/* More countries indicator */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="flex-1 max-w-32 h-px bg-border" />
          <span className="text-sm text-muted-foreground">+ 40 more nations available</span>
          <div className="flex-1 max-w-32 h-px bg-border" />
        </div>

        <div className="text-center">
          <Link
            href="/join-league-form"
            className="inline-flex items-center gap-2 border border-primary text-primary font-bold px-8 py-3.5 rounded-xl hover:bg-primary hover:text-primary-foreground transition-all duration-200 active:scale-95"
          >
            Join a League & Pick Your Country
          </Link>
        </div>
      </div>
    </section>
  );
}