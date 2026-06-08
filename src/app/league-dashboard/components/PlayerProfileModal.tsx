'use client';
import React, { useState, useEffect } from 'react';
import { X, Trophy, Target, MessageSquare, TrendingUp, ChevronUp, ChevronDown, Minus, Star, Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getAllSessions, getBanterCountFromSupabase } from '@/lib/leagueSession';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(v: string) { return UUID_REGEX.test(v); }

interface PredictionRecord {
  matchLabel: string;
  predictedA: number;
  predictedB: number;
  actualA: number | null;
  actualB: number | null;
  pointsEarned: number;
  isConfirmed: boolean;
}

interface RankSnapshot {
  matchday: number;
  rank: number;
  pointsGained: number;
}

interface OwnedCountry {
  leagueName: string;
  countryFlag: string;
  countryName: string;
  leagueId: string;
}

interface PlayerProfileData {
  displayName: string;
  countryFlag: string;
  countryName: string;
  totalPoints: number;
  rank: number;
  totalPlayers: number;
  accuracy: number;
  exactScores: number;
  totalPredictions: number;
  banterCount: number;
  hasFanPass: boolean;
  predictions: PredictionRecord[];
  rankHistory: RankSnapshot[];
  ownedCountries: OwnedCountry[];
}

interface PlayerProfileModalProps {
  playerId: string;
  playerName: string;
  leagueId: string;
  onClose: () => void;
}

function OutcomeBadge({ pred, actual }: { pred: [number, number]; actual: [number | null, number | null] }) {
  if (actual[0] === null) return <span className="text-xs text-muted-foreground">Pending</span>;
  const isExact = pred[0] === actual[0] && pred[1] === actual[1];
  const predWinner = pred[0] > pred[1] ? 'A' : pred[0] < pred[1] ? 'B' : 'D';
  const actualWinner = actual[0] > actual[1] ? 'A' : actual[0] < actual[1] ? 'B' : 'D';
  const isCorrect = predWinner === actualWinner;
  if (isExact) return <span className="text-xs bg-accent/20 text-accent px-2 py-0.5 rounded-full font-bold">⭐ Exact</span>;
  if (isCorrect) return <span className="text-xs bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full font-bold">✓ Correct</span>;
  return <span className="text-xs bg-destructive/15 text-destructive px-2 py-0.5 rounded-full font-bold">✗ Missed</span>;
}

export default function PlayerProfileModal({ playerId, playerName, leagueId, onClose }: PlayerProfileModalProps) {
  const [tab, setTab] = useState<'overview' | 'predictions' | 'countries'>('overview');
  const [data, setData] = useState<PlayerProfileData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        // --- Build owned countries from localStorage sessions ---
        const sessions = getAllSessions();
        const ownedCountries: OwnedCountry[] = sessions.map((s) => ({
          leagueName: s.leagueName,
          countryFlag: s.countryFlag,
          countryName: s.countryName,
          leagueId: s.leagueId,
        }));

        // --- Banter count from Supabase banter_comments ---
        let banterCount = 0;
        if (isValidUUID(playerId) && isValidUUID(leagueId)) {
          banterCount = await getBanterCountFromSupabase(playerId, leagueId);
        } else if (typeof window !== 'undefined') {
          // Fallback: count from localStorage keys
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i) ?? '';
            if (key.startsWith('nfl_banter_')) {
              banterCount += parseInt(localStorage.getItem(key) ?? '0', 10);
            }
          }
        }

        // If not a valid UUID, show local-only data
        if (!isValidUUID(playerId) || !isValidUUID(leagueId)) {
          setData({
            displayName: playerName,
            countryFlag: '🏳️',
            countryName: 'Unknown',
            totalPoints: 0,
            rank: 0,
            totalPlayers: 0,
            accuracy: 0,
            exactScores: 0,
            totalPredictions: 0,
            banterCount,
            hasFanPass: sessions.some((s) => s.hasFanPass),
            predictions: [],
            rankHistory: [],
            ownedCountries,
          });
          setLoading(false);
          return;
        }

        const supabase = createClient();

        // Fetch player base info
        const { data: playerRow } = await supabase
          .from('players')
          .select('id, display_name, total_points, has_fan_pass, has_unlimited_messages, countries(name, flag_emoji)')
          .eq('id', playerId)
          .single();

        // Fetch rank history
        const { data: rankRows } = await supabase
          .from('player_rank_history')
          .select('matchday, rank_position, points_gained')
          .eq('player_id', playerId)
          .eq('league_id', leagueId)
          .order('matchday', { ascending: true });

        // Fetch all players in league for rank calculation
        const { data: allPlayers } = await supabase
          .from('players')
          .select('id, total_points')
          .eq('league_id', leagueId)
          .order('total_points', { ascending: false });

        const rank = (allPlayers ?? []).findIndex((p: any) => p.id === playerId) + 1;
        const totalPlayers = (allPlayers ?? []).length;

        // Fetch predictions with match info
        const { data: predRows } = await supabase
          .from('predictions')
          .select('predicted_a, predicted_b, points_earned, matches(team_a, team_b, result_a, result_b, is_final, matchday)')
          .eq('player_id', playerId)
          .order('created_at', { ascending: false })
          .limit(30);

        const predictions: PredictionRecord[] = (predRows ?? []).map((p: any) => {
          const m = p.matches ?? {};
          return {
            matchLabel: `${m.team_a ?? '?'} vs ${m.team_b ?? '?'}`,
            predictedA: p.predicted_a,
            predictedB: p.predicted_b,
            actualA: m.is_final ? m.result_a : null,
            actualB: m.is_final ? m.result_b : null,
            pointsEarned: p.points_earned ?? 0,
            isConfirmed: !!m.is_final,
          };
        });

        const total = predictions.length;
        const correct = predictions.filter((p) => p.pointsEarned > 0).length;
        const exact = predictions.filter((p) => p.pointsEarned >= 6).length;
        const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

        const rankHistory: RankSnapshot[] = (rankRows ?? []).map((r: any) => ({
          matchday: r.matchday,
          rank: r.rank_position,
          pointsGained: r.points_gained,
        }));

        // Owned countries: from DB for this player across all leagues they're in
        const { data: allPlayerRows } = await supabase
          .from('players')
          .select('league_id, leagues(name), countries(name, flag_emoji)')
          .eq('id', playerId);

        const dbCountries: OwnedCountry[] = (allPlayerRows ?? []).map((r: any) => ({
          leagueName: (r.leagues as any)?.name ?? 'Unknown League',
          countryFlag: (r.countries as any)?.flag_emoji ?? '🏳️',
          countryName: (r.countries as any)?.name ?? 'Unknown',
          leagueId: r.league_id,
        }));

        const finalCountries = dbCountries.length > 0 ? dbCountries : ownedCountries;

        setData({
          displayName: playerRow?.display_name ?? playerName,
          countryFlag: (playerRow?.countries as any)?.flag_emoji ?? '🏳️',
          countryName: (playerRow?.countries as any)?.name ?? 'Unknown',
          totalPoints: playerRow?.total_points ?? 0,
          rank,
          totalPlayers,
          accuracy,
          exactScores: exact,
          totalPredictions: total,
          banterCount,
          hasFanPass: playerRow?.has_fan_pass ?? sessions.some((s) => s.hasFanPass),
          predictions,
          rankHistory,
          ownedCountries: finalCountries,
        });
      } catch (err) {
        console.error('[PlayerProfileModal] error:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [playerId, leagueId, playerName]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-t-3xl sm:rounded-2xl w-full sm:max-w-lg max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-primary/15 flex items-center justify-center text-2xl flex-shrink-0">
              {loading ? '👤' : (data?.countryFlag ?? '👤')}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-lg font-bold text-foreground uppercase leading-tight">
                  {playerName}
                </span>
                {data?.hasFanPass && (
                  <span className="flex items-center gap-0.5 text-xs gradient-gold text-accent-foreground px-1.5 py-0.5 rounded-full font-bold flex-shrink-0">
                    <Star size={8} fill="currentColor" /> Premium
                  </span>
                )}
              </div>
              {data && (
                <div className="text-xs text-muted-foreground">
                  {data.countryName} · #{data.rank} of {data.totalPlayers}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex-shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border flex-shrink-0">
          {([
            { id: 'overview', label: 'Overview' },
            { id: 'predictions', label: 'Predictions' },
            { id: 'countries', label: 'Countries' },
          ] as const).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-3 text-sm font-semibold transition-colors border-b-2 ${
                tab === t.id
                  ? 'border-primary text-primary' :'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : !data ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground text-sm">
              Could not load profile
            </div>
          ) : (
            <>
              {/* OVERVIEW TAB */}
              {tab === 'overview' && (
                <div className="p-5 space-y-5">
                  {/* Stats grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-muted/40 rounded-2xl p-4 text-center">
                      <Trophy size={16} className="text-accent mx-auto mb-1" />
                      <div className="font-display text-2xl font-extrabold text-accent">{data.totalPoints}</div>
                      <div className="text-xs text-muted-foreground">Total Points</div>
                    </div>
                    <div className="bg-muted/40 rounded-2xl p-4 text-center">
                      <Target size={16} className="text-primary mx-auto mb-1" />
                      <div className="font-display text-2xl font-extrabold text-foreground">{data.accuracy}%</div>
                      <div className="text-xs text-muted-foreground">Accuracy</div>
                    </div>
                    <div className="bg-muted/40 rounded-2xl p-4 text-center">
                      <Zap size={16} className="text-accent mx-auto mb-1" />
                      <div className="font-display text-2xl font-extrabold text-foreground">{data.exactScores}</div>
                      <div className="text-xs text-muted-foreground">Exact Scores</div>
                    </div>
                    <div className="bg-muted/40 rounded-2xl p-4 text-center">
                      <MessageSquare size={16} className="text-blue-400 mx-auto mb-1" />
                      <div className="font-display text-2xl font-extrabold text-foreground">{data.banterCount}</div>
                      <div className="text-xs text-muted-foreground">Banter Messages</div>
                    </div>
                  </div>

                  {/* Rank performance */}
                  {data.rankHistory.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                        <TrendingUp size={14} className="text-primary" />
                        Rank Performance
                      </h3>
                      <div className="space-y-2">
                        {data.rankHistory.map((snap, i) => {
                          const prev = data.rankHistory[i - 1];
                          const diff = prev ? prev.rank - snap.rank : 0;
                          return (
                            <div key={snap.matchday} className="flex items-center gap-3 bg-muted/30 rounded-xl px-3 py-2.5">
                              <div className="text-xs text-muted-foreground w-16 flex-shrink-0">MD {snap.matchday}</div>
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-foreground text-sm">Rank #{snap.rank}</span>
                                  {diff !== 0 && (
                                    <span className={`flex items-center gap-0.5 text-xs font-bold ${diff > 0 ? 'text-emerald-400' : 'text-destructive'}`}>
                                      {diff > 0 ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                      {Math.abs(diff)}
                                    </span>
                                  )}
                                  {diff === 0 && i > 0 && <Minus size={12} className="text-muted-foreground" />}
                                </div>
                              </div>
                              {snap.pointsGained > 0 && (
                                <span className="text-xs text-emerald-400 font-semibold flex-shrink-0">+{snap.pointsGained} pts</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {data.rankHistory.length === 0 && (
                    <div className="text-center py-6 text-muted-foreground text-sm">
                      No rank history yet — check back after the first matchday results.
                    </div>
                  )}
                </div>
              )}

              {/* PREDICTIONS TAB */}
              {tab === 'predictions' && (
                <div className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-foreground">Prediction History</h3>
                    <span className="text-xs text-muted-foreground">{data.totalPredictions} total</span>
                  </div>
                  {data.predictions.length === 0 ? (
                    <div className="text-center py-10 text-muted-foreground text-sm">
                      No predictions submitted yet.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.predictions.map((pred, i) => (
                        <div key={i} className="bg-muted/30 rounded-xl p-3.5">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <span className="text-sm font-semibold text-foreground leading-tight">{pred.matchLabel}</span>
                            <OutcomeBadge
                              pred={[pred.predictedA, pred.predictedB]}
                              actual={[pred.actualA, pred.actualB]}
                            />
                          </div>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span>
                              Pick: <span className="font-bold text-foreground">{pred.predictedA}–{pred.predictedB}</span>
                            </span>
                            {pred.actualA !== null && (
                              <span>
                                Result: <span className="font-bold text-foreground">{pred.actualA}–{pred.actualB}</span>
                              </span>
                            )}
                            {pred.pointsEarned > 0 && (
                              <span className="text-accent font-bold">+{pred.pointsEarned} pts</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* COUNTRIES TAB */}
              {tab === 'countries' && (
                <div className="p-5">
                  <h3 className="text-sm font-semibold text-foreground mb-4">Owned Countries Across Leagues</h3>
                  {data.ownedCountries.length === 0 ? (
                    <div className="text-center py-10 text-muted-foreground text-sm">
                      No country ownership data found.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {data.ownedCountries.map((c, i) => (
                        <div key={i} className="flex items-center gap-3 bg-muted/30 rounded-xl p-3.5">
                          <span className="text-3xl flex-shrink-0">{c.countryFlag}</span>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-foreground text-sm">{c.countryName}</div>
                            <div className="text-xs text-muted-foreground truncate">{c.leagueName}</div>
                          </div>
                          {c.leagueId === leagueId && (
                            <span className="text-xs bg-primary/15 text-primary px-2 py-0.5 rounded-full font-semibold flex-shrink-0">
                              This League
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
