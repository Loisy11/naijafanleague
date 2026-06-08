'use client';
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Trophy,
  Star,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  Target,
  Loader2,
  Calendar,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getAllSessions } from '@/lib/leagueSession';

// ── Types ─────────────────────────────────────────────────────────────────────
interface PlayerPrediction {
  playerId: string;
  playerName: string;
  predictedA: number | null;
  predictedB: number | null;
  pointsEarned: number | null;
  outcome: 'exact' | 'correct' | 'missed' | 'no-pred';
}

interface CompletedMatch {
  id: string;
  matchNumber: number;
  matchday: number;
  teamAFlag: string;
  teamAName: string;
  teamBFlag: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  stage: string;
  kickoffTime: string;
  myPrediction: PlayerPrediction | null;
  allPredictions: PlayerPrediction[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(v: string) { return UUID_REGEX.test(v); }

function getOutcome(
  predA: number | null,
  predB: number | null,
  scoreA: number,
  scoreB: number
): PlayerPrediction['outcome'] {
  if (predA === null || predB === null) return 'no-pred';
  if (predA === scoreA && predB === scoreB) return 'exact';
  const predWinner = predA > predB ? 'A' : predA < predB ? 'B' : 'draw';
  const actualWinner = scoreA > scoreB ? 'A' : scoreA < scoreB ? 'B' : 'draw';
  return predWinner === actualWinner ? 'correct' : 'missed';
}

function deriveMatchday(matchNumber: number): number {
  return Math.ceil(matchNumber / 8);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// ── Outcome badge ─────────────────────────────────────────────────────────────
function OutcomeBadge({ outcome }: { outcome: PlayerPrediction['outcome'] }) {
  if (outcome === 'exact')
    return (
      <span className="inline-flex items-center gap-1 bg-accent/15 text-accent text-xs font-bold px-2 py-0.5 rounded-full">
        <Star size={9} fill="currentColor" /> Exact
      </span>
    );
  if (outcome === 'correct')
    return (
      <span className="inline-flex items-center gap-1 bg-success/15 text-success text-xs font-bold px-2 py-0.5 rounded-full">
        <CheckCircle2 size={9} /> Correct
      </span>
    );
  if (outcome === 'missed')
    return (
      <span className="inline-flex items-center gap-1 bg-destructive/10 text-destructive text-xs font-bold px-2 py-0.5 rounded-full">
        <XCircle size={9} /> Missed
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 bg-muted text-muted-foreground text-xs font-medium px-2 py-0.5 rounded-full">
      No pick
    </span>
  );
}

// ── Match Card ────────────────────────────────────────────────────────────────
function MatchCard({
  match,
  currentPlayerId,
}: {
  match: CompletedMatch;
  currentPlayerId: string | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const myPred = match.myPrediction;
  const exactCount = match.allPredictions.filter((p) => p.outcome === 'exact').length;
  const correctCount = match.allPredictions.filter((p) => p.outcome === 'correct').length;
  const totalPts = match.allPredictions.reduce((s, p) => s + (p.pointsEarned ?? 0), 0);

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-4 py-3.5">
        {/* Stage + date */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {match.stage}
          </span>
          <span className="text-xs text-muted-foreground">{formatDate(match.kickoffTime)}</span>
        </div>

        {/* Score row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className="text-2xl">{match.teamAFlag}</span>
            <span className="text-sm font-semibold text-foreground truncate">{match.teamAName}</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="font-display text-3xl font-extrabold text-foreground tabular-nums leading-none">
              {match.scoreA}
            </span>
            <span className="text-muted-foreground font-bold text-xl">–</span>
            <span className="font-display text-3xl font-extrabold text-foreground tabular-nums leading-none">
              {match.scoreB}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
            <span className="text-sm font-semibold text-foreground truncate text-right">{match.teamBName}</span>
            <span className="text-2xl">{match.teamBFlag}</span>
          </div>
        </div>

        {/* My prediction */}
        {myPred && myPred.predictedA !== null ? (
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-xs text-muted-foreground">Your pick:</span>
            <span className="text-xs font-bold text-foreground tabular-nums">
              {myPred.predictedA}–{myPred.predictedB}
            </span>
            <OutcomeBadge outcome={myPred.outcome} />
            {myPred.pointsEarned !== null && (
              <span
                className={`text-xs font-bold tabular-nums ml-auto ${
                  myPred.pointsEarned > 0 ? 'text-accent' : 'text-muted-foreground'
                }`}
              >
                {myPred.pointsEarned > 0 ? `+${myPred.pointsEarned} pts` : '0 pts'}
              </span>
            )}
          </div>
        ) : (
          <div className="mt-3">
            <span className="text-xs text-muted-foreground italic">No prediction submitted</span>
          </div>
        )}

        {/* Summary stats */}
        <div className="mt-3 pt-3 border-t border-border flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Star size={10} className="text-accent" />
            {exactCount} exact
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 size={10} className="text-success" />
            {correctCount} correct
          </span>
          <span className="flex items-center gap-1 ml-auto">
            <Trophy size={10} className="text-primary" />
            {totalPts} pts
          </span>
          {match.allPredictions.length > 0 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1 text-primary font-semibold hover:opacity-80 transition-opacity"
            >
              All picks
              {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            </button>
          )}
        </div>
      </div>

      {/* Expanded predictions */}
      {expanded && (
        <div className="border-t border-border divide-y divide-border">
          {match.allPredictions.length === 0 ? (
            <p className="px-4 py-3 text-xs text-muted-foreground">No predictions recorded.</p>
          ) : (
            match.allPredictions.map((pred) => (
              <div
                key={pred.playerId}
                className={`px-4 py-2.5 flex items-center gap-3 ${
                  pred.playerId === currentPlayerId ? 'bg-primary/5' : ''
                }`}
              >
                <span className="text-sm font-medium text-foreground flex-1 truncate">
                  {pred.playerName}
                  {pred.playerId === currentPlayerId && (
                    <span className="ml-1.5 text-xs bg-primary/15 text-primary px-1.5 py-0.5 rounded-full font-medium">
                      You
                    </span>
                  )}
                </span>
                {pred.predictedA !== null ? (
                  <span className="text-sm font-bold text-foreground tabular-nums">
                    {pred.predictedA}–{pred.predictedB}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
                <OutcomeBadge outcome={pred.outcome} />
                <span
                  className={`text-sm font-bold tabular-nums w-14 text-right ${
                    (pred.pointsEarned ?? 0) > 0 ? 'text-accent' : 'text-muted-foreground'
                  }`}
                >
                  {pred.pointsEarned !== null
                    ? pred.pointsEarned > 0
                      ? `+${pred.pointsEarned}`
                      : '0' :'—'}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── Matchday Section ──────────────────────────────────────────────────────────
function MatchdaySection({
  matchday,
  matches,
  currentPlayerId,
}: {
  matchday: number;
  matches: CompletedMatch[];
  currentPlayerId: string | null;
}) {
  const myPts = matches.reduce((s, m) => {
    const p = m.myPrediction;
    return s + (p?.pointsEarned ?? 0);
  }, 0);
  const myPredCount = matches.filter((m) => m.myPrediction?.predictedA !== null).length;

  return (
    <div className="space-y-3">
      {/* Matchday header */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-primary" />
          <span className="font-display text-sm font-extrabold text-foreground uppercase tracking-wide">
            Matchday {matchday}
          </span>
        </div>
        <div className="flex-1 h-px bg-border" />
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{matches.length} matches</span>
          {myPredCount > 0 && (
            <span className="flex items-center gap-1 text-accent font-semibold">
              <Target size={10} />
              {myPts} pts
            </span>
          )}
        </div>
      </div>

      {matches.map((match) => (
        <MatchCard key={match.id} match={match} currentPlayerId={currentPlayerId} />
      ))}
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function ResultsContent() {
  const searchParams = useSearchParams();
  const leagueIdParam = searchParams.get('league');

  const [matches, setMatches] = useState<CompletedMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [leagueId, setLeagueId] = useState<string | null>(null);

  // Resolve session
  useEffect(() => {
    const sessions = getAllSessions();
    const session = leagueIdParam
      ? sessions.find((s) => s.leagueId === leagueIdParam) ?? sessions[0] ?? null
      : sessions[0] ?? null;
    if (session) {
      setPlayerId(session.playerId);
      setLeagueId(session.leagueId);
    }
  }, [leagueIdParam]);

  // Fetch completed matches
  const fetchResults = useCallback(async (pid: string | null, lid: string | null) => {
    const supabase = createClient();

    const { data: matchRows, error } = await supabase
      .from('matches')
      .select(`
        id,
        match_number,
        result_a,
        result_b,
        kickoff_time,
        stage,
        group_letter,
        team_a:countries!matches_team_a_id_fkey(name, flag_emoji),
        team_b:countries!matches_team_b_id_fkey(name, flag_emoji)
      `)
      .eq('is_final', true)
      .order('match_number', { ascending: true });

    if (error || !matchRows || matchRows.length === 0) {
      setLoading(false);
      return;
    }

    const matchIds = matchRows.map((m: any) => m.id);

    // Fetch predictions for this league
    let predRows: any[] = [];
    if (lid && isValidUUID(lid)) {
      const { data } = await supabase
        .from('predictions')
        .select(`
          match_id,
          predicted_a,
          predicted_b,
          points_earned,
          player:players!predictions_player_id_fkey(id, display_name, league_id)
        `)
        .in('match_id', matchIds);
      predRows = (data ?? []).filter((p: any) => p.player?.league_id === lid);
    } else if (pid && isValidUUID(pid)) {
      // Solo: only my predictions
      const { data } = await supabase
        .from('predictions')
        .select('match_id, predicted_a, predicted_b, points_earned, player:players!predictions_player_id_fkey(id, display_name)')
        .in('match_id', matchIds)
        .eq('player_id', pid);
      predRows = data ?? [];
    }

    // Build pred map
    const predsByMatch: Record<string, PlayerPrediction[]> = {};
    predRows.forEach((p: any) => {
      if (!predsByMatch[p.match_id]) predsByMatch[p.match_id] = [];
      const scoreA = matchRows.find((m: any) => m.id === p.match_id)?.result_a ?? 0;
      const scoreB = matchRows.find((m: any) => m.id === p.match_id)?.result_b ?? 0;
      predsByMatch[p.match_id].push({
        playerId: p.player?.id ?? '',
        playerName: p.player?.display_name ?? 'Unknown',
        predictedA: p.predicted_a,
        predictedB: p.predicted_b,
        pointsEarned: p.points_earned,
        outcome: getOutcome(p.predicted_a, p.predicted_b, scoreA, scoreB),
      });
    });

    const mapped: CompletedMatch[] = matchRows.map((m: any) => {
      const allPreds = predsByMatch[m.id] ?? [];
      const myPred = pid ? allPreds.find((p) => p.playerId === pid) ?? null : null;
      const matchNumber = m.match_number ?? 1;
      return {
        id: m.id,
        matchNumber,
        matchday: deriveMatchday(matchNumber),
        teamAFlag: m.team_a?.flag_emoji ?? '🏳️',
        teamAName: m.team_a?.name ?? 'Team A',
        teamBFlag: m.team_b?.flag_emoji ?? '🏳️',
        teamBName: m.team_b?.name ?? 'Team B',
        scoreA: m.result_a,
        scoreB: m.result_b,
        stage: m.group_letter ? `Group ${m.group_letter}` : m.stage,
        kickoffTime: m.kickoff_time,
        myPrediction: myPred,
        allPredictions: allPreds,
      };
    });

    setMatches(mapped);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (playerId !== undefined) {
      fetchResults(playerId, leagueId);
    }
  }, [playerId, leagueId, fetchResults]);

  // Subscribe to new match results via realtime
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('results-match-updates')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'matches' },
        (payload) => {
          const row = payload.new as any;
          if (!row.is_final) return;
          // Refresh the full list when a match goes final
          fetchResults(playerId, leagueId);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [playerId, leagueId, fetchResults]);

  // Group by matchday (descending — most recent first)
  const matchdayGroups = useMemo(() => {
    const groups: Record<number, CompletedMatch[]> = {};
    matches.forEach((m) => {
      if (!groups[m.matchday]) groups[m.matchday] = [];
      groups[m.matchday].push(m);
    });
    return Object.entries(groups)
      .map(([md, ms]) => ({ matchday: Number(md), matches: ms }))
      .sort((a, b) => b.matchday - a.matchday);
  }, [matches]);

  // Total my points
  const totalMyPts = useMemo(() => {
    return matches.reduce((s, m) => s + (m.myPrediction?.pointsEarned ?? 0), 0);
  }, [matches]);

  const leagueDashHref = leagueId ? `/league-dashboard?league=${leagueId}` : '/league-dashboard';

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back */}
      <Link
        href={leagueDashHref}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[44px]"
      >
        <ArrowLeft size={16} />
        Back to League
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase">
            Match Results
          </h1>
          <p className="text-secondary-foreground text-sm mt-1">
            Final scores, your predictions, and points earned — sorted by matchday.
          </p>
        </div>
        {matches.length > 0 && playerId && (
          <div className="flex items-center gap-3">
            <div className="bg-card border border-border rounded-xl px-4 py-2.5 text-center min-w-[80px]">
              <div className="font-display text-2xl font-extrabold text-accent tabular-nums">
                {totalMyPts}
              </div>
              <div className="text-xs text-muted-foreground">Total pts</div>
            </div>
            <div className="bg-card border border-border rounded-xl px-4 py-2.5 text-center min-w-[80px]">
              <div className="font-display text-2xl font-extrabold text-primary tabular-nums">
                {matches.length}
              </div>
              <div className="text-xs text-muted-foreground">Matches</div>
            </div>
          </div>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Loading results…</p>
        </div>
      )}

      {/* Empty */}
      {!loading && matches.length === 0 && (
        <div className="bg-card border border-border rounded-2xl p-10 text-center">
          <Trophy size={36} className="text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="text-sm font-semibold text-foreground mb-1">No completed matches yet</p>
          <p className="text-xs text-muted-foreground">
            Results will appear here once matches are finalised.
          </p>
        </div>
      )}

      {/* Matchday groups */}
      {!loading && matchdayGroups.length > 0 && (
        <div className="space-y-8">
          {matchdayGroups.map(({ matchday, matches: mdMatches }) => (
            <MatchdaySection
              key={matchday}
              matchday={matchday}
              matches={mdMatches}
              currentPlayerId={playerId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
