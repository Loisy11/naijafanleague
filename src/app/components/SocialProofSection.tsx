import React from 'react';
import { MessageCircle } from 'lucide-react';

const testimonials = [
  {
    id: 'tp-1',
    name: 'Chukwuemeka O.',
    handle: '@chukzy_fc',
    country: '🇧🇷',
    text: "Bro I predicted the Argentina 3-1 win EXACTLY. My whole group chat is silent 😂 This thing is dangerous.",
    pts: 47,
  },
  {
    id: 'tp-2',
    name: 'Adaeze Nwosu',
    handle: '@adaeze.nw',
    country: '🇫🇷',
    text: "Finally something to argue about since Super Eagles didn't qualify. My league has 9 people and the banter is unreal.",
    pts: 39,
  },
  {
    id: 'tp-3',
    name: 'Tunde Bakare',
    handle: '@tundebee',
    country: '🇦🇷',
    text: "Set up the league in like 2 minutes, shared the code in my viewing center group and we had 8 players in an hour. Mad.",
    pts: 35,
  },
];

export default function SocialProofSection() {
  return (
    <section className="py-20 bg-secondary/20">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <span className="text-primary text-sm font-semibold uppercase tracking-widest">Early Players</span>
          <h2 className="font-display text-hero-md font-bold text-foreground uppercase mt-2">
            The Banter Has Started
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials?.map((t) => (
            <div
              key={t?.id}
              className="bg-card border border-border rounded-2xl p-6 card-glow hover:border-primary/30 transition-all duration-200"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-xl flex-shrink-0">
                  {t?.country}
                </div>
                <div>
                  <div className="font-semibold text-foreground text-sm">{t?.name}</div>
                  <div className="text-xs text-muted-foreground">{t?.handle}</div>
                </div>
                <div className="ml-auto text-right">
                  <div className="font-display text-xl font-extrabold text-accent tabular-nums">{t?.pts}</div>
                  <div className="text-xs text-muted-foreground">pts</div>
                </div>
              </div>
              <div className="flex gap-2">
                <MessageCircle size={14} className="text-muted-foreground flex-shrink-0 mt-0.5" />
                <p className="text-sm text-secondary-foreground leading-relaxed">"{t?.text}"</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}