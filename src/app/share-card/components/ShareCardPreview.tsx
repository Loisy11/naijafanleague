'use client';
import React from 'react';
import { Star } from 'lucide-react';

type Player = {
  id: string;
  rank: number;
  name: string;
  country: string;
  countryName: string;
  pts: number;
  exactScores: number;
};

type League = {
  name: string;
  code: string;
  isPremium: boolean;
  matchday: number;
  phase: string;
};

type Props = {
  league: League;
  players: Player[];
};

export default function ShareCardPreview({ league, players }: Props) {
  const rankColors = ['rank-badge-1', 'rank-badge-2', 'rank-badge-3'];

  return (
    <div className="share-card-preview w-full p-6 flex flex-col">
      {/* Card top strip */}
      <div className="h-1.5 w-full rounded-full bg-primary mb-6" />

      {/* Header */}
      <div className="flex items-start justify-between mb-5">
        <div>
          <div className="font-display text-xs font-bold text-primary uppercase tracking-widest mb-1">
            NaijaFanLeague · 2026 FIFA World Cup
          </div>
          <div className="font-display text-2xl font-extrabold text-foreground uppercase leading-tight">
            {league.name}
          </div>
          {league.isPremium && (
            <div className="inline-flex items-center gap-1 gradient-gold text-accent-foreground text-xs font-bold px-2 py-0.5 rounded-full mt-1.5">
              <Star size={8} fill="currentColor" />
              Premium League
            </div>
          )}
        </div>
        <div className="text-right">
          <div className="font-display text-3xl font-extrabold text-accent">MD{league.matchday}</div>
          <div className="text-xs text-muted-foreground">{league.phase}</div>
        </div>
      </div>

      {/* Leaderboard */}
      <div className="flex-1 space-y-2.5">
        {players.map((player, i) => (
          <div
            key={player.id}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 ${
              i === 0
                ? 'bg-accent/15 border border-accent/30' :'bg-secondary/40 border border-border'
            }`}
          >
            {/* Rank */}
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                i < 3 ? rankColors[i] : 'bg-muted text-muted-foreground'
              }`}
            >
              {i + 1}
            </div>

            {/* Flag */}
            <span className="text-xl flex-shrink-0">{player.country}</span>

            {/* Name */}
            <div className="flex-1 min-w-0">
              <div className={`text-sm font-bold truncate ${i === 0 ? 'text-accent' : 'text-foreground'}`}>
                {player.name}
              </div>
              <div className="text-xs text-muted-foreground">{player.countryName}</div>
            </div>

            {/* Points */}
            <div className="text-right flex-shrink-0">
              <div className={`font-display text-xl font-extrabold tabular-nums ${i === 0 ? 'text-accent' : 'text-foreground'}`}>
                {player.pts}
              </div>
              <div className="text-xs text-muted-foreground">pts</div>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-5 pt-4 border-t border-border flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground">Join this league</div>
          <div className="font-display text-sm font-bold text-primary tracking-widest">{league.code}</div>
        </div>
        <div className="text-right">
          <div className="font-display text-xs font-bold text-foreground uppercase tracking-wider">
            naijafanleague.com
          </div>
          <div className="text-xs text-muted-foreground">Create your league · Free</div>
        </div>
      </div>

      {/* Bottom green bar */}
      <div className="h-1 w-full rounded-full gradient-primary mt-4" />
    </div>
  );
}