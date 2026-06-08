'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle, XCircle, Star } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { fetchPlayerRecentResults, PlayerResult } from '@/lib/services/liveMatchService';

interface Props {
  playerId: string;
}

export default function RecentResultsStrip({ playerId }: Props) {
  const [results, setResults] = useState<PlayerResult[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const data = await fetchPlayerRecentResults(playerId);
    setResults(data);
    setLoading(false);
  }, [playerId]);

  useEffect(() => {
    load();

    const supabase = createClient();

    // Real-time: refresh when match scores are finalized
    const channel = supabase
      .channel(`recent-results-${playerId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'matches', filter: 'is_final=eq.true' },
        () => { load(); }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'predictions', filter: `player_id=eq.${playerId}` },
        () => { load(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [playerId, load]);

  if (loading) {
    return (
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <span className="text-sm font-semibold text-foreground">Recent Results</span>
          <span className="text-xs text-muted-foreground ml-2">Your predictions</span>
        </div>
        <div className="px-4 py-6 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <span className="text-sm font-semibold text-foreground">Recent Results</span>
          <span className="text-xs text-muted-foreground ml-2">Your predictions</span>
        </div>
        <div className="px-4 py-6 text-center text-sm text-muted-foreground">
          No finalized results yet
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <span className="text-sm font-semibold text-foreground">Recent Results</span>
        <span className="text-xs text-muted-foreground ml-2">Your predictions</span>
      </div>
      <div className="divide-y divide-border">
        {results.map((r) => {
          const exact = r.predictedA === r.scoreA && r.predictedB === r.scoreB;
          return (
            <div key={r.matchId} className="px-4 py-3 flex items-center gap-3 hover:bg-muted/20 transition-colors">
              {/* Teams */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-base">{r.teamAFlag}</span>
                  <span className="text-xs font-bold text-foreground tabular-nums">
                    {r.scoreA}–{r.scoreB}
                  </span>
                  <span className="text-base">{r.teamBFlag}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Your pick: {r.predictedA}–{r.predictedB}
                </div>
              </div>

              {/* Result */}
              <div className="flex items-center gap-2 flex-shrink-0">
                {exact ? (
                  <Star size={14} className="text-accent fill-accent" />
                ) : r.pointsEarned > 0 ? (
                  <CheckCircle size={14} className="text-primary" />
                ) : (
                  <XCircle size={14} className="text-destructive" />
                )}
                <div className="text-right">
                  <div className={`font-display text-lg font-extrabold tabular-nums ${r.pointsEarned > 0 ? 'text-accent' : 'text-muted-foreground'}`}>
                    {r.pointsEarned > 0 ? `+${r.pointsEarned}` : '0'}
                  </div>
                  <div className="text-xs text-muted-foreground">pts</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}