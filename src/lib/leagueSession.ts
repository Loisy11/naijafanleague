'use client';

import { createClient } from '@/lib/supabase/client';

export interface LeagueSession {
  leagueId: string;
  leagueName: string;
  playerId: string;
  playerName: string;
  countryId: string;
  countryFlag: string;
  countryName: string;
  joinCode: string;
  isCreator: boolean;
  totalPoints: number;
  rank: number;
  totalPlayers: number;
  matchday: number;
  nextDeadline: string | null; // ISO string
  hasFanPass: boolean;
  hasUnlimitedMessages: boolean;
  joinedAt: string; // ISO string
}

export interface AppTier {
  hasFanPass: boolean;
  joinedLeagueCount: number;
  createdLeagueCount: number;
}

// ─── localStorage key (used only as a fast cache / fallback) ─────────────────
const SESSIONS_KEY = 'nfl_league_sessions';
const TIER_KEY = 'nfl_app_tier';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readLocalSessions(): LeagueSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    return raw ? (JSON.parse(raw) as LeagueSession[]) : [];
  } catch {
    return [];
  }
}

function writeLocalSessions(sessions: LeagueSession[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch { /* ignore */ }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function getAllSessions(): LeagueSession[] {
  return readLocalSessions();
}

export function getSession(leagueId: string): LeagueSession | null {
  return readLocalSessions().find((s) => s.leagueId === leagueId) ?? null;
}

export function saveSession(session: LeagueSession): void {
  const sessions = readLocalSessions();
  const idx = sessions.findIndex((s) => s.leagueId === session.leagueId);
  if (idx >= 0) {
    sessions[idx] = session;
  } else {
    sessions.push(session);
  }
  writeLocalSessions(sessions);
}

export function removeSession(leagueId: string): void {
  writeLocalSessions(readLocalSessions().filter((s) => s.leagueId !== leagueId));
}

// ─── Refresh a single session from Supabase ──────────────────────────────────
export async function refreshSessionFromSupabase(leagueId: string): Promise<LeagueSession | null> {
  const existing = getSession(leagueId);
  if (!existing) return null;

  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_REGEX.test(leagueId) || !UUID_REGEX.test(existing.playerId)) return existing;

  try {
    const supabase = createClient();

    // Fetch player row
    const { data: player } = await supabase
      .from('players')
      .select('id, display_name, total_points, has_fan_pass, has_unlimited_messages, joined_at, country_id, countries(name, flag_emoji)')
      .eq('id', existing.playerId)
      .single();

    if (!player) return existing;

    // Fetch league row
    const { data: league } = await supabase
      .from('leagues')
      .select('id, name, join_code, owner_player_id')
      .eq('id', leagueId)
      .single();

    if (!league) return existing;

    // Compute rank
    const { data: allPlayers } = await supabase
      .from('players')
      .select('id, total_points')
      .eq('league_id', leagueId)
      .order('total_points', { ascending: false });

    const rank = allPlayers ? allPlayers.findIndex((p) => p.id === existing.playerId) + 1 : existing.rank;
    const totalPlayers = allPlayers?.length ?? existing.totalPlayers;

    const country = (player as any).countries;
    const updated: LeagueSession = {
      ...existing,
      leagueName: league.name,
      joinCode: league.join_code,
      isCreator: league.owner_player_id === existing.playerId,
      totalPoints: player.total_points ?? 0,
      hasFanPass: player.has_fan_pass ?? false,
      hasUnlimitedMessages: player.has_unlimited_messages ?? false,
      rank,
      totalPlayers,
      countryFlag: country?.flag_emoji ?? existing.countryFlag,
      countryName: country?.name ?? existing.countryName,
    };

    saveSession(updated);
    return updated;
  } catch {
    return existing;
  }
}

// ─── Refresh ALL sessions from Supabase ──────────────────────────────────────
export async function refreshAllSessionsFromSupabase(): Promise<LeagueSession[]> {
  const sessions = readLocalSessions();
  const refreshed = await Promise.all(sessions.map((s) => refreshSessionFromSupabase(s.leagueId)));
  return refreshed.filter(Boolean) as LeagueSession[];
}

// ─── AppTier ─────────────────────────────────────────────────────────────────

export function getAppTier(): AppTier {
  if (typeof window === 'undefined') return { hasFanPass: false, joinedLeagueCount: 0, createdLeagueCount: 0 };
  try {
    const raw = localStorage.getItem(TIER_KEY);
    if (!raw) {
      const sessions = readLocalSessions();
      return {
        hasFanPass: sessions.some((s) => s.hasFanPass),
        joinedLeagueCount: sessions.filter((s) => !s.isCreator).length,
        createdLeagueCount: sessions.filter((s) => s.isCreator).length,
      };
    }
    return JSON.parse(raw) as AppTier;
  } catch {
    return { hasFanPass: false, joinedLeagueCount: 0, createdLeagueCount: 0 };
  }
}

export function setFanPass(value: boolean): void {
  if (typeof window === 'undefined') return;
  const tier = getAppTier();
  tier.hasFanPass = value;
  try { localStorage.setItem(TIER_KEY, JSON.stringify(tier)); } catch { /* ignore */ }
  const sessions = readLocalSessions().map((s) => ({ ...s, hasFanPass: value, hasUnlimitedMessages: value }));
  writeLocalSessions(sessions);

  // Persist to Supabase for every player in sessions
  const supabase = createClient();
  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  sessions.forEach((s) => {
    if (UUID_REGEX.test(s.playerId)) {
      supabase
        .from('players')
        .update({ has_fan_pass: value, has_unlimited_messages: value })
        .eq('id', s.playerId)
        .then(() => {});
    }
  });
}

// ─── Limits ───────────────────────────────────────────────────────────────────
export const FREE_JOIN_LIMIT = 1;
export const FREE_CREATE_LIMIT = 1;
export const FAN_PASS_JOIN_LIMIT = Number.MAX_SAFE_INTEGER;
export const FAN_PASS_CREATE_LIMIT = Number.MAX_SAFE_INTEGER;
export const FREE_BANTER_LIMIT = 5;
export const FAN_PASS_PRICE = 1500;
export const BANTER_UNLOCK_PRICE = 500;

// ─── Banter counts — now read from Supabase ──────────────────────────────────

export function getBanterCount(leagueId: string, matchId: string): number {
  // Synchronous fallback from localStorage (used for immediate UI)
  if (typeof window === 'undefined') return 0;
  const raw = localStorage.getItem(`nfl_banter_${leagueId}_match_${matchId}`);
  return raw ? parseInt(raw, 10) : 0;
}

export function incrementBanterCount(leagueId: string, matchId: string): void {
  if (typeof window === 'undefined') return;
  const count = getBanterCount(leagueId, matchId);
  try { localStorage.setItem(`nfl_banter_${leagueId}_match_${matchId}`, String(count + 1)); } catch { /* ignore */ }
}

// Async version that reads the real count from Supabase banter_comments
export async function getBanterCountFromSupabase(playerId: string, leagueId: string): Promise<number> {
  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_REGEX.test(playerId) || !UUID_REGEX.test(leagueId)) return 0;
  try {
    const supabase = createClient();
    const { count } = await supabase
      .from('banter_comments')
      .select('id', { count: 'exact', head: true })
      .eq('player_id', playerId)
      .eq('league_id', leagueId);
    return count ?? 0;
  } catch {
    return 0;
  }
}
