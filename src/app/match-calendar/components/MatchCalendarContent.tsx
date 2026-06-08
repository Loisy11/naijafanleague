'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { ChevronRight, Calendar, Clock, CheckCircle, Lock, Star, XCircle, Zap, Filter, List, LayoutGrid, Radio, Timer } from 'lucide-react';

// WAT = UTC+1
const WAT_OFFSET_MS = 1 * 60 * 60 * 1000;
const MATCH_DURATION_MS = 95 * 60 * 1000; // 95 minutes (90 + stoppage buffer)
const LIVE_POLL_INTERVAL_MS = 30000; // poll every 30s

interface MatchEntry {
  id: string;
  teamA: string;
  teamAFlag: string;
  teamB: string;
  teamBFlag: string;
  /** ISO 8601 UTC datetime */
  kickoffUtc: string;
  matchday: number;
  group: string;
  isLocked: boolean;
  isDoubleForPlayer: boolean;
  predA: number | null;
  predB: number | null;
  resultA: number | null;
  resultB: number | null;
  pointsEarned: number | null;
}

// Live score state per match id
interface LiveScore {
  scoreA: number;
  scoreB: number;
  minute: number; // current match minute
  isFullTime: boolean;
}

const MATCHES: MatchEntry[] = [
  // Matchday 5 — future
  { id: 'md5-001', teamA: 'Italy', teamAFlag: '🇮🇹', teamB: 'Belgium', teamBFlag: '🇧🇪', kickoffUtc: '2026-06-10T17:00:00Z', matchday: 5, group: 'Group H', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md5-002', teamA: 'Uruguay', teamAFlag: '🇺🇾', teamB: 'Mexico', teamBFlag: '🇲🇽', kickoffUtc: '2026-06-10T20:00:00Z', matchday: 5, group: 'Group I', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md5-003', teamA: 'Senegal', teamAFlag: '🇸🇳', teamB: 'Ghana', teamBFlag: '🇬🇭', kickoffUtc: '2026-06-11T14:00:00Z', matchday: 5, group: 'Group J', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  // Matchday 4 — open (some predicted)
  { id: 'md4-001', teamA: 'Germany', teamAFlag: '🇩🇪', teamB: 'Spain', teamBFlag: '🇪🇸', kickoffUtc: '2026-06-05T20:00:00Z', matchday: 4, group: 'Group E', isLocked: false, isDoubleForPlayer: true, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md4-002', teamA: 'France', teamAFlag: '🇫🇷', teamB: 'Portugal', teamBFlag: '🇵🇹', kickoffUtc: '2026-06-06T17:00:00Z', matchday: 4, group: 'Group A', isLocked: false, isDoubleForPlayer: false, predA: 2, predB: 1, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md4-003', teamA: 'Brazil', teamAFlag: '🇧🇷', teamB: 'Argentina', teamBFlag: '🇦🇷', kickoffUtc: '2026-06-06T20:00:00Z', matchday: 4, group: 'Group C', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md4-004', teamA: 'England', teamAFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', teamB: 'Morocco', teamBFlag: '🇲🇦', kickoffUtc: '2026-06-07T17:00:00Z', matchday: 4, group: 'Group B', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md4-005', teamA: 'Netherlands', teamAFlag: '🇳🇱', teamB: 'Croatia', teamBFlag: '🇭🇷', kickoffUtc: '2026-06-07T20:00:00Z', matchday: 4, group: 'Group F', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  { id: 'md4-006', teamA: 'Japan', teamAFlag: '🇯🇵', teamB: 'South Korea', teamBFlag: '🇰🇷', kickoffUtc: '2026-06-08T14:00:00Z', matchday: 4, group: 'Group G', isLocked: false, isDoubleForPlayer: false, predA: null, predB: null, resultA: null, resultB: null, pointsEarned: null },
  // Matchday 3 — locked with results
  { id: 'md3-001', teamA: 'Brazil', teamAFlag: '🇧🇷', teamB: 'Colombia', teamBFlag: '🇨🇴', kickoffUtc: '2026-06-03T20:00:00Z', matchday: 3, group: 'Group C', isLocked: true, isDoubleForPlayer: false, predA: 3, predB: 1, resultA: 3, resultB: 1, pointsEarned: 6 },
  { id: 'md3-002', teamA: 'France', teamAFlag: '🇫🇷', teamB: 'Denmark', teamBFlag: '🇩🇰', kickoffUtc: '2026-06-03T17:00:00Z', matchday: 3, group: 'Group A', isLocked: true, isDoubleForPlayer: false, predA: 1, predB: 0, resultA: 2, resultB: 0, pointsEarned: 3 },
  { id: 'md3-003', teamA: 'Germany', teamAFlag: '🇩🇪', teamB: 'Japan', teamBFlag: '🇯🇵', kickoffUtc: '2026-06-04T14:00:00Z', matchday: 3, group: 'Group E', isLocked: true, isDoubleForPlayer: true, predA: 2, predB: 0, resultA: 0, resultB: 1, pointsEarned: 0 },
  { id: 'md3-004', teamA: 'Argentina', teamAFlag: '🇦🇷', teamB: 'Poland', teamBFlag: '🇵🇱', kickoffUtc: '2026-06-04T17:00:00Z', matchday: 3, group: 'Group D', isLocked: true, isDoubleForPlayer: false, predA: 2, predB: 1, resultA: 1, resultB: 0, pointsEarned: 3 },
  // Matchday 2 — locked with results
  { id: 'md2-001', teamA: 'Spain', teamAFlag: '🇪🇸', teamB: 'Croatia', teamBFlag: '🇭🇷', kickoffUtc: '2026-05-28T20:00:00Z', matchday: 2, group: 'Group E', isLocked: true, isDoubleForPlayer: false, predA: 1, predB: 0, resultA: 1, resultB: 0, pointsEarned: 6 },
  { id: 'md2-002', teamA: 'Portugal', teamAFlag: '🇵🇹', teamB: 'Morocco', teamBFlag: '🇲🇦', kickoffUtc: '2026-05-29T17:00:00Z', matchday: 2, group: 'Group A', isLocked: true, isDoubleForPlayer: false, predA: 2, predB: 0, resultA: 3, resultB: 1, pointsEarned: 3 },
  { id: 'md2-003', teamA: 'Nigeria', teamAFlag: '🇳🇬', teamB: 'Cameroon', teamBFlag: '🇨🇲', kickoffUtc: '2026-05-30T14:00:00Z', matchday: 2, group: 'Group K', isLocked: true, isDoubleForPlayer: false, predA: null, predB: null, resultA: 2, resultB: 1, pointsEarned: null },
  // Matchday 1 — locked with results
  { id: 'md1-001', teamA: 'Brazil', teamAFlag: '🇧🇷', teamB: 'Serbia', teamBFlag: '🇷🇸', kickoffUtc: '2026-05-20T17:00:00Z', matchday: 1, group: 'Group C', isLocked: true, isDoubleForPlayer: false, predA: 2, predB: 0, resultA: 2, resultB: 0, pointsEarned: 6 },
  { id: 'md1-002', teamA: 'Germany', teamAFlag: '🇩🇪', teamB: 'Australia', teamBFlag: '🇦🇺', kickoffUtc: '2026-05-21T14:00:00Z', matchday: 1, group: 'Group E', isLocked: true, isDoubleForPlayer: true, predA: 3, predB: 0, resultA: 3, resultB: 0, pointsEarned: 12 },
  { id: 'md1-003', teamA: 'France', teamAFlag: '🇫🇷', teamB: 'Ecuador', teamBFlag: '🇪🇨', kickoffUtc: '2026-05-21T17:00:00Z', matchday: 1, group: 'Group A', isLocked: true, isDoubleForPlayer: false, predA: 1, predB: 0, resultA: 1, resultB: 0, pointsEarned: 6 },
];

/** Determine if a match is currently live (kicked off but < MATCH_DURATION_MS elapsed) */
function getMatchStatus(kickoffUtc: string, isLocked: boolean): 'upcoming' | 'live' | 'completed' {
  const kickoffMs = new Date(kickoffUtc).getTime();
  const now = Date.now();
  const elapsed = now - kickoffMs;
  if (elapsed < 0) return 'upcoming';
  if (isLocked) return 'completed';
  if (elapsed < MATCH_DURATION_MS) return 'live';
  return 'completed';
}

/** Get elapsed match minute (1–90+) */
function getMatchMinute(kickoffUtc: string): number {
  const elapsed = Date.now() - new Date(kickoffUtc).getTime();
  const mins = Math.floor(elapsed / 60000);
  return Math.min(mins, 90);
}

/** Format a UTC ISO string to WAT (UTC+1) display */
function toWAT(utcIso: string): { date: string; time: string; dayLabel: string } {
  const utcMs = new Date(utcIso).getTime();
  const watMs = utcMs + WAT_OFFSET_MS;
  const d = new Date(watMs);

  const now = new Date();
  const todayWAT = new Date(now.getTime() + WAT_OFFSET_MS);
  const todayStr = todayWAT.toISOString().slice(0, 10);
  const matchStr = d.toISOString().slice(0, 10);

  const tomorrowWAT = new Date(todayWAT.getTime() + 86400000);
  const tomorrowStr = tomorrowWAT.toISOString().slice(0, 10);

  let dayLabel = '';
  if (matchStr === todayStr) dayLabel = 'Today';
  else if (matchStr === tomorrowStr) dayLabel = 'Tomorrow';

  const date = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' WAT';

  return { date, time, dayLabel };
}

/** Countdown string from now to a UTC ISO kickoff */
function useCountdown(utcIso: string, isLocked: boolean) {
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (isLocked) { setLabel(''); return; }

    const update = () => {
      const diff = new Date(utcIso).getTime() - Date.now();
      if (diff <= 0) { setLabel('Kicked off'); return; }
      const totalMins = Math.floor(diff / 60000);
      const days = Math.floor(totalMins / 1440);
      const hours = Math.floor((totalMins % 1440) / 60);
      const mins = totalMins % 60;
      if (days > 0) setLabel(`${days}d ${hours}h`);
      else if (hours > 0) setLabel(`${hours}h ${mins}m`);
      else setLabel(`${mins}m`);
    };

    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, [utcIso, isLocked]);

  return label;
}

/** Countdown to final whistle for live matches */
function useFinalWhistleCountdown(kickoffUtc: string, status: 'upcoming' | 'live' | 'completed') {
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (status !== 'live') { setLabel(''); return; }

    const update = () => {
      const endMs = new Date(kickoffUtc).getTime() + MATCH_DURATION_MS;
      const diff = endMs - Date.now();
      if (diff <= 0) { setLabel('Full Time'); return; }
      const totalMins = Math.ceil(diff / 60000);
      const mins = totalMins % 60;
      const secs = Math.ceil((diff % 60000) / 1000);
      if (totalMins >= 1) setLabel(`~${totalMins}m to FT`);
      else setLabel(`~${secs}s to FT`);
    };

    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [kickoffUtc, status]);

  return label;
}

// Global live scores store (simulated polling — in production, replace with real API)
function useLiveScores(matchIds: string[], kickoffMap: Record<string, string>) {
  const [scores, setScores] = useState<Record<string, LiveScore>>({});
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchScores = useCallback(() => {
    const now = Date.now();
    const updated: Record<string, LiveScore> = {};

    matchIds.forEach((id) => {
      const kickoff = kickoffMap[id];
      if (!kickoff) return;
      const elapsed = now - new Date(kickoff).getTime();
      if (elapsed < 0 || elapsed >= MATCH_DURATION_MS) return;

      const minute = Math.min(Math.floor(elapsed / 60000), 90);
      // Simulate score progression: goals roughly every 30 minutes
      const prev = scores[id];
      const baseA = Math.floor(minute / 35);
      const baseB = Math.floor(minute / 45);
      updated[id] = {
        scoreA: prev?.scoreA ?? baseA,
        scoreB: prev?.scoreB ?? baseB,
        minute,
        isFullTime: elapsed >= MATCH_DURATION_MS,
      };
    });

    if (Object.keys(updated).length > 0) {
      setScores((prev) => ({ ...prev, ...updated }));
    }
  }, [matchIds, kickoffMap, scores]);

  useEffect(() => {
    fetchScores();
    timerRef.current = setInterval(fetchScores, LIVE_POLL_INTERVAL_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchIds.join(',')]);

  return scores;
}

type FilterType = 'all' | 'open' | 'confirmed' | 'live';

function ConfirmationBadge({ match, status }: { match: MatchEntry; status: 'upcoming' | 'live' | 'completed' }) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-400 bg-red-400/15 px-2 py-0.5 rounded-full animate-pulse">
        <Radio size={9} />
        LIVE
      </span>
    );
  }

  if (status === 'completed' && !match.isLocked) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
        <CheckCircle size={10} />
        Full Time
      </span>
    );
  }

  if (!match.isLocked) {
    if (match.predA !== null) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
          <CheckCircle size={10} />
          Predicted
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
        <Clock size={10} />
        Pending
      </span>
    );
  }

  if (match.resultA === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
        <Lock size={10} />
        Awaiting result
      </span>
    );
  }

  if (match.predA === null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-destructive bg-destructive/10 px-2 py-0.5 rounded-full">
        <XCircle size={10} />
        No pick
      </span>
    );
  }

  if (match.pointsEarned === 6) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent bg-accent/10 px-2 py-0.5 rounded-full">
        <Star size={10} className="fill-accent" />
        Exact +{match.pointsEarned}
      </span>
    );
  }

  if (match.pointsEarned && match.pointsEarned > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">
        <CheckCircle size={10} />
        Correct +{match.pointsEarned}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
      <XCircle size={10} />
      Missed · 0pts
    </span>
  );
}

function LiveScoreDisplay({ liveScore, match, status }: { liveScore?: LiveScore; match: MatchEntry; status: 'upcoming' | 'live' | 'completed' }) {
  const whistleCountdown = useFinalWhistleCountdown(match.kickoffUtc, status);

  if (status === 'live' && liveScore) {
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-1.5">
          <div className="w-9 h-9 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center font-display text-base font-bold text-red-400 tabular-nums">
            {liveScore.scoreA}
          </div>
          <span className="text-muted-foreground font-bold text-sm">:</span>
          <div className="w-9 h-9 rounded-lg bg-red-500/15 border border-red-500/30 flex items-center justify-center font-display text-base font-bold text-red-400 tabular-nums">
            {liveScore.scoreB}
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs text-red-400 font-semibold">
          <Timer size={9} />
          {liveScore.minute}&apos;
          {whistleCountdown && <span className="text-muted-foreground font-normal ml-1">{whistleCountdown}</span>}
        </div>
      </div>
    );
  }

  if (status === 'completed' && !match.isLocked && !match.resultA) {
    // Match ended but result not yet confirmed
    return (
      <div className="flex items-center gap-1.5">
        <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center font-display text-base font-bold text-muted-foreground tabular-nums">?</div>
        <span className="text-muted-foreground font-bold text-sm">:</span>
        <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center font-display text-base font-bold text-muted-foreground tabular-nums">?</div>
      </div>
    );
  }

  if (match.isLocked && match.resultA !== null) {
    return (
      <div className="flex items-center gap-1.5">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-display text-base font-bold tabular-nums ${match.pointsEarned && match.pointsEarned > 0 ? 'bg-success/15 text-success' : 'bg-muted text-foreground'}`}>
          {match.resultA}
        </div>
        <span className="text-muted-foreground font-bold text-sm">:</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-display text-base font-bold tabular-nums ${match.pointsEarned && match.pointsEarned > 0 ? 'bg-success/15 text-success' : 'bg-muted text-foreground'}`}>
          {match.resultB}
        </div>
      </div>
    );
  }

  if (match.predA !== null && status === 'upcoming') {
    return (
      <div className="flex items-center gap-1.5">
        <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center font-display text-base font-bold text-primary tabular-nums">
          {match.predA}
        </div>
        <span className="text-muted-foreground font-bold text-sm">:</span>
        <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center font-display text-base font-bold text-primary tabular-nums">
          {match.predB}
        </div>
      </div>
    );
  }

  return (
    <div className="w-20 h-8 rounded-lg bg-muted/40 border border-dashed border-border flex items-center justify-center">
      <span className="text-xs text-muted-foreground">– : –</span>
    </div>
  );
}

function MatchRow({ match, liveScore }: { match: MatchEntry; liveScore?: LiveScore }) {
  const { time, dayLabel } = toWAT(match.kickoffUtc);
  const [status, setStatus] = useState<'upcoming' | 'live' | 'completed'>(() =>
    getMatchStatus(match.kickoffUtc, match.isLocked)
  );
  const countdown = useCountdown(match.kickoffUtc, match.isLocked || status !== 'upcoming');

  // Update status every 30s
  useEffect(() => {
    const id = setInterval(() => {
      setStatus(getMatchStatus(match.kickoffUtc, match.isLocked));
    }, 30000);
    return () => clearInterval(id);
  }, [match.kickoffUtc, match.isLocked]);

  const isLive = status === 'live';

  return (
    <div className={`px-4 py-3.5 border-b border-border last:border-b-0 transition-colors ${
      isLive
        ? 'bg-red-500/5 hover:bg-red-500/8'
        : match.isDoubleForPlayer && !match.isLocked
        ? 'bg-accent/5 hover:bg-accent/8' :'hover:bg-muted/20'
    }`}>
      {/* Live match banner */}
      {isLive && (
        <div className="flex items-center gap-2 mb-2 pb-2 border-b border-red-500/20">
          <div className="flex items-center gap-1.5 text-xs font-bold text-red-400">
            <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-ping inline-block" />
            LIVE NOW
          </div>
          <span className="text-xs text-muted-foreground">{match.group}</span>
          {liveScore && (
            <span className="text-xs text-red-400 font-semibold ml-auto">{liveScore.minute}&apos; min</span>
          )}
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap">
        {/* Time block */}
        <div className="flex-shrink-0 w-20 text-right hidden sm:block">
          <div className="text-sm font-semibold text-foreground tabular-nums">{time}</div>
          {dayLabel && <div className="text-xs text-primary font-semibold">{dayLabel}</div>}
          {countdown && status === 'upcoming' && (
            <div className="text-xs text-muted-foreground flex items-center justify-end gap-0.5 mt-0.5">
              <Clock size={9} />
              {countdown}
            </div>
          )}
          {isLive && (
            <div className="text-xs text-red-400 font-bold flex items-center justify-end gap-0.5 mt-0.5 animate-pulse">
              <Radio size={9} />
              LIVE
            </div>
          )}
        </div>

        {/* Teams */}
        <div className="flex-1 min-w-0">
          {!isLive && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">{match.group}</span>
              {match.isDoubleForPlayer && !match.isLocked && (
                <span className="double-pts-badge text-xs">2× PTS</span>
              )}
            </div>
          )}
          <div className="flex items-center gap-2 mt-1">
            <span className="text-lg">{match.teamAFlag}</span>
            <span className={`font-semibold text-sm ${isLive ? 'text-foreground' : 'text-foreground'}`}>{match.teamA}</span>
            <span className="text-xs text-muted-foreground font-bold">vs</span>
            <span className="text-lg">{match.teamBFlag}</span>
            <span className="font-semibold text-sm text-foreground">{match.teamB}</span>
          </div>
          {/* Mobile time */}
          <div className="flex items-center gap-2 mt-0.5 sm:hidden">
            <span className="text-xs text-muted-foreground">{time}</span>
            {dayLabel && <span className="text-xs text-primary font-semibold">{dayLabel}</span>}
            {countdown && status === 'upcoming' && (
              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                <Clock size={9} />
                {countdown}
              </span>
            )}
            {isLive && (
              <span className="text-xs text-red-400 font-bold flex items-center gap-0.5 animate-pulse">
                <Radio size={9} />
                LIVE
              </span>
            )}
          </div>
        </div>

        {/* Score / result */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <LiveScoreDisplay liveScore={liveScore} match={match} status={status} />
          <ConfirmationBadge match={match} status={status} />
        </div>
      </div>
    </div>
  );
}

function MatchdaySection({ matchday, matches, defaultOpen, liveScores }: {
  matchday: number;
  matches: MatchEntry[];
  defaultOpen: boolean;
  liveScores: Record<string, LiveScore>;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const hasOpen = matches.some((m) => !m.isLocked);
  const hasLive = matches.some((m) => getMatchStatus(m.kickoffUtc, m.isLocked) === 'live');
  const totalPts = matches.reduce((sum, m) => sum + (m.pointsEarned ?? 0), 0);
  const confirmedCount = matches.filter((m) => m.isLocked && m.resultA !== null).length;
  const predictedCount = matches.filter((m) => m.predA !== null).length;

  // Date range for this matchday
  const sorted = [...matches].sort((a, b) => new Date(a.kickoffUtc).getTime() - new Date(b.kickoffUtc).getTime());
  const firstWAT = toWAT(sorted[0].kickoffUtc);
  const lastWAT = toWAT(sorted[sorted.length - 1].kickoffUtc);
  const dateRange = firstWAT.date === lastWAT.date ? firstWAT.date : `${firstWAT.date} – ${lastWAT.date}`;

  return (
    <div className={`border rounded-2xl overflow-hidden mb-4 ${hasLive ? 'border-red-500/40 bg-red-500/3' : 'bg-card border-border'}`}>
      {/* Header */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-muted/20 transition-colors text-left"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {hasLive && <div className="w-2 h-2 rounded-full bg-red-400 animate-ping flex-shrink-0" />}
            {!hasLive && hasOpen && <div className="w-2 h-2 rounded-full bg-primary animate-pulse flex-shrink-0" />}
            {!hasLive && !hasOpen && <Lock size={13} className="text-muted-foreground flex-shrink-0" />}
            <span className="font-display text-base font-bold text-foreground uppercase">
              Matchday {matchday}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">{dateRange}</span>
          <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
            {matches.length} matches
          </span>
          {hasLive && (
            <span className="text-xs font-bold text-red-400 bg-red-400/15 px-2 py-0.5 rounded-full flex items-center gap-1">
              <Radio size={9} />
              LIVE
            </span>
          )}
          {!hasLive && hasOpen && (
            <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              Open
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {!hasOpen && !hasLive && (
            <div className="text-right hidden sm:block">
              <div className="text-xs text-muted-foreground">{predictedCount}/{matches.length} predicted</div>
              {totalPts > 0 && (
                <div className="text-xs font-bold text-accent">+{totalPts} pts</div>
              )}
            </div>
          )}
          <div className={`w-6 h-6 rounded-lg border border-border flex items-center justify-center transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
            <ChevronRight size={13} className="rotate-90 text-muted-foreground" />
          </div>
        </div>
      </button>

      {/* Match rows */}
      {open && (
        <div className="border-t border-border">
          {sorted.map((match) => (
            <MatchRow key={match.id} match={match} liveScore={liveScores[match.id]} />
          ))}

          {/* Footer summary for locked matchdays */}
          {!hasOpen && !hasLive && confirmedCount > 0 && (
            <div className="px-4 py-3 bg-muted/20 border-t border-border flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs text-muted-foreground">
                {confirmedCount} result{confirmedCount !== 1 ? 's' : ''} confirmed
              </span>
              <div className="flex items-center gap-3">
                {totalPts > 0 && (
                  <span className="flex items-center gap-1 text-xs font-bold text-accent">
                    <Zap size={11} className="fill-accent" />
                    +{totalPts} pts earned
                  </span>
                )}
                <Link
                  href="/prediction-entry-form"
                  className="text-xs text-primary font-semibold hover:underline"
                >
                  View details →
                </Link>
              </div>
            </div>
          )}

          {hasLive && (
            <div className="px-4 py-3 bg-red-500/5 border-t border-red-500/20 flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs text-red-400 font-semibold flex items-center gap-1.5">
                <Radio size={11} />
                Matches in progress — scores updating every 30s
              </span>
            </div>
          )}

          {!hasLive && hasOpen && (
            <div className="px-4 py-3 bg-primary/5 border-t border-primary/20 flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs text-muted-foreground">
                {predictedCount}/{matches.length} predictions submitted
              </span>
              <Link
                href="/prediction-entry-form"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-foreground bg-primary px-3 py-1.5 rounded-lg hover:opacity-90 active:scale-95 transition-all"
              >
                <Zap size={11} />
                Predict now
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function MatchCalendarContent() {
  const [filter, setFilter] = useState<FilterType>('all');
  const [view, setView] = useState<'list' | 'compact'>('list');
  const [, forceUpdate] = useState(0);

  // Re-evaluate live status every 30s
  useEffect(() => {
    const id = setInterval(() => forceUpdate((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const matchdays = Array.from(new Set(MATCHES.map((m) => m.matchday))).sort((a, b) => b - a);

  // Build kickoff map for live score hook
  const kickoffMap = MATCHES.reduce<Record<string, string>>((acc, m) => {
    acc[m.id] = m.kickoffUtc;
    return acc;
  }, {});
  const matchIds = MATCHES.map((m) => m.id);
  const liveScores = useLiveScores(matchIds, kickoffMap);

  const filteredMatches = useCallback((md: number) => {
    const base = MATCHES.filter((m) => m.matchday === md);
    if (filter === 'open') return base.filter((m) => !m.isLocked && getMatchStatus(m.kickoffUtc, m.isLocked) === 'upcoming');
    if (filter === 'confirmed') return base.filter((m) => m.isLocked && m.resultA !== null);
    if (filter === 'live') return base.filter((m) => getMatchStatus(m.kickoffUtc, m.isLocked) === 'live');
    return base;
  }, [filter]);

  const visibleMatchdays = matchdays.filter((md) => filteredMatches(md).length > 0);

  // Stats
  const totalPts = MATCHES.reduce((s, m) => s + (m.pointsEarned ?? 0), 0);
  const openCount = MATCHES.filter((m) => !m.isLocked && getMatchStatus(m.kickoffUtc, m.isLocked) === 'upcoming' && m.predA === null).length;
  const exactCount = MATCHES.filter((m) => m.pointsEarned === 6).length;
  const liveCount = MATCHES.filter((m) => getMatchStatus(m.kickoffUtc, m.isLocked) === 'live').length;

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
        <ChevronRight size={14} />
        <Link href="/league-dashboard" className="hover:text-foreground transition-colors">Warri Boys FC</Link>
        <ChevronRight size={14} />
        <span className="text-foreground">Match Calendar</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase leading-none">
            Match Calendar
          </h1>
          <p className="text-secondary-foreground text-sm mt-1">
            All fixtures grouped by matchday · Times in WAT (UTC+1)
          </p>
        </div>

        {/* View toggle */}
        <div className="flex items-center gap-2 border border-border rounded-xl p-1 bg-card self-start sm:self-auto">
          <button
            onClick={() => setView('list')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <List size={13} />
            List
          </button>
          <button
            onClick={() => setView('compact')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${view === 'compact' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          >
            <LayoutGrid size={13} />
            Compact
          </button>
        </div>
      </div>

      {/* Live matches alert */}
      {liveCount > 0 && (
        <div className="mb-5 rounded-2xl border border-red-500/30 bg-red-500/8 px-4 py-3 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-500/20 flex items-center justify-center flex-shrink-0">
            <Radio size={15} className="text-red-400" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-red-400">{liveCount} match{liveCount > 1 ? 'es' : ''} in progress</p>
            <p className="text-xs text-muted-foreground">Scores updating every 30 seconds</p>
          </div>
          <button
            onClick={() => setFilter('live')}
            className="flex-shrink-0 text-xs font-bold text-red-400 border border-red-500/30 px-3 py-1.5 rounded-lg hover:bg-red-500/15 transition-colors"
          >
            View Live
          </button>
        </div>
      )}

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {[
          { label: 'Total Points', value: `+${totalPts}`, color: 'text-accent', bg: 'bg-accent/10', icon: Zap },
          { label: 'Pending Picks', value: String(openCount), color: 'text-amber-400', bg: 'bg-amber-400/10', icon: Clock },
          { label: 'Exact Scores', value: String(exactCount), color: 'text-primary', bg: 'bg-primary/10', icon: Star },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-3 sm:p-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center flex-shrink-0`}>
              <s.icon size={16} className={s.color} />
            </div>
            <div>
              <div className={`font-display text-xl font-extrabold ${s.color} tabular-nums`}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto scrollbar-hide pb-1">
        <Filter size={13} className="text-muted-foreground flex-shrink-0" />
        {(['all', 'live', 'open', 'confirmed'] as FilterType[]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filter === f
                ? f === 'live' ? 'bg-red-500 text-white' : 'bg-primary text-primary-foreground'
                : 'bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/30'
            }`}
          >
            {f === 'all' ? 'All Matches' : f === 'live' ? `🔴 Live${liveCount > 0 ? ` (${liveCount})` : ''}` : f === 'open' ? '🟢 Open Windows' : '✅ Confirmed'}
          </button>
        ))}
      </div>

      {/* Matchday sections */}
      {view === 'list' ? (
        <div>
          {visibleMatchdays.map((md, i) => (
            <MatchdaySection
              key={md}
              matchday={md}
              matches={filteredMatches(md)}
              defaultOpen={i === 0}
              liveScores={liveScores}
            />
          ))}
        </div>
      ) : (
        /* Compact grid view */
        <div className="space-y-6">
          {visibleMatchdays.map((md) => {
            const mdMatches = filteredMatches(md);
            const hasOpen = mdMatches.some((m) => !m.isLocked);
            const hasLive = mdMatches.some((m) => getMatchStatus(m.kickoffUtc, m.isLocked) === 'live');
            return (
              <div key={md}>
                <div className="flex items-center gap-2 mb-3">
                  {hasLive ? <div className="w-2 h-2 rounded-full bg-red-400 animate-ping" /> :
                   hasOpen ? <div className="w-2 h-2 rounded-full bg-primary animate-pulse" /> :
                   <Lock size={12} className="text-muted-foreground" />}
                  <span className="font-display text-sm font-bold text-foreground uppercase">Matchday {md}</span>
                  {hasLive && <span className="text-xs font-bold text-red-400 bg-red-400/15 px-2 py-0.5 rounded-full flex items-center gap-1"><Radio size={9} />LIVE</span>}
                  {!hasLive && hasOpen && <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">Open</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {mdMatches.map((match) => {
                    const { time, dayLabel } = toWAT(match.kickoffUtc);
                    const matchStatus = getMatchStatus(match.kickoffUtc, match.isLocked);
                    const live = liveScores[match.id];
                    return (
                      <div
                        key={match.id}
                        className={`border rounded-xl p-3 flex items-center gap-3 ${
                          matchStatus === 'live' ?'border-red-500/40 bg-red-500/5'
                            : match.isDoubleForPlayer && !match.isLocked
                            ? 'border-accent/40 bg-accent/5 bg-card' :'border-border bg-card'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="text-base">{match.teamAFlag}</span>
                            <span className="text-xs font-semibold text-foreground truncate">{match.teamA}</span>
                            {matchStatus === 'live' && live ? (
                              <span className="text-xs font-bold text-red-400 tabular-nums">{live.scoreA}–{live.scoreB}</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">vs</span>
                            )}
                            <span className="text-base">{match.teamBFlag}</span>
                            <span className="text-xs font-semibold text-foreground truncate">{match.teamB}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {matchStatus === 'live' ? (
                              <span className="text-xs text-red-400 font-bold flex items-center gap-1 animate-pulse">
                                <Radio size={9} />
                                {live ? `${live.minute}'` : 'LIVE'}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">{dayLabel || time}</span>
                            )}
                          </div>
                        </div>
                        <ConfirmationBadge match={match} status={matchStatus} />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {visibleMatchdays.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Calendar size={40} className="mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No matches found</p>
          <p className="text-sm mt-1">Try a different filter above.</p>
        </div>
      )}
    </div>
  );
}
