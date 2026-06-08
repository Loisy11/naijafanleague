import React from 'react';
import { CheckCircle, Star, Zap } from 'lucide-react';

const scoringRules = [
  {
    id: 'score-result',
    icon: CheckCircle,
    iconColor: 'text-primary',
    bg: 'bg-primary/10',
    points: 3,
    title: 'Correct Match Result',
    description: 'Get the win, draw, or loss right and pocket 3 points.',
    example: 'You predict Brazil wins. Brazil wins 2–0. ✓ 3 pts',
  },
  {
    id: 'score-exact',
    icon: Star,
    iconColor: 'text-accent',
    bg: 'bg-accent/10',
    points: 6,
    title: 'Exact Scoreline',
    description: 'Nail the exact final score and earn the full 6 points.',
    example: 'You predict 2–0. Final score is 2–0. ✓ 6 pts',
  },
  {
    id: 'score-double',
    icon: Zap,
    iconColor: 'text-orange-400',
    bg: 'bg-orange-400/10',
    points: '2×',
    title: 'Your Country Plays',
    description: 'All points from your owned country\'s matches count double.',
    example: 'You own Brazil. Brazil match = 2× points.',
  },
];

export default function ScoringSection() {
  return (
    <section id="scoring" className="py-20 lg:py-28 bg-secondary/30">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          {/* Left: copy */}
          <div>
            <span className="text-primary text-sm font-semibold uppercase tracking-widest">Scoring System</span>
            <h2 className="font-display text-hero-md font-bold text-foreground uppercase mt-2 mb-4">
              Points That Actually Matter
            </h2>
            <p className="text-secondary-foreground leading-relaxed mb-6">
              Simple enough to explain in a WhatsApp message. Strategic enough to cause arguments. 
              Your country choice is your biggest decision — pick wisely.
            </p>
            <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Zap size={16} className="text-accent" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground mb-1">Pro tip: Pick a deep-running team</div>
                <div className="text-sm text-secondary-foreground">
                  Teams that go far in the tournament play more matches, meaning more double-points opportunities. 
                  Picking a group stage exit team limits your ceiling.
                </div>
              </div>
            </div>
          </div>

          {/* Right: scoring cards */}
          <div className="space-y-4">
            {scoringRules?.map((rule) => (
              <div
                key={rule?.id}
                className="bg-card border border-border rounded-xl p-5 flex items-start gap-4 hover:border-primary/30 transition-all duration-200"
              >
                <div className={`w-12 h-12 rounded-xl ${rule?.bg} flex items-center justify-center flex-shrink-0`}>
                  <rule.icon size={22} className={rule?.iconColor} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-foreground text-sm">{rule?.title}</h3>
                    <div className="font-display text-2xl font-extrabold text-accent tabular-nums">
                      {rule?.points}
                      {typeof rule?.points === 'number' && (
                        <span className="text-sm font-medium text-muted-foreground ml-0.5">pts</span>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-secondary-foreground mb-2">{rule?.description}</p>
                  <div className="bg-muted/60 rounded-lg px-3 py-1.5 text-xs text-muted-foreground font-medium">
                    {rule?.example}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}