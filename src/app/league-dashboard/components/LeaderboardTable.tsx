'use client';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { Target, ChevronUp, ChevronDown, Minus, Flame, Zap, TrendingUp, Star, Ghost } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import PlayerProfileModal from './PlayerProfileModal';
import { getTierForScore, isGhost } from '@/lib/predictorRank';

// ── UUID validation helper ────────────────────────────────────────────────────
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

interface Player {
  id: string;
  rank: number;
  name: string;
  country: string;
  countryName: string;
  pts: number;
  accuracy: number;
  exactScores: number;
  prevRank: number;
  predictions: number;
  isMe: boolean;
  pointsGainedLastMatchday: number;
  consecutiveGains: number;
  hasFanPass: boolean;
  isGhost: boolean;
  isMvp: boolean;
  predictorTier: string;
  tierColor: string;
  tierBg: string;
}

// ── Fallback static data ──────────────────────────────────────────────────────
const FALLBACK_PLAYERS: Player[] = [
  { id: 'pl-001', rank: 1, name: 'Chukwuemeka O.', country: '🇧🇷', countryName: 'Brazil', pts: 47, accuracy: 68, exactScores: 3, prevRank: 2, predictions: 22, isMe: false, pointsGainedLastMatchday: 12, consecutiveGains: 3, hasFanPass: true, isGhost: false, isMvp: true, predictorTier: 'Football Analyst', tierColor: 'text-emerald-400', tierBg: 'bg-emerald-500/15' },
  { id: 'pl-002', rank: 2, name: 'Adaeze Nwosu', country: '🇫🇷', countryName: 'France', pts: 39, accuracy: 71, exactScores: 2, prevRank: 1, predictions: 22, isMe: false, pointsGainedLastMatchday: 6, consecutiveGains: 2, hasFanPass: false, isGhost: false, isMvp: false, predictorTier: 'Match Reader', tierColor: 'text-blue-400', tierBg: 'bg-blue-500/15' },
  { id: 'pl-003', rank: 3, name: 'Tunde Bakare', country: '🇦🇷', countryName: 'Argentina', pts: 35, accuracy: 59, exactScores: 2, prevRank: 3, predictions: 21, isMe: false, pointsGainedLastMatchday: 9, consecutiveGains: 3, hasFanPass: false, isGhost: false, isMvp: false, predictorTier: 'Street Predictor', tierColor: 'text-gray-400', tierBg: 'bg-gray-500/15' },
  { id: 'pl-004', rank: 4, name: 'Ngozi Okafor', country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', countryName: 'England', pts: 30, accuracy: 55, exactScores: 1, prevRank: 5, predictions: 20, isMe: false, pointsGainedLastMatchday: 8, consecutiveGains: 1, hasFanPass: false, isGhost: false, isMvp: false, predictorTier: 'Street Predictor', tierColor: 'text-gray-400', tierBg: 'bg-gray-500/15' },
  { id: 'pl-005', rank: 5, name: 'Segun Adewale', country: '🇩🇪', countryName: 'Germany', pts: 27, accuracy: 50, exactScores: 1, prevRank: 4, predictions: 22, isMe: true, pointsGainedLastMatchday: 3, consecutiveGains: 2, hasFanPass: false, isGhost: false, isMvp: false, predictorTier: 'Street Predictor', tierColor: 'text-gray-400', tierBg: 'bg-gray-500/15' },
];

const ROW_HEIGHT = 72;
const VIRTUALIZE_THRESHOLD = 50;
const OVERSCAN = 5;

function RankChange({ curr, prev, animated }: { curr: number; prev: number; animated: boolean }) {
  const diff = prev - curr;
  if (diff === 0) return <Minus size={12} className="text-muted-foreground" />;
  const isUp = diff > 0;
  const absDiff = Math.abs(diff);
  return (
    <div
      className={`flex items-center gap-0.5 text-xs font-bold transition-all duration-700 ${
        animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
      } ${isUp ? 'text-emerald-400' : 'text-destructive'}`}
    >
      {isUp ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      <span className="tabular-nums leading-none">{absDiff}</span>
    </div>
  );
}

interface PlayerRowProps {
  player: Player;
  index: number;
  animated: boolean;
  isBiggestMover: boolean;
  onOpenProfile: (id: string, name: string) => void;
}

const PlayerRow = React.memo(function PlayerRow({
  player,
  index,
  animated,
  isBiggestMover,
  onOpenProfile,
}: PlayerRowProps) {
  const isHeatingUp = player.consecutiveGains >= 3;

  return (
    <div
      className={`flex items-center gap-3 px-4 hover:bg-muted/30 transition-colors ${
        player.isMe ? 'bg-primary/5 border-l-2 border-l-primary' : ''
      } ${isBiggestMover ? 'bg-accent/5' : ''}`}
      style={{ height: ROW_HEIGHT }}
    >
      {/* Rank */}
      <div className="w-7 flex-shrink-0 flex items-center justify-center">
        {index + 1 <= 3 ? (
          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
            index === 0 ? 'rank-badge-1' : index === 1 ? 'rank-badge-2' : 'rank-badge-3'
          }`}>
            {index + 1}
          </div>
        ) : (
          <span className="text-sm font-semibold text-muted-foreground tabular-nums">{index + 1}</span>
        )}
      </div>

      {/* Rank change indicator */}
      <div className="w-8 flex-shrink-0 flex items-center justify-center">
        <RankChange curr={player.rank} prev={player.prevRank} animated={animated} />
      </div>

      {/* Flag */}
      <span className="text-xl flex-shrink-0 leading-none flag-emoji" aria-label={player.countryName}>
        {player.country}
      </span>

      {/* Name + badges */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => onOpenProfile(player.id, player.name)}
            className={`text-sm font-semibold truncate text-left hover:underline hover:opacity-80 transition-opacity cursor-pointer ${
              player.isMe ? 'text-primary' : 'text-foreground'
            }`}
          >
            {player.name}
          </button>
          {player.isMe && (
            <span className="text-xs bg-primary/15 text-primary px-1.5 py-0.5 rounded-full font-medium flex-shrink-0">You</span>
          )}
          {/* Fan Pass badge */}
          {player.hasFanPass && (
            <span className="flex items-center gap-0.5 text-xs text-amber-400 font-bold flex-shrink-0">
              <Star size={9} fill="currentColor" />
              <span className="font-display text-[10px]">FAN PASS</span>
            </span>
          )}
          {/* Matchday MVP fire badge */}
          {player.isMvp && (
            <span className="flex items-center gap-0.5 text-xs text-amber-400 flex-shrink-0" title="Matchday MVP">
              🔥
            </span>
          )}
          {/* Ghost badge */}
          {player.isGhost && (
            <span
              className="text-xs text-muted-foreground flex-shrink-0 cursor-help"
              title="Has not predicted in 3 or more matches"
            >
              👻
            </span>
          )}
          {isBiggestMover && (
            <span className="flex items-center gap-0.5 text-xs bg-accent/20 text-accent px-1.5 py-0.5 rounded-full font-bold flex-shrink-0 animate-pulse">
              <Zap size={9} fill="currentColor" />
              Biggest Mover
            </span>
          )}
          {isHeatingUp && (
            <span className="flex items-center gap-0.5 text-xs bg-orange-400/15 text-orange-400 px-1.5 py-0.5 rounded-full font-bold flex-shrink-0">
              <Flame size={9} />
              Heating Up 🔥
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-xs text-muted-foreground">{player.countryName}</span>
          {/* Predictor tier */}
          <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${player.tierBg} ${player.tierColor}`}>
            {player.predictorTier}
          </span>
          {player.pointsGainedLastMatchday > 0 && (
            <span className="flex items-center gap-0.5 text-xs text-emerald-400 font-medium">
              <TrendingUp size={10} />
              +{player.pointsGainedLastMatchday} last MD
            </span>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="hidden sm:flex items-center gap-5 text-right">
        <div>
          <div className="text-xs text-muted-foreground">Accuracy</div>
          <div className="text-sm font-semibold text-foreground tabular-nums">{player.accuracy}%</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Exact</div>
          <div className="text-sm font-semibold text-foreground tabular-nums">{player.exactScores}</div>
        </div>
      </div>

      {/* Points */}
      <div className="text-right flex-shrink-0 w-14">
        <div className="font-display text-xl font-extrabold text-accent tabular-nums">{player.pts}</div>
        <div className="text-xs text-muted-foreground">pts</div>
      </div>
    </div>
  );
});

interface VirtualizedRowsProps {
  players: Player[];
  animated: boolean;
  biggestMoverId: string | null;
  onOpenProfile: (id: string, name: string) => void;
}

function VirtualizedRows({ players, animated, biggestMoverId, onOpenProfile }: VirtualizedRowsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(400);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setContainerHeight(entries[0].contentRect.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const totalHeight = players.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const endIndex = Math.min(players.length - 1, Math.ceil((scrollTop + containerHeight) / ROW_HEIGHT) + OVERSCAN);
  const visiblePlayers = players.slice(startIndex, endIndex + 1);

  return (
    <div ref={containerRef} onScroll={handleScroll} className="leaderboard-virtual-scroll" style={{ maxHeight: Math.min(totalHeight, 520) }}>
      <div style={{ height: totalHeight, position: 'relative' }}>
        <div style={{ position: 'absolute', top: startIndex * ROW_HEIGHT, left: 0, right: 0 }}>
          {visiblePlayers.map((player, i) => (
            <PlayerRow key={player.id} player={player} index={startIndex + i} animated={animated} isBiggestMover={player.id === biggestMoverId} onOpenProfile={onOpenProfile} />
          ))}
        </div>
      </div>
    </div>
  );
}

function FlatRows({ players, animated, biggestMoverId, onOpenProfile }: VirtualizedRowsProps) {
  return (
    <div className="divide-y divide-border">
      {players.map((player, i) => (
        <PlayerRow key={player.id} player={player} index={i} animated={animated} isBiggestMover={player.id === biggestMoverId} onOpenProfile={onOpenProfile} />
      ))}
    </div>
  );
}

interface LeaderboardTableProps {
  leagueId?: string;
  currentPlayerId?: string;
}

type StatsMap = Record<string, { total: number; correct: number; exact: number; predMatchIds: string[] }>;

function buildStatsKey(predStats: { player_id: string; points_earned: number }[]): string {
  return predStats.map((r) => `${r.player_id}:${r.points_earned}`).sort().join('|');
}

function computeStatsMap(predStats: { player_id: string; points_earned: number; match_id?: string }[]): StatsMap {
  const map: StatsMap = {};
  for (const pred of predStats) {
    if (!map[pred.player_id]) map[pred.player_id] = { total: 0, correct: 0, exact: 0, predMatchIds: [] };
    map[pred.player_id].total += 1;
    if (pred.points_earned > 0) map[pred.player_id].correct += 1;
    if (pred.points_earned >= 6) map[pred.player_id].exact += 1;
    if (pred.match_id) map[pred.player_id].predMatchIds.push(pred.match_id);
  }
  return map;
}

export default function LeaderboardTable({ leagueId, currentPlayerId }: LeaderboardTableProps) {
  const [sortCol, setSortCol] = useState<'pts' | 'accuracy' | 'exactScores'>('pts');
  const [animated, setAnimated] = useState(false);
  const [players, setPlayers] = useState<Player[]>(FALLBACK_PLAYERS);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [profilePlayer, setProfilePlayer] = useState<{ id: string; name: string } | null>(null);
  const [mvpPlayerId, setMvpPlayerId] = useState<string | null>(null);
  const [mvpMatchday, setMvpMatchday] = useState<number | null>(null);
  const [mvpPoints, setMvpPoints] = useState<number | null>(null);
  const [isMeMvp, setIsMeMvp] = useState(false);

  const statsCacheRef = useRef<{ key: string; map: StatsMap } | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    if (!leagueId) return;
    if (!isValidUUID(leagueId)) return;
    setLoading(true);
    try {
      const supabase = createClient();

      const { data: playersData, error: playersError } = await supabase
        .from('players')
        .select(`id, display_name, total_points, joined_at, has_fan_pass, countries(name, flag_emoji)`)
        .eq('league_id', leagueId)
        .order('total_points', { ascending: false });

      if (playersError || !playersData || playersData.length === 0) return;

      const { data: rankHistory } = await supabase
        .from('player_rank_history')
        .select('player_id, matchday, rank_position, points_gained')
        .eq('league_id', leagueId)
        .order('matchday', { ascending: false });

      const historyMap: Record<string, { matchday: number; rank: number; gained: number }[]> = {};
      for (const row of rankHistory ?? []) {
        if (!historyMap[row.player_id]) historyMap[row.player_id] = [];
        historyMap[row.player_id].push({ matchday: row.matchday, rank: row.rank_position, gained: row.points_gained });
      }

      const playerIds = playersData.map((p: any) => p.id);
      const { data: predStats } = await supabase
        .from('predictions')
        .select('player_id, points_earned, match_id')
        .in('player_id', playerIds);

      // Fetch past matches for ghost detection
      const { data: pastMatches } = await supabase
        .from('matches')
        .select('id, is_final, kickoff_time')
        .eq('is_final', true)
        .order('kickoff_time', { ascending: false })
        .limit(10);

      // Fetch matchday MVP
      const { data: mvpData } = await supabase
        .from('matchday_mvps')
        .select('player_id, matchday, points_that_matchday')
        .eq('league_id', leagueId)
        .order('matchday', { ascending: false })
        .limit(1);

      if (mvpData && mvpData.length > 0) {
        setMvpPlayerId(mvpData[0].player_id);
        setMvpMatchday(mvpData[0].matchday);
        setMvpPoints(mvpData[0].points_that_matchday);
        setIsMeMvp(mvpData[0].player_id === currentPlayerId);
      }

      const rawPreds = predStats ?? [];
      const statsKey = buildStatsKey(rawPreds);
      let statsMap: StatsMap;
      if (statsCacheRef.current && statsCacheRef.current.key === statsKey) {
        statsMap = statsCacheRef.current.map;
      } else {
        statsMap = computeStatsMap(rawPreds);
        statsCacheRef.current = { key: statsKey, map: statsMap };
      }

      // Build per-player prediction map for ghost detection
      const playerPredMap: Record<string, { match_id: string }[]> = {};
      for (const pred of rawPreds) {
        if (!playerPredMap[pred.player_id]) playerPredMap[pred.player_id] = [];
        if (pred.match_id) playerPredMap[pred.player_id].push({ match_id: pred.match_id });
      }

      const mapped: Player[] = playersData.map((p: any, idx: number) => {
        const history = historyMap[p.id] ?? [];
        const latestMatchday = history[0]?.matchday ?? 0;
        const prevHistory = history.find((h) => h.matchday < latestMatchday);
        const prevRank = prevHistory?.rank ?? idx + 1;
        const pointsGainedLastMatchday = history[0]?.gained ?? 0;

        let consecutiveGains = 0;
        for (const h of history) {
          if (h.gained > 0) consecutiveGains++;
          else break;
        }

        const stats = statsMap[p.id] ?? { total: 0, correct: 0, exact: 0, predMatchIds: [] };
        const accuracy = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;

        // Ghost detection
        const playerPreds = playerPredMap[p.id] ?? [];
        const ghostStatus = isGhost(playerPreds, pastMatches ?? []);

        // Predictor tier
        const rankScore = p.total_points ? p.total_points * 2 : 0;
        const tier = getTierForScore(rankScore);

        return {
          id: p.id,
          rank: idx + 1,
          name: p.display_name,
          country: (p.countries as any)?.flag_emoji ?? '🏳️',
          countryName: (p.countries as any)?.name ?? 'Unknown',
          pts: p.total_points ?? 0,
          accuracy,
          exactScores: stats.exact,
          prevRank,
          predictions: stats.total,
          isMe: p.id === currentPlayerId,
          pointsGainedLastMatchday,
          consecutiveGains,
          hasFanPass: p.has_fan_pass ?? false,
          isGhost: ghostStatus,
          isMvp: mvpData?.[0]?.player_id === p.id,
          predictorTier: tier.name,
          tierColor: tier.textColor,
          tierBg: tier.bgColor,
        };
      });

      setPlayers(mapped);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('[LeaderboardTable] unexpected error:', err);
    } finally {
      setLoading(false);
    }
  }, [leagueId, currentPlayerId]);

  useEffect(() => {
    if (leagueId) fetchLeaderboard();
    const timer = setTimeout(() => setAnimated(true), 300);
    return () => clearTimeout(timer);
  }, [leagueId, fetchLeaderboard]);

  useEffect(() => {
    if (!leagueId || !isValidUUID(leagueId)) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`leaderboard_${leagueId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'players', filter: `league_id=eq.${leagueId}` }, () => { fetchLeaderboard(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'player_rank_history', filter: `league_id=eq.${leagueId}` }, () => { fetchLeaderboard(); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'predictions' }, () => { fetchLeaderboard(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'predictions' }, () => { fetchLeaderboard(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matchday_mvps', filter: `league_id=eq.${leagueId}` }, () => { fetchLeaderboard(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [leagueId, fetchLeaderboard]);

  const sorted = useMemo(() => [...players].sort((a, b) => b[sortCol] - a[sortCol]), [players, sortCol]);
  const biggestMoverPts = useMemo(() => Math.max(...players.map((p) => p.pointsGainedLastMatchday)), [players]);
  const biggestMoverId = useMemo(() => biggestMoverPts > 0 ? players.find((p) => p.pointsGainedLastMatchday === biggestMoverPts)?.id ?? null : null, [players, biggestMoverPts]);
  const updatedLabel = lastUpdated ? `Live · updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Updated after Matchday 3 results';

  const handleOpenProfile = useCallback((id: string, name: string) => { setProfilePlayer({ id, name }); }, []);
  const useVirtualization = sorted.length > VIRTUALIZE_THRESHOLD;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Matchday MVP banner */}
      {isMeMvp && mvpMatchday && mvpPoints && (
        <div className="px-4 py-3 bg-amber-400/10 border-b border-amber-400/30 flex items-center gap-2">
          <span className="text-lg">🔥</span>
          <p className="text-sm font-semibold text-amber-400">
            You are the Matchday {mvpMatchday} MVP — {mvpPoints} points this round!
          </p>
        </div>
      )}

      {/* Table header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground">Full Standings</span>
          {loading && <span className="inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />}
        </div>
        <div className="flex items-center gap-1">
          {[
            { id: 'sort-pts', col: 'pts' as const, label: 'Pts' },
            { id: 'sort-acc', col: 'accuracy' as const, label: 'Accuracy' },
            { id: 'sort-exact', col: 'exactScores' as const, label: 'Exact' },
          ].map((s) => (
            <button key={s.id} onClick={() => setSortCol(s.col)} className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all ${sortCol === s.col ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-b border-border bg-muted/20 flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <div className="flex items-center gap-0.5 text-emerald-400 font-bold"><ChevronUp size={11} /><span>2</span></div>
          <span>Rank moved up</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Zap size={11} className="text-accent fill-accent" /><span>Biggest mover</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>🔥</span><span>Matchday MVP</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span>👻</span><span>Ghost (3+ missed)</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Star size={9} fill="currentColor" className="text-amber-400" /><span className="font-display text-[10px] text-amber-400">FAN PASS</span>
        </div>
        {useVirtualization && <div className="ml-auto text-xs text-muted-foreground tabular-nums">{sorted.length} players</div>}
      </div>

      {useVirtualization ? (
        <VirtualizedRows players={sorted} animated={animated} biggestMoverId={biggestMoverId} onOpenProfile={handleOpenProfile} />
      ) : (
        <FlatRows players={sorted} animated={animated} biggestMoverId={biggestMoverId} onOpenProfile={handleOpenProfile} />
      )}

      <div className="px-4 py-3 border-t border-border flex items-center justify-between">
        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          {updatedLabel}
        </span>
        <Link href="/prediction-entry-form" className="flex items-center gap-1 text-xs text-primary font-semibold hover:underline">
          <Target size={12} />
          Enter Predictions
        </Link>
      </div>

      {profilePlayer && leagueId && (
        <PlayerProfileModal playerId={profilePlayer.id} playerName={profilePlayer.name} leagueId={leagueId} onClose={() => setProfilePlayer(null)} />
      )}
    </div>
  );
}