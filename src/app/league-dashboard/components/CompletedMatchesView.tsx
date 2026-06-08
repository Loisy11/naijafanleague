'use client';
import React, { useEffect, useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  Star,
  Trophy,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Target,
  BarChart2,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { createClient } from '@/lib/supabase/client';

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
  teamAFlag: string;
  teamAName: string;
  teamBFlag: string;
  teamBName: string;
  scoreA: number;
  scoreB: number;
  stage: string;
  kickoffTime: string;
  predictions: PlayerPrediction[];
}

interface AccuracyPoint {
  matchLabel: string;
  accuracy: number;
  cumulative: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(v: string) {
  return UUID_REGEX.test(v);
}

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

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

// ── Static fallback data ──────────────────────────────────────────────────────
const FALLBACK_MATCHES: CompletedMatch[] = [
  {
    id: 'cm-001',
    teamAFlag: '🇳🇬',
    teamAName: 'Nigeria',
    teamBFlag: '🇨🇮',
    teamBName: "Côte d'Ivoire",
    scoreA: 2,
    scoreB: 1,
    stage: 'Group A',
    kickoffTime: new Date(Date.now() - 48 * 3600000).toISOString(),
    predictions: [
      { playerId: 'p1', playerName: 'Chukwuemeka O.', predictedA: 2, predictedB: 1, pointsEarned: 6, outcome: 'exact' },
      { playerId: 'p2', playerName: 'Adaeze Nwosu', predictedA: 1, predictedB: 0, pointsEarned: 3, outcome: 'correct' },
      { playerId: 'p3', playerName: 'Tunde Bakare', predictedA: 0, predictedB: 1, pointsEarned: 0, outcome: 'missed' },
    ],
  },
  {
    id: 'cm-002',
    teamAFlag: '🇬🇭',
    teamAName: 'Ghana',
    teamBFlag: '🇸🇳',
    teamBName: 'Senegal',
    scoreA: 0,
    scoreB: 2,
    stage: 'Group B',
    kickoffTime: new Date(Date.now() - 72 * 3600000).toISOString(),
    predictions: [
      { playerId: 'p1', playerName: 'Chukwuemeka O.', predictedA: 1, predictedB: 2, pointsEarned: 3, outcome: 'correct' },
      { playerId: 'p2', playerName: 'Adaeze Nwosu', predictedA: 0, predictedB: 2, pointsEarned: 6, outcome: 'exact' },
      { playerId: 'p3', playerName: 'Tunde Bakare', predictedA: 1, predictedB: 1, pointsEarned: 0, outcome: 'missed' },
    ],
  },
  {
    id: 'cm-003',
    teamAFlag: '🇲🇦',
    teamAName: 'Morocco',
    teamBFlag: '🇪🇬',
    teamBName: 'Egypt',
    scoreA: 1,
    scoreB: 1,
    stage: 'Group C',
    kickoffTime: new Date(Date.now() - 96 * 3600000).toISOString(),
    predictions: [
      { playerId: 'p1', playerName: 'Chukwuemeka O.', predictedA: 2, predictedB: 0, pointsEarned: 0, outcome: 'missed' },
      { playerId: 'p2', playerName: 'Adaeze Nwosu', predictedA: 1, predictedB: 1, pointsEarned: 6, outcome: 'exact' },
      { playerId: 'p3', playerName: 'Tunde Bakare', predictedA: 0, predictedB: 0, pointsEarned: 3, outcome: 'correct' },
    ],
  },
];

// ── Outcome badge ─────────────────────────────────────────────────────────────
function OutcomeBadge({ outcome }: { outcome: PlayerPrediction['outcome'] }) {
  if (outcome === 'exact')
    return (
      <span className="inline-flex items-center gap-1 bg-accent/15 text-accent text-xs font-bold px-2 py-0.5 rounded-full">
        <Star size={9} fill="currentColor" />
        Exact
      </span>
    );
  if (outcome === 'correct')
    return (
      <span className="inline-flex items-center gap-1 bg-success/15 text-success text-xs font-bold px-2 py-0.5 rounded-full">
        <CheckCircle2 size={9} />
        Correct
      </span>
    );
  if (outcome === 'missed')
    return (
      <span className="inline-flex items-center gap-1 bg-destructive/10 text-destructive text-xs font-bold px-2 py-0.5 rounded-full">
        <XCircle size={9} />
        Missed
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 bg-muted text-muted-foreground text-xs font-medium px-2 py-0.5 rounded-full">
      No pick
    </span>
  );
}

// ── Accuracy trend tooltip ────────────────────────────────────────────────────
function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-xl px-3 py-2 shadow-xl text-xs">
      <p className="text-muted-foreground mb-1">{label}</p>
      <p className="font-bold text-foreground">{payload[0].value}% cumulative accuracy</p>
    </div>
  );
}

// ── Match card ────────────────────────────────────────────────────────────────
function MatchCard({ match, currentPlayerId }: { match: CompletedMatch; currentPlayerId?: string }) {
  const [expanded, setExpanded] = useState(false);

  const myPred = match.predictions.find((p) => p.playerId === currentPlayerId);
  const totalPoints = match.predictions.reduce((s, p) => s + (p.pointsEarned ?? 0), 0);
  const exactCount = match.predictions.filter((p) => p.outcome === 'exact').length;
  const correctCount = match.predictions.filter((p) => p.outcome === 'correct').length;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Match header */}
      <div className="px-4 py-3.5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {match.stage}
          </span>
          <span className="text-xs text-muted-foreground">{formatDate(match.kickoffTime)}</span>
        </div>

        {/* Score */}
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

        {/* My prediction summary */}
        {myPred && myPred.predictedA !== null && (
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
        )}

        {/* Summary stats row */}
        <div className="mt-3 pt-3 border-t border-border flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Star size={10} className="text-accent" />
            <span>{exactCount} exact</span>
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle2 size={10} className="text-success" />
            <span>{correctCount} correct</span>
          </span>
          <span className="flex items-center gap-1 ml-auto">
            <Trophy size={10} className="text-primary" />
            <span>{totalPoints} pts distributed</span>
          </span>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 text-primary font-semibold hover:opacity-80 transition-opacity"
          >
            All picks
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        </div>
      </div>

      {/* Expanded: all players' predictions */}
      {expanded && (
        <div className="border-t border-border divide-y divide-border">
          {match.predictions.length === 0 ? (
            <p className="px-4 py-3 text-xs text-muted-foreground">No predictions recorded.</p>
          ) : (
            match.predictions.map((pred) => (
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

// ── Main component ────────────────────────────────────────────────────────────
interface Props {
  leagueId: string;
  currentPlayerId?: string;
}

export default function CompletedMatchesView({ leagueId, currentPlayerId }: Props) {
  const [matches, setMatches] = useState<CompletedMatch[]>(FALLBACK_MATCHES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isValidUUID(leagueId)) {
      setLoading(false);
      return;
    }

    const supabase = createClient();

    async function fetchCompleted() {
      try {
        // Fetch all final matches
        const { data: matchRows, error } = await supabase
          .from('matches')
          .select(`
            id,
            result_a,
            result_b,
            result_entered_at,
            kickoff_time,
            stage,
            team_a:countries!matches_team_a_id_fkey(name, flag_emoji),
            team_b:countries!matches_team_b_id_fkey(name, flag_emoji)
          `)
          .eq('is_final', true)
          .order('kickoff_time', { ascending: false });

        if (error || !matchRows || matchRows.length === 0) {
          setLoading(false);
          return;
        }

        const matchIds = matchRows.map((m: { id: string }) => m.id);

        // Fetch all predictions for these matches from players in this league
        const { data: predRows } = await supabase
          .from('predictions')
          .select(`
            match_id,
            predicted_a,
            predicted_b,
            points_earned,
            player:players!predictions_player_id_fkey(id, display_name, league_id)
          `)
          .in('match_id', matchIds);

        // Build prediction map keyed by match_id
        const predsByMatch: Record<string, PlayerPrediction[]> = {};
        if (predRows) {
          predRows.forEach((p: {
            match_id: string;
            predicted_a: number;
            predicted_b: number;
            points_earned: number;
            player: { id: string; display_name: string; league_id: string };
          }) => {
            // Only include players from this league
            if (p.player?.league_id !== leagueId) return;
            if (!predsByMatch[p.match_id]) predsByMatch[p.match_id] = [];
            predsByMatch[p.match_id].push({
              playerId: p.player.id,
              playerName: p.player.display_name,
              predictedA: p.predicted_a,
              predictedB: p.predicted_b,
              pointsEarned: p.points_earned,
              outcome: 'no-pred',
            });
          });
        }

        const mapped: CompletedMatch[] = matchRows.map((m: {
          id: string;
          result_a: number;
          result_b: number;
          result_entered_at: string;
          kickoff_time: string;
          stage: string;
          team_a: { name: string; flag_emoji: string };
          team_b: { name: string; flag_emoji: string };
        }) => {
          const preds = (predsByMatch[m.id] ?? []).map((p) => ({
            ...p,
            outcome: getOutcome(p.predictedA, p.predictedB, m.result_a, m.result_b),
          }));
          return {
            id: m.id,
            teamAFlag: m.team_a?.flag_emoji ?? '🏳️',
            teamAName: m.team_a?.name ?? 'Team A',
            teamBFlag: m.team_b?.flag_emoji ?? '🏳️',
            teamBName: m.team_b?.name ?? 'Team B',
            scoreA: m.result_a,
            scoreB: m.result_b,
            stage: m.stage,
            kickoffTime: m.result_entered_at ?? m.kickoff_time,
            predictions: preds,
          };
        });

        setMatches(mapped);
      } catch {
        // fall back to static
      } finally {
        setLoading(false);
      }
    }

    fetchCompleted();
  }, [leagueId]);

  // ── Cumulative accuracy trend for current player ──────────────────────────
  const accuracyTrend = useMemo<AccuracyPoint[]>(() => {
    const chronological = [...matches].reverse();
    let totalPredictions = 0;
    let correctOrExact = 0;

    return chronological.map((m, i) => {
      const myPred = m.predictions.find((p) => p.playerId === currentPlayerId);
      if (myPred && myPred.outcome !== 'no-pred') {
        totalPredictions++;
        if (myPred.outcome === 'exact' || myPred.outcome === 'correct') correctOrExact++;
      }
      const cumulative = totalPredictions > 0 ? Math.round((correctOrExact / totalPredictions) * 100) : 0;
      const matchAccuracy =
        myPred && myPred.outcome !== 'no-pred'
          ? myPred.outcome === 'exact' || myPred.outcome === 'correct'
            ? 100
            : 0
          : 0;
      return {
        matchLabel: `${m.teamAName.slice(0, 3)} v ${m.teamBName.slice(0, 3)}`,
        accuracy: matchAccuracy,
        cumulative,
      };
    });
  }, [matches, currentPlayerId]);

  // ── Summary stats ─────────────────────────────────────────────────────────
  const myStats = useMemo(() => {
    let totalPts = 0;
    let exact = 0;
    let correct = 0;
    let missed = 0;
    matches.forEach((m) => {
      const p = m.predictions.find((pred) => pred.playerId === currentPlayerId);
      if (!p || p.outcome === 'no-pred') return;
      totalPts += p.pointsEarned ?? 0;
      if (p.outcome === 'exact') exact++;
      else if (p.outcome === 'correct') correct++;
      else missed++;
    });
    const total = exact + correct + missed;
    const accuracy = total > 0 ? Math.round(((exact + correct) / total) * 100) : 0;
    return { totalPts, exact, correct, missed, total, accuracy };
  }, [matches, currentPlayerId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (matches.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl p-8 text-center">
        <Trophy size={32} className="text-muted-foreground mx-auto mb-3 opacity-40" />
        <p className="text-sm font-semibold text-foreground mb-1">No completed matches yet</p>
        <p className="text-xs text-muted-foreground">
          Results will appear here once matches are finalised.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* My performance summary */}
      {currentPlayerId && myStats.total > 0 && (
        <div className="bg-card border border-border rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <Target size={14} className="text-primary" />
            <span className="text-sm font-semibold text-foreground">Your Performance</span>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Points', value: myStats.totalPts, color: 'text-accent', bg: 'bg-accent/10' },
              { label: 'Accuracy', value: `${myStats.accuracy}%`, color: 'text-primary', bg: 'bg-primary/10' },
              { label: 'Exact', value: myStats.exact, color: 'text-amber-400', bg: 'bg-amber-400/10' },
              { label: 'Correct', value: myStats.correct, color: 'text-success', bg: 'bg-success/10' },
            ].map((s) => (
              <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center`}>
                <div className={`font-display text-xl font-extrabold ${s.color} tabular-nums`}>{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cumulative accuracy trend chart */}
      {currentPlayerId && accuracyTrend.length > 1 && (
        <div className="bg-card border border-border rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={14} className="text-primary" />
            <span className="text-sm font-semibold text-foreground">Cumulative Accuracy Trend</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {myStats.accuracy}% overall
            </span>
          </div>
          <ResponsiveContainer width="100%" height={160}>
            <LineChart data={accuracyTrend} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis
                dataKey="matchLabel"
                tick={{ fontSize: 9, fill: 'var(--muted-foreground)' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fontSize: 9, fill: 'var(--muted-foreground)' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip content={<TrendTooltip />} />
              <ReferenceLine y={50} stroke="rgba(255,255,255,0.1)" strokeDasharray="4 4" />
              <Line
                type="monotone"
                dataKey="cumulative"
                stroke="var(--primary)"
                strokeWidth={2}
                dot={{ r: 3, fill: 'var(--primary)', strokeWidth: 0 }}
                activeDot={{ r: 5, fill: 'var(--primary)' }}
              />
            </LineChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-1.5 mt-2">
            <BarChart2 size={10} className="text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              Cumulative % of predictions that were correct or exact
            </span>
          </div>
        </div>
      )}

      {/* Match cards */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Trophy size={14} className="text-accent" />
          <span className="text-sm font-semibold text-foreground">Completed Matches</span>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full ml-auto">
            {matches.length} matches
          </span>
        </div>
        {matches.map((match) => (
          <MatchCard key={match.id} match={match} currentPlayerId={currentPlayerId} />
        ))}
      </div>
    </div>
  );
}
