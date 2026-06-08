'use client';
import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Clock, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { fetchUpcomingMatchesWithCounts, LiveMatch } from '@/lib/services/liveMatchService';

interface Props {
  leagueId: string;
  currentPlayerId: string;
}

function formatKickoff(isoString: string): string {
  const d = new Date(isoString);
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffH = diffMs / 3600000;

  if (diffMs < 0 && diffMs > -7200000) return 'Live now';
  if (diffH < 0) return 'Kicked off';

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrowStart = new Date(todayStart.getTime() + 86400000);
  const matchDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  const timeStr = d.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false });

  if (matchDay.getTime() === todayStart.getTime()) return `Today, ${timeStr} WAT`;
  if (matchDay.getTime() === tomorrowStart.getTime()) return `Tomorrow, ${timeStr} WAT`;

  return d.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' }) + `, ${timeStr} WAT`;
}

function isUrgent(isoString: string): boolean {
  const diff = new Date(isoString).getTime() - Date.now();
  return diff > 0 && diff < 3 * 3600000; // within 3 hours
}

function isLive(match: LiveMatch): boolean {
  const diff = new Date(match.kickoffTime).getTime() - Date.now();
  return diff < 0 && diff > -7200000 && !match.isFinal;
}

export default function UpcomingMatchCards({ leagueId, currentPlayerId }: Props) {
  const [matches, setMatches] = useState<LiveMatch[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const data = await fetchUpcomingMatchesWithCounts(leagueId);
    setMatches(data);
    setLoading(false);
  }, [leagueId]);

  useEffect(() => {
    load();

    const supabase = createClient();

    // Real-time: listen for match score updates
    const matchChannel = supabase
      .channel(`live-matches-${leagueId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'matches' },
        () => { load(); }
      )
      .subscribe();

    // Real-time: listen for new predictions in this league
    const predChannel = supabase
      .channel(`live-predictions-${leagueId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'predictions' },
        () => { load(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(matchChannel);
      supabase.removeChannel(predChannel);
    };
  }, [leagueId, load]);

  if (loading) {
    return (
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center gap-2">
          <Clock size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Prediction Windows Open</span>
        </div>
        <div className="px-4 py-6 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center gap-2">
          <Clock size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Prediction Windows Open</span>
        </div>
        <div className="px-4 py-6 text-center text-sm text-muted-foreground">
          No upcoming matches right now
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock size={14} className="text-primary" />
          <span className="text-sm font-semibold text-foreground">Prediction Windows Open</span>
        </div>
        <Link
          href={`/prediction-entry-form?league=${leagueId}`}
          className="text-xs text-primary font-semibold hover:underline"
        >
          Predict All →
        </Link>
      </div>
      <div className="divide-y divide-border">
        {matches.map((match) => {
          const live = isLive(match);
          const urgent = isUrgent(match.kickoffTime);
          const hasScore = match.resultA !== null && match.resultB !== null;

          return (
            <div
              key={match.id}
              className={`px-4 py-3.5 hover:bg-muted/30 transition-colors ${urgent || live ? 'bg-primary/5' : ''}`}
            >
              {/* Status badge */}
              {live ? (
                <div className="flex items-center gap-1 mb-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs text-green-500 font-semibold">Live</span>
                </div>
              ) : urgent ? (
                <div className="flex items-center gap-1 mb-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" />
                  <span className="text-xs text-destructive font-semibold">Closes soon</span>
                </div>
              ) : null}

              {/* Teams + score */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-lg leading-none">{match.teamAFlag}</span>
                  {hasScore ? (
                    <span className="text-sm font-extrabold text-foreground tabular-nums font-display">
                      {match.resultA} – {match.resultB}
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-muted-foreground">vs</span>
                  )}
                  <span className="text-lg leading-none">{match.teamBFlag}</span>
                  <span className="text-xs text-foreground font-medium truncate hidden sm:block">
                    {match.teamAName} vs {match.teamBName}
                  </span>
                </div>
              </div>

              {/* Kickoff + prediction count */}
              <div className="flex items-center justify-between mt-1.5">
                <div className="flex items-center gap-1.5">
                  <Clock size={11} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{formatKickoff(match.kickoffTime)}</span>
                  {match.groupLetter && (
                    <span className="text-xs text-muted-foreground">· Group {match.groupLetter}</span>
                  )}
                </div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Users size={11} />
                  <span className="tabular-nums font-medium text-foreground">{match.predictionCount}</span>
                  <span>prediction{match.predictionCount !== 1 ? 's' : ''}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}