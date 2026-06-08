'use client';
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Star, XCircle, Trophy } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface ConfirmedResult {
  id: string;
  teamAFlag: string;
  teamAName: string;
  teamBFlag: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  confirmedAt: string;
  matchday: number;
  stage: string;
  myPredA: number | null;
  myPredB: number | null;
  pointsEarned: number | null;
}

const STATIC_RESULTS: ConfirmedResult[] = [
  {
    id: 'cr-001',
    teamAFlag: '🇧🇷',
    teamAName: 'Brazil',
    teamBFlag: '🇨🇴',
    teamBName: 'Colombia',
    scoreA: 3,
    scoreB: 1,
    confirmedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    matchday: 3,
    stage: 'Group C',
    myPredA: 3,
    myPredB: 1,
    pointsEarned: 6,
  },
  {
    id: 'cr-002',
    teamAFlag: '🇫🇷',
    teamAName: 'France',
    teamBFlag: '🇩🇰',
    teamBName: 'Denmark',
    scoreA: 2,
    scoreB: 0,
    confirmedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    matchday: 3,
    stage: 'Group A',
    myPredA: 1,
    myPredB: 0,
    pointsEarned: 3,
  },
  {
    id: 'cr-003',
    teamAFlag: '🇩🇪',
    teamAName: 'Germany',
    teamBFlag: '🇯🇵',
    teamBName: 'Japan',
    scoreA: 0,
    scoreB: 1,
    confirmedAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(),
    matchday: 3,
    stage: 'Group E',
    myPredA: 2,
    myPredB: 0,
    pointsEarned: 0,
  },
  {
    id: 'cr-004',
    teamAFlag: '🇦🇷',
    teamAName: 'Argentina',
    teamBFlag: '🇵🇱',
    teamBName: 'Poland',
    scoreA: 1,
    scoreB: 0,
    confirmedAt: new Date(Date.now() - 28 * 60 * 60 * 1000).toISOString(),
    matchday: 3,
    stage: 'Group D',
    myPredA: 2,
    myPredB: 1,
    pointsEarned: 3,
  },
];

function formatConfirmedAt(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function getResultOutcome(predA: number | null, predB: number | null, scoreA: number, scoreB: number) {
  if (predA === null || predB === null) return null;
  if (predA === scoreA && predB === scoreB) return 'exact';
  const predWinner = predA > predB ? 'A' : predA < predB ? 'B' : 'draw';
  const actualWinner = scoreA > scoreB ? 'A' : scoreA < scoreB ? 'B' : 'draw';
  if (predWinner === actualWinner) return 'correct';
  return 'missed';
}

interface Props {
  leagueId: string;
  currentPlayerId?: string;
}

export default function ConfirmedResultsPanel({ leagueId, currentPlayerId }: Props) {
  const [results, setResults] = useState<ConfirmedResult[]>(STATIC_RESULTS);
  const [timeKeys, setTimeKeys] = useState(0);

  // Tick every minute to update relative timestamps
  useEffect(() => {
    const interval = setInterval(() => setTimeKeys((k) => k + 1), 60000);
    return () => clearInterval(interval);
  }, []);

  // Attempt to load from Supabase if valid IDs provided
  useEffect(() => {
    const isValidUUID = (v: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

    if (!isValidUUID(leagueId)) return;

    const supabase = createClient();

    async function fetchResults() {
      try {
        // Fetch confirmed matches
        const { data: matches, error: matchErr } = await supabase
          .from('matches')
          .select(`
            id,
            result_a,
            result_b,
            result_entered_at,
            stage,
            kickoff_time,
            team_a:countries!matches_team_a_id_fkey(name, flag_emoji),
            team_b:countries!matches_team_b_id_fkey(name, flag_emoji)
          `)
          .eq('is_final', true)
          .order('result_entered_at', { ascending: false })
          .limit(10);

        if (matchErr || !matches || matches.length === 0) return;

        // Fetch player predictions for these matches if we have a player
        let predMap: Record<string, { predicted_a: number; predicted_b: number; points_earned: number }> = {};
        if (currentPlayerId && isValidUUID(currentPlayerId)) {
          const matchIds = matches.map((m: { id: string }) => m.id);
          const { data: preds } = await supabase
            .from('predictions')
            .select('match_id, predicted_a, predicted_b, points_earned')
            .eq('player_id', currentPlayerId)
            .in('match_id', matchIds);

          if (preds) {
            preds.forEach((p: { match_id: string; predicted_a: number; predicted_b: number; points_earned: number }) => {
              predMap[p.match_id] = {
                predicted_a: p.predicted_a,
                predicted_b: p.predicted_b,
                points_earned: p.points_earned,
              };
            });
          }
        }

        const mapped: ConfirmedResult[] = matches.map((m: {
          id: string;
          result_a: number;
          result_b: number;
          result_entered_at: string;
          stage: string;
          kickoff_time: string;
          team_a: { name: string; flag_emoji: string };
          team_b: { name: string; flag_emoji: string };
        }) => ({
          id: m.id,
          teamAFlag: m.team_a?.flag_emoji ?? '🏳️',
          teamAName: m.team_a?.name ?? 'Team A',
          teamBFlag: m.team_b?.flag_emoji ?? '🏳️',
          teamBName: m.team_b?.name ?? 'Team B',
          scoreA: m.result_a,
          scoreB: m.result_b,
          confirmedAt: m.result_entered_at ?? m.kickoff_time,
          matchday: 0,
          stage: m.stage,
          myPredA: predMap[m.id]?.predicted_a ?? null,
          myPredB: predMap[m.id]?.predicted_b ?? null,
          pointsEarned: predMap[m.id]?.points_earned ?? null,
        }));

        setResults(mapped);
      } catch {
        // silently fall back to static
      }
    }

    fetchResults();
  }, [leagueId, currentPlayerId]);

  if (results.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <Trophy size={14} className="text-accent" />
        <span className="text-sm font-semibold text-foreground">Confirmed Results</span>
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full ml-auto">
          {results.length} matches
        </span>
      </div>

      <div className="divide-y divide-border">
        {results.map((r) => {
          const outcome = getResultOutcome(r.myPredA, r.myPredB, r.scoreA, r.scoreB);
          return (
            <div key={r.id} className="px-4 py-3.5 hover:bg-muted/20 transition-colors">
              {/* Stage + timestamp */}
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {r.stage}
                </span>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock size={10} />
                  <span key={timeKeys}>{formatConfirmedAt(r.confirmedAt)}</span>
                </div>
              </div>

              {/* Score row */}
              <div className="flex items-center gap-3">
                {/* Teams + score */}
                <div className="flex-1 flex items-center gap-2">
                  <span className="text-xl">{r.teamAFlag}</span>
                  <span className="text-sm font-semibold text-foreground">{r.teamAName}</span>
                  <div className="flex items-center gap-1.5 mx-1">
                    <span className="font-display text-2xl font-extrabold text-foreground tabular-nums leading-none">
                      {r.scoreA}
                    </span>
                    <span className="text-muted-foreground font-bold text-lg">–</span>
                    <span className="font-display text-2xl font-extrabold text-foreground tabular-nums leading-none">
                      {r.scoreB}
                    </span>
                  </div>
                  <span className="text-sm font-semibold text-foreground">{r.teamBName}</span>
                  <span className="text-xl">{r.teamBFlag}</span>
                </div>

                {/* Outcome badge */}
                {outcome === 'exact' && (
                  <div className="flex items-center gap-1 bg-accent/15 text-accent text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0">
                    <Star size={11} fill="currentColor" />
                    Exact!
                  </div>
                )}
                {outcome === 'correct' && (
                  <div className="flex items-center gap-1 bg-success/15 text-success text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0">
                    <CheckCircle2 size={11} />
                    Correct
                  </div>
                )}
                {outcome === 'missed' && (
                  <div className="flex items-center gap-1 bg-destructive/10 text-destructive text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0">
                    <XCircle size={11} />
                    Missed
                  </div>
                )}
              </div>

              {/* Player prediction vs result */}
              {r.myPredA !== null && r.myPredB !== null && (
                <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Your pick:</span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {r.myPredA}–{r.myPredB}
                  </span>
                  {r.pointsEarned !== null && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-border" />
                      <span
                        className={`font-bold tabular-nums ${
                          r.pointsEarned > 0 ? 'text-accent' : 'text-muted-foreground'
                        }`}
                      >
                        {r.pointsEarned > 0 ? `+${r.pointsEarned} pts` : '0 pts'}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
