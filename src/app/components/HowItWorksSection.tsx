import React from 'react';
import Link from 'next/link';
import { PlusCircle, Globe, Target, Share2 } from 'lucide-react';

const steps = [
  {
    id: 'step-create',
    number: '01',
    icon: PlusCircle,
    title: 'Create Your League',
    description:
      'Enter a league name and share the 6-character join code in your WhatsApp group. Takes 30 seconds. No account needed.',
    color: 'text-primary',
    bg: 'bg-primary/10',
    border: 'border-primary/20',
  },
  {
    id: 'step-pick',
    number: '02',
    icon: Globe,
    title: 'Pick Your Country',
    description:
      'Each player claims one of the 48 World Cup nations. First come, first served within your league. Your country\'s matches earn double points.',
    color: 'text-accent',
    bg: 'bg-accent/10',
    border: 'border-accent/20',
  },
  {
    id: 'step-predict',
    number: '03',
    icon: Target,
    title: 'Predict Every Match',
    description:
      'Before each kickoff, enter your predicted scoreline. Correct result = 3pts. Exact score = 6pts. Predictions lock at kickoff — no editing.',
    color: 'text-blue-400',
    bg: 'bg-blue-400/10',
    border: 'border-blue-400/20',
  },
  {
    id: 'step-share',
    number: '04',
    icon: Share2,
    title: 'Brag on WhatsApp',
    description:
      'After each matchday, generate a shareable standings card. Screenshot it, send it, and let the group chat do the rest.',
    color: 'text-green-400',
    bg: 'bg-green-400/10',
    border: 'border-green-400/20',
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-20 lg:py-32 bg-background">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-16">
          <span className="text-primary text-sm font-semibold uppercase tracking-widest">How It Works</span>
          <h2 className="font-display text-hero-md font-bold text-foreground uppercase mt-2">
            Four Steps. Infinite Banter.
          </h2>
          <p className="text-secondary-foreground mt-4 max-w-xl mx-auto">
            Built for how Nigerians actually watch football — in groups, with opinions, and with receipts.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {steps?.map((step, index) => (
            <div
              key={step?.id}
              className="relative bg-card border border-border rounded-2xl p-6 card-glow group hover:border-primary/30 transition-all duration-200"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              {/* Step number */}
              <div className="font-display text-5xl font-extrabold text-muted/40 absolute top-4 right-5 select-none">
                {step?.number}
              </div>

              {/* Icon */}
              <div className={`w-12 h-12 rounded-xl ${step?.bg} border ${step?.border} flex items-center justify-center mb-4`}>
                <step.icon size={22} className={step?.color} />
              </div>

              <h3 className="font-display text-xl font-bold text-foreground uppercase mb-2">{step?.title}</h3>
              <p className="text-sm text-secondary-foreground leading-relaxed">{step?.description}</p>

              {/* Connector arrow */}
              {index < steps?.length - 1 && (
                <div className="hidden xl:block absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                  <div className="w-6 h-6 rounded-full bg-border flex items-center justify-center">
                    <span className="text-muted-foreground text-xs">→</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="text-center mt-12">
          <Link
            href="/create-league-form"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-bold px-8 py-4 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150"
          >
            Start Your League Now
          </Link>
          <p className="text-sm text-muted-foreground mt-3">Free for up to 10 players</p>
        </div>
      </div>
    </section>
  );
}