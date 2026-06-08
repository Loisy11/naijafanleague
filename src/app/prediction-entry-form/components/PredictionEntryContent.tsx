'use client';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle, Loader2, Lock, ChevronLeft, ChevronRight as ChevronRightIcon, ArrowLeft, Zap, Shield, Target as TargetIcon } from 'lucide-react';
import { toast } from 'sonner';
import MatchPredictionCard from './MatchPredictionCard';
import { getAllSessions } from '@/lib/leagueSession';
import {
  fetchMatchesWithPredictions,
  upsertPrediction,
  upsertManyPredictions,
  type MatchRow,
  type PredictionRow,
} from '@/lib/services/predictionService';
import { subscribeToMatchUpdates } from '@/lib/services/liveMatchService';
import { createClient } from '@/lib/supabase/client';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

export type MatchItem = {
  id: string;
  teamA: string;
  teamAFlag: string;
  teamB: string;
  teamBFlag: string;
  kickoff: string;
  kickoffRaw: string;
  matchday: number;
  group: string;
  isLocked: boolean;
  isDoubleForPlayer: boolean;
  existingPredA: number | null;
  existingPredB: number | null;
  resultA: number | null;
  resultB: number | null;
  pointsEarned: number | null;
  overUnderPrediction?: 'over' | 'under' | null;
  superpowerUsed?: string | null;
};

function formatKickoff(isoString: string): string {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const todayStr = now.toDateString();
    const tomorrowStr = new Date(now.getTime() + 86400000).toDateString();
    const timeStr = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) + ' WAT';
    if (date.toDateString() === todayStr) return `Today, ${timeStr}`;
    if (date.toDateString() === tomorrowStr) return `Tomorrow, ${timeStr}`;
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + timeStr;
  } catch {
    return isoString;
  }
}

function deriveMatchday(matchNumber: number): number {
  return Math.ceil(matchNumber / 8);
}

function buildMatchItems(
  matches: MatchRow[],
  predictions: PredictionRow[],
  playerCountryId: string
): MatchItem[] {
  const predMap = new Map<string, PredictionRow>();
  predictions.forEach((p) => predMap.set(p.matchId, p));

  return matches.map((m) => {
    const pred = predMap.get(m.id) ?? null;
    const isLocked = m.isFinal || new Date(m.kickoffTime) <= new Date();
    const isDoubleForPlayer = m.teamAId === playerCountryId || m.teamBId === playerCountryId;

    return {
      id: m.id,
      teamA: m.teamAName,
      teamAFlag: m.teamAFlag,
      teamB: m.teamBName,
      teamBFlag: m.teamBFlag,
      kickoff: formatKickoff(m.kickoffTime),
      kickoffRaw: m.kickoffTime,
      matchday: deriveMatchday(m.matchNumber),
      group: m.groupLetter ? `Group ${m.groupLetter}` : m.stage,
      isLocked,
      isDoubleForPlayer,
      existingPredA: pred ? pred.predictedA : null,
      existingPredB: pred ? pred.predictedB : null,
      resultA: m.resultA,
      resultB: m.resultB,
      pointsEarned: pred ? pred.pointsEarned : null,
      overUnderPrediction: null,
      superpowerUsed: null,
    };
  });
}

// ── Superpower types ──────────────────────────────────────────────────────────
interface SuperpowerState {
  doubleDown: number;
  shield: number;
  exactScoreLock: number;
}

const SUPERPOWER_INFO = [
  {
    key: 'double_down',
    label: 'Double Down',
    icon: <Zap size={16} className="text-purple-400" />,
    description: 'Points doubled if correct. Zero if wrong.',
    countKey: 'doubleDown' as keyof SuperpowerState,
  },
  {
    key: 'shield',
    label: 'Shield',
    icon: <Shield size={16} className="text-blue-400" />,
    description: 'Wrong prediction earns zero but score won\'t drop.',
    countKey: 'shield' as keyof SuperpowerState,
  },
  {
    key: 'exact_score_lock',
    label: 'Exact Score Lock',
    icon: <TargetIcon size={16} className="text-amber-400" />,
    description: 'Exact score earns triple points instead of double.',
    countKey: 'exactScoreLock' as keyof SuperpowerState,
  },
];

export default function PredictionEntryContent() {
  const searchParams = useSearchParams();
  const leagueIdParam = searchParams.get('league');

  const [allMatches, setAllMatches] = useState<MatchItem[]>([]);
  const [predictions, setPredictions] = useState<Record<string, { a: string; b: string }>>({});
  const [overUnder, setOverUnder] = useState<Record<string, 'over' | 'under' | null>>({});
  const [selectedSuperpower, setSelectedSuperpower] = useState<Record<string, string | null>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerCountryId, setPlayerCountryId] = useState<string>('');
  const [playerCountryFlag, setPlayerCountryFlag] = useState<string>('');
  const [playerCountryName, setPlayerCountryName] = useState<string>('');
  const [activeMatchday, setActiveMatchday] = useState<number>(1);
  const [superpowers, setSuperpowers] = useState<SuperpowerState>({ doubleDown: 1, shield: 1, exactScoreLock: 0 });

  // Touch/swipe state
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load session + data from Supabase
  useEffect(() => {
    const sessions = getAllSessions();
    const session = leagueIdParam
      ? sessions.find((s) => s.leagueId === leagueIdParam) ?? sessions[0] ?? null
      : sessions[0] ?? null;

    if (!session) {
      setLoadError('No active league session found. Please join or create a league first.');
      setLoading(false);
      return;
    }

    setPlayerId(session.playerId);
    setPlayerCountryId(session.countryId);
    setPlayerCountryFlag(session.countryFlag);
    setPlayerCountryName(session.countryName);

    // Load superpower counts from Supabase players table
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const loadSuperpowers = async () => {
      if (UUID_REGEX.test(session.playerId)) {
        try {
          const supabase = createClient();
          const { data: playerRow } = await supabase
            .from('players')
            .select('superpower_double_down, superpower_shield, superpower_exact_score_lock, has_fan_pass')
            .eq('id', session.playerId)
            .single();

          if (playerRow) {
            setSuperpowers({
              doubleDown: playerRow.superpower_double_down ?? 1,
              shield: playerRow.superpower_shield ?? 1,
              exactScoreLock: playerRow.superpower_exact_score_lock ?? 0,
            });
            return;
          }
        } catch { /* fall through to defaults */ }
      }
      // Fallback defaults
      const defaultSp: SuperpowerState = session.hasFanPass
        ? { doubleDown: 2, shield: 2, exactScoreLock: 1 }
        : { doubleDown: 1, shield: 1, exactScoreLock: 0 };
      setSuperpowers(defaultSp);
    };
    loadSuperpowers();

    fetchMatchesWithPredictions(session.playerId)
      .then(({ matches, predictions: preds }) => {
        const items = buildMatchItems(matches, preds, session.countryId);
        setAllMatches(items);

        // Default to first matchday with open matches
        const openMD = items.find((m) => !m.isLocked)?.matchday;
        const matchdays = Array.from(new Set(items.map((m) => m.matchday))).sort((a, b) => b - a);
        setActiveMatchday(openMD ?? matchdays[0] ?? 1);
      })
      .catch((err) => {
        console.error('Failed to load matches:', err);
        setLoadError('Failed to load matches. Please try again.');
      })
      .finally(() => setLoading(false));
  }, [leagueIdParam]);

  // Real-time subscription: update match scores as they come in
  useEffect(() => {
    const unsubscribe = subscribeToMatchUpdates((update) => {
      setAllMatches((prev) => {
        const match = prev.find((m) => m.id === update.id);
        if (!match) return prev;

        const wasNotFinal = !match.isLocked;
        const isNowFinal = update.isFinal;

        if (wasNotFinal && isNowFinal && update.resultA !== null && update.resultB !== null) {
          const scoreLabel = `${match.teamA} ${update.resultA}–${update.resultB} ${match.teamB}`;
          toast.success(`🏁 Result in: ${scoreLabel}`, {
            description: 'Final score confirmed — check your points!',
            duration: 6000,
          });
        }

        // Auto-calculate points when match goes final
        const myPredA = match.existingPredA;
        const myPredB = match.existingPredB;
        let autoPoints: number | null = match.pointsEarned;
        if (
          isNowFinal &&
          update.resultA !== null &&
          update.resultB !== null &&
          myPredA !== null &&
          myPredB !== null
        ) {
          if (myPredA === update.resultA && myPredB === update.resultB) {
            autoPoints = match.isDoubleForPlayer ? 12 : 6; // exact score
          } else {
            const predWinner = myPredA > myPredB ? 'A' : myPredA < myPredB ? 'B' : 'draw';
            const actualWinner =
              update.resultA > update.resultB
                ? 'A'
                : update.resultA < update.resultB
                ? 'B' :'draw';
            autoPoints =
              predWinner === actualWinner ? (match.isDoubleForPlayer ? 6 : 3) : 0;
          }
        }

        return prev.map((m) =>
          m.id === update.id
            ? {
                ...m,
                resultA: update.resultA,
                resultB: update.resultB,
                isLocked: update.isFinal || new Date(m.kickoffRaw) <= new Date(),
                pointsEarned: autoPoints,
              }
            : m
        );
      });
    });

    return () => { unsubscribe(); };
  }, []);

  // Auto-lock predictions at kickoff via a 30-second interval check
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      setAllMatches((prev) => {
        let changed = false;
        const updated = prev.map((m) => {
          if (!m.isLocked && new Date(m.kickoffRaw) <= now) {
            changed = true;
            return { ...m, isLocked: true };
          }
          return m;
        });
        return changed ? updated : prev;
      });
    }, 30000); // check every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const MATCHDAYS = Array.from(new Set(allMatches.map((m) => m.matchday))).sort((a, b) => b - a);
  const currentIndex = MATCHDAYS.indexOf(activeMatchday);

  const goToMatchday = useCallback((md: number) => { setActiveMatchday(md); }, []);
  const goPrev = useCallback(() => {
    if (currentIndex < MATCHDAYS.length - 1) setActiveMatchday(MATCHDAYS[currentIndex + 1]);
  }, [currentIndex, MATCHDAYS]);
  const goNext = useCallback(() => {
    if (currentIndex > 0) setActiveMatchday(MATCHDAYS[currentIndex - 1]);
  }, [currentIndex, MATCHDAYS]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 50) {
      if (dx < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
    touchStartY.current = null;
  }, [goNext, goPrev]);

  const matchesForDay = allMatches.filter((m) => m.matchday === activeMatchday);
  const openMatches = matchesForDay.filter((m) => !m.isLocked);
  const lockedMatches = matchesForDay.filter((m) => m.isLocked);

  const submittedCount = openMatches.filter(
    (m) => m.existingPredA !== null || predictions[m.id]?.a !== undefined
  ).length;

  const handleSave = async (matchId: string) => {
    const pred = predictions[matchId];
    if (!pred || pred.a === '' || pred.b === '') {
      toast.error('Enter both scores before saving');
      return;
    }
    if (!playerId) {
      toast.error('No active session. Please join a league first.');
      return;
    }
    if (!isValidUUID(playerId)) {
      toast.error('Predictions require a real league account. Please re-create your league to enable saving.');
      return;
    }
    setSaving(matchId);
    try {
      const result = await upsertPrediction(playerId, matchId, parseInt(pred.a, 10), parseInt(pred.b, 10));
      if (result) {
        setAllMatches((prev) =>
          prev.map((m) =>
            m.id === matchId
              ? { ...m, existingPredA: result.predictedA, existingPredB: result.predictedB }
              : m
          )
        );
        // Consume superpower if selected
        const sp = selectedSuperpower[matchId];
        if (sp && playerId && isValidUUID(playerId)) {
          setSuperpowers((prev) => {
            const updated = { ...prev };
            if (sp === 'double_down' && updated.doubleDown > 0) updated.doubleDown -= 1;
            if (sp === 'shield' && updated.shield > 0) updated.shield -= 1;
            if (sp === 'exact_score_lock' && updated.exactScoreLock > 0) updated.exactScoreLock -= 1;
            // Persist to Supabase
            const supabase = createClient();
            supabase
              .from('players')
              .update({
                superpower_double_down: updated.doubleDown,
                superpower_shield: updated.shield,
                superpower_exact_score_lock: updated.exactScoreLock,
              })
              .eq('id', playerId)
              .then(() => {});
            return updated;
          });
        }
        toast.success('Prediction saved!');
      } else {
        toast.error('Failed to save prediction. Please try again.');
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to save prediction.');
    } finally {
      setSaving(null);
    }
  };

  const handleSaveAll = async () => {
    const unsaved = openMatches.filter(
      (m) =>
        predictions[m.id]?.a !== undefined &&
        predictions[m.id]?.b !== undefined &&
        predictions[m.id]?.a !== '' &&
        predictions[m.id]?.b !== '' &&
        m.existingPredA === null
    );
    if (unsaved.length === 0) {
      toast.error('No new predictions to save');
      return;
    }
    if (!playerId) {
      toast.error('No active session. Please join a league first.');
      return;
    }
    if (!isValidUUID(playerId)) {
      toast.error('Predictions require a real league account. Please re-create your league to enable saving.');
      return;
    }
    setSaving('all');
    try {
      const items = unsaved.map((m) => ({
        matchId: m.id,
        predictedA: parseInt(predictions[m.id].a, 10),
        predictedB: parseInt(predictions[m.id].b, 10),
      }));
      const results = await upsertManyPredictions(playerId, items);
      if (results.length > 0) {
        const resultMap = new Map(results.map((r) => [r.matchId, r]));
        setAllMatches((prev) =>
          prev.map((m) => {
            const r = resultMap.get(m.id);
            return r ? { ...m, existingPredA: r.predictedA, existingPredB: r.predictedB } : m;
          })
        );
        toast.success(`${results.length} prediction${results.length > 1 ? 's' : ''} saved!`);
      } else {
        toast.error('Failed to save predictions. Please try again.');
      }
    } catch (err: any) {
      toast.error(err?.message ?? 'Failed to save predictions.');
    } finally {
      setSaving(null);
    }
  };

  const isOpenMatchday = openMatches.length > 0;

  // Loading state
  if (loading) {
    return (
      <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">Loading matches…</p>
        </div>
      </div>
    );
  }

  // Error state
  if (loadError) {
    return (
      <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <p className="text-destructive font-semibold">{loadError}</p>
          <Link href="/my-leagues" className="text-primary text-sm underline">
            Go to My Leagues
          </Link>
        </div>
      </div>
    );
  }

  const leagueDashboardHref = leagueIdParam ? `/league-dashboard?league=${leagueIdParam}` : '/league-dashboard';

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back button */}
      <Link
        href={leagueDashboardHref}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[48px] px-0"
      >
        <ArrowLeft size={16} />
        Back to League
      </Link>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase">
            Enter Predictions
          </h1>
          <p className="text-secondary-foreground text-sm mt-1">
            Predictions lock at kickoff. Exact score = 6pts. Correct result = 3pts.
          </p>
        </div>

        {isOpenMatchday && (
          <div className="flex items-center gap-3">
            <div className="bg-card border border-border rounded-xl px-4 py-2.5 text-center">
              <div className="font-display text-2xl font-extrabold text-primary tabular-nums">
                {submittedCount}/{openMatches.length}
              </div>
              <div className="text-xs text-muted-foreground">Submitted</div>
            </div>
            <button
              onClick={handleSaveAll}
              disabled={saving === 'all'}
              className="flex items-center gap-2 bg-primary text-primary-foreground font-semibold text-sm px-4 py-2.5 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-60"
            >
              {saving === 'all' ? (
                <><Loader2 size={15} className="animate-spin" /> Saving…</>
              ) : (
                <><CheckCircle size={15} /> Save All</>
              )}
            </button>
          </div>
        )}
      </div>

      {/* ── Matchday Tab Bar ── */}
      <div className="relative mb-6">
        <div className="flex items-center gap-2">
          <button
            onClick={goPrev}
            disabled={currentIndex >= MATCHDAYS.length - 1}
            className="flex-shrink-0 w-8 h-8 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            aria-label="Previous matchday"
          >
            <ChevronLeft size={15} />
          </button>

          <div className="flex-1 overflow-x-auto scrollbar-hide">
            <div className="flex gap-1.5 min-w-max">
              {MATCHDAYS.map((md) => {
                const mdMatches = allMatches.filter((m) => m.matchday === md);
                const hasOpen = mdMatches.some((m) => !m.isLocked);
                const isActive = md === activeMatchday;
                return (
                  <button
                    key={md}
                    onClick={() => goToMatchday(md)}
                    className={`relative flex-shrink-0 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-150 ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/30'
                    }`}
                  >
                    MD{md}
                    {hasOpen && (
                      <span className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ${isActive ? 'bg-accent' : 'bg-primary'} animate-pulse`} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={goNext}
            disabled={currentIndex <= 0}
            className="flex-shrink-0 w-8 h-8 rounded-lg border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            aria-label="Next matchday"
          >
            <ChevronRightIcon size={15} />
          </button>
        </div>

        <p className="text-xs text-muted-foreground text-center mt-2 sm:hidden">
          ← Swipe to switch matchdays →
        </p>
      </div>

      {/* ── Swipeable content area ── */}
      <div
        ref={containerRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="select-none"
      >
        {/* Your country banner */}
        {isOpenMatchday && playerCountryName && (
          <div className="flex items-center gap-3 bg-accent/10 border border-accent/25 rounded-xl px-4 py-3 mb-6">
            <span className="text-2xl">{playerCountryFlag}</span>
            <div className="flex-1">
              <div className="text-sm font-semibold text-foreground">
                You own <span className="text-accent">{playerCountryName}</span> — their matches earn you double points
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Predict {playerCountryName} matches correctly for bonus points.
              </div>
            </div>
            <span className="double-pts-badge flex-shrink-0">2× PTS</span>
          </div>
        )}

        {/* Open predictions */}
        {openMatches.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <h2 className="font-display text-lg font-bold text-foreground uppercase">
                Matchday {activeMatchday} — Open
              </h2>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                {openMatches.length} matches
              </span>
            </div>

            <div className="space-y-4">
              {openMatches.map((match) => (
                <div key={match.id} className="bg-card border border-border rounded-2xl overflow-hidden">
                  <MatchPredictionCard
                    match={match}
                    prediction={predictions[match.id]}
                    onPredictionChange={(a, b) =>
                      setPredictions((prev) => ({ ...prev, [match.id]: { a, b } }))
                    }
                    onSave={() => handleSave(match.id)}
                    isSaving={saving === match.id}
                  />

                  {/* Over/Under Toggle */}
                  <div className="px-4 pb-3 border-t border-border/50 pt-3">
                    <p className="text-xs text-muted-foreground font-medium mb-2">Over/Under 2.5 goals (bonus +1pt)</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setOverUnder((prev) => ({
                          ...prev,
                          [match.id]: prev[match.id] === 'over' ? null : 'over',
                        }))}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-all ${
                          overUnder[match.id] === 'over' ?'bg-primary text-primary-foreground border-primary' :'border-border text-muted-foreground hover:border-primary/40'
                        }`}
                      >
                        Over 2.5 goals
                      </button>
                      <button
                        onClick={() => setOverUnder((prev) => ({
                          ...prev,
                          [match.id]: prev[match.id] === 'under' ? null : 'under',
                        }))}
                        className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-all ${
                          overUnder[match.id] === 'under' ?'bg-primary text-primary-foreground border-primary' :'border-border text-muted-foreground hover:border-primary/40'
                        }`}
                      >
                        Under 2.5 goals
                      </button>
                    </div>
                  </div>

                  {/* Superpower Section */}
                  <div className="px-4 pb-4 border-t border-border/50 pt-3">
                    <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
                      Activate a Superpower (optional)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {SUPERPOWER_INFO.map((sp) => {
                        const count = superpowers[sp.countKey];
                        const isSelected = selectedSuperpower[match.id] === sp.key;
                        const isDisabled = count === 0;
                        return (
                          <button
                            key={sp.key}
                            onClick={() => {
                              if (isDisabled) return;
                              setSelectedSuperpower((prev) => ({
                                ...prev,
                                [match.id]: prev[match.id] === sp.key ? null : sp.key,
                              }));
                            }}
                            disabled={isDisabled}
                            className={`relative flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center transition-all ${
                              isSelected
                                ? 'border-purple-500 bg-purple-500/10 shadow-[0_0_12px_rgba(155,89,182,0.3)]'
                                : isDisabled
                                ? 'border-border opacity-40 cursor-not-allowed' :'border-border hover:border-purple-400/50'
                            }`}
                          >
                            {sp.icon}
                            <span className="text-xs font-semibold text-foreground leading-tight">{sp.label}</span>
                            <span className="text-xs text-muted-foreground">{count} left</span>
                            {isSelected && (
                              <span className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 rounded-full flex items-center justify-center">
                                <CheckCircle size={10} className="text-white" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Locked / past results */}
        {lockedMatches.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Lock size={15} className="text-muted-foreground" />
              <h2 className="font-display text-lg font-bold text-foreground uppercase">
                Matchday {activeMatchday} — Results Confirmed
              </h2>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                {lockedMatches.length} matches
              </span>
            </div>

            <div className="flex items-center gap-2 bg-muted/40 border border-border rounded-xl px-3 py-2.5 mb-4">
              <Lock size={12} className="text-muted-foreground flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                Predictions lock automatically at kickoff. Results below show your submitted pick vs the actual score.
              </p>
            </div>

            <div className="space-y-3">
              {lockedMatches.map((match) => (
                <MatchPredictionCard
                  key={match.id}
                  match={match}
                  prediction={undefined}
                  onPredictionChange={() => {}}
                  onSave={() => {}}
                  isSaving={false}
                />
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {matchesForDay.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-lg font-semibold">No matches for Matchday {activeMatchday}</p>
            <p className="text-sm mt-1">Check another matchday tab above.</p>
          </div>
        )}

        {allMatches.length === 0 && !loading && (
          <div className="text-center py-16 text-muted-foreground">
            <p className="text-lg font-semibold">No matches available yet</p>
            <p className="text-sm mt-1">Matches will appear here once the tournament schedule is published.</p>
          </div>
        )}
      </div>
    </div>
  );
}