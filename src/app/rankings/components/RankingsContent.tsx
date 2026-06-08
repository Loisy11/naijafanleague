'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, Trophy, Medal, TrendingUp, Target, Star } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getTierForScore, PREDICTOR_TIERS } from '@/lib/predictorRank';
import { getAllSessions } from '@/lib/leagueSession';

interface RankingPlayer {
  rank: number;
  displayName: string;
  tier: string;
  tierColor: string;
  tierBg: string;
  countryFlag: string;
  accuracyPct: number;
  exactScoreCount: number;
  totalPoints: number;
  rankScore: number;
  hasFanPass: boolean;
  isMe: boolean;
}

const MOCK_RANKINGS: RankingPlayer[] = [
  { rank: 1, displayName: 'Chukwuemeka O.', tier: 'Naija Oracle', tierColor: 'text-amber-400', tierBg: 'bg-amber-400/15', countryFlag: '🇧🇷', accuracyPct: 78, exactScoreCount: 8, totalPoints: 142, rankScore: 920, hasFanPass: true, isMe: false },
  { rank: 2, displayName: 'Adaeze Nwosu', tier: 'Football Prophet', tierColor: 'text-orange-400', tierBg: 'bg-orange-500/15', countryFlag: '🇫🇷', accuracyPct: 71, exactScoreCount: 6, totalPoints: 118, rankScore: 780, hasFanPass: true, isMe: false },
  { rank: 3, displayName: 'Tunde Bakare', tier: 'Tactical Genius', tierColor: 'text-purple-400', tierBg: 'bg-purple-500/15', countryFlag: '🇦🇷', accuracyPct: 65, exactScoreCount: 5, totalPoints: 98, rankScore: 560, hasFanPass: false, isMe: false },
  { rank: 4, displayName: 'Ngozi Okafor', tier: 'Football Analyst', tierColor: 'text-emerald-400', tierBg: 'bg-emerald-500/15', countryFlag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', accuracyPct: 60, exactScoreCount: 4, totalPoints: 85, rankScore: 380, hasFanPass: false, isMe: false },
  { rank: 5, displayName: 'Segun Adewale', tier: 'Match Reader', tierColor: 'text-blue-400', tierBg: 'bg-blue-500/15', countryFlag: '🇩🇪', accuracyPct: 52, exactScoreCount: 3, totalPoints: 72, rankScore: 180, hasFanPass: false, isMe: false },
];

function TierBadge({ tier, tierColor, tierBg }: { tier: string; tierColor: string; tierBg: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${tierBg} ${tierColor}`}>
      {tier}
    </span>
  );
}

export default function RankingsContent() {
  const [players, setPlayers] = useState<RankingPlayer[]>(MOCK_RANKINGS);
  const [loading, setLoading] = useState(true);
  const [myRank, setMyRank] = useState<number | null>(null);
  const [myTier, setMyTier] = useState<string | null>(null);
  const [myName, setMyName] = useState<string | null>(null);

  useEffect(() => {
    const fetchRankings = async () => {
      try {
        const supabase = createClient();

        // Fetch from solo_predictors
        const { data: soloData } = await supabase
          .from('solo_predictors')
          .select('id, display_name, total_points, accuracy_percentage, exact_score_count, predictor_rank_score, predictor_tier, has_fan_pass')
          .order('predictor_rank_score', { ascending: false })
          .limit(100);

        // Fetch from players (league players)
        const { data: playerData } = await supabase
          .from('players')
          .select(`
            id, display_name, total_points,
            countries(flag_emoji)
          `)
          .order('total_points', { ascending: false })
          .limit(200);

        const allPlayers: RankingPlayer[] = [];

        if (soloData && soloData.length > 0) {
          soloData.forEach((p: any, idx: number) => {
            const tier = getTierForScore(p.predictor_rank_score ?? 0);
            allPlayers.push({
              rank: idx + 1,
              displayName: p.display_name,
              tier: tier.name,
              tierColor: tier.textColor,
              tierBg: tier.bgColor,
              countryFlag: '🇳🇬',
              accuracyPct: Math.round(p.accuracy_percentage ?? 0),
              exactScoreCount: p.exact_score_count ?? 0,
              totalPoints: p.total_points ?? 0,
              rankScore: p.predictor_rank_score ?? 0,
              hasFanPass: p.has_fan_pass ?? false,
              isMe: false,
            });
          });
        }

        if (allPlayers.length === 0 && playerData && playerData.length > 0) {
          // Deduplicate by display_name, take highest points
          const nameMap = new Map<string, any>();
          for (const p of playerData) {
            const existing = nameMap.get(p.display_name);
            if (!existing || p.total_points > existing.total_points) {
              nameMap.set(p.display_name, p);
            }
          }
          Array.from(nameMap.values())
            .sort((a, b) => b.total_points - a.total_points)
            .slice(0, 100)
            .forEach((p: any, idx: number) => {
              const rankScore = p.total_points * 2;
              const tier = getTierForScore(rankScore);
              allPlayers.push({
                rank: idx + 1,
                displayName: p.display_name,
                tier: tier.name,
                tierColor: tier.textColor,
                tierBg: tier.bgColor,
                countryFlag: (p.countries as any)?.flag_emoji ?? '🇳🇬',
                accuracyPct: 0,
                exactScoreCount: 0,
                totalPoints: p.total_points ?? 0,
                rankScore,
                hasFanPass: false,
                isMe: false,
              });
            });
        }

        if (allPlayers.length > 0) {
          // Check if current user is in the list
          const sessions = getAllSessions();
          const myPlayerName = sessions[0]?.playerName;
          if (myPlayerName) {
            const myIdx = allPlayers.findIndex((p) => p.displayName === myPlayerName);
            if (myIdx >= 0) {
              allPlayers[myIdx].isMe = true;
              setMyRank(myIdx + 1);
              setMyTier(allPlayers[myIdx].tier);
              setMyName(myPlayerName);
            }
          }
          setPlayers(allPlayers);
        }
      } catch (err) {
        console.error('[Rankings] fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchRankings();
  }, []);

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Back button */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[48px]"
      >
        <ArrowLeft size={16} />
        Back to Home
      </Link>

      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="font-display text-5xl sm:text-7xl font-extrabold text-foreground uppercase leading-none mb-2">
          NIGERIA RANKINGS
        </h1>
        <p className="text-secondary-foreground text-sm">
          Top predictors in Nigeria for World Cup 2026
        </p>
      </div>

      {/* My rank banner */}
      {myRank && myName && myTier && (
        <div className="mb-6 flex items-center gap-3 bg-primary/10 border border-primary/30 rounded-2xl px-5 py-4">
          <Trophy size={20} className="text-primary flex-shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-bold text-foreground">
              You are ranked <span className="text-primary">#{myRank}</span> in Nigeria
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{myTier}</p>
          </div>
          <TierBadge
            tier={myTier}
            tierColor={getTierForScore(0).textColor}
            tierBg={getTierForScore(0).bgColor}
          />
        </div>
      )}

      {/* Tier legend */}
      <div className="mb-6 flex flex-wrap gap-2">
        {PREDICTOR_TIERS.map((t) => (
          <span key={t.name} className={`text-xs px-2.5 py-1 rounded-full font-medium ${t.bgColor} ${t.textColor}`}>
            {t.name}
          </span>
        ))}
      </div>

      {/* Rankings table */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Medal size={15} className="text-accent" />
            <span className="text-sm font-semibold text-foreground">Top 100 Predictors</span>
            {loading && (
              <span className="inline-block w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            )}
          </div>
          <span className="text-xs text-muted-foreground">{players.length} players</span>
        </div>

        {/* Column headers */}
        <div className="hidden sm:grid grid-cols-[3rem_1fr_auto_auto_auto_auto] gap-4 px-4 py-2 border-b border-border bg-muted/20 text-xs text-muted-foreground font-semibold uppercase tracking-wide">
          <span>#</span>
          <span>Player</span>
          <span>Tier</span>
          <span>Accuracy</span>
          <span>Exact</span>
          <span>Points</span>
        </div>

        <div className="divide-y divide-border">
          {players.map((player, idx) => (
            <div
              key={`${player.displayName}-${idx}`}
              className={`flex sm:grid sm:grid-cols-[3rem_1fr_auto_auto_auto_auto] items-center gap-3 sm:gap-4 px-4 py-3.5 hover:bg-muted/20 transition-colors ${
                player.isMe ? 'bg-primary/5 border-l-2 border-l-primary' : ''
              }`}
            >
              {/* Rank */}
              <div className="w-7 flex-shrink-0 flex items-center justify-center">
                {idx < 3 ? (
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    idx === 0 ? 'rank-badge-1' : idx === 1 ? 'rank-badge-2' : 'rank-badge-3'
                  }`}>
                    {idx + 1}
                  </div>
                ) : (
                  <span className="text-sm font-semibold text-muted-foreground tabular-nums">{idx + 1}</span>
                )}
              </div>

              {/* Name + flag */}
              <div className="flex-1 min-w-0 flex items-center gap-2">
                <span className="text-lg flex-shrink-0">{player.countryFlag}</span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-sm font-semibold truncate ${player.isMe ? 'text-primary' : 'text-foreground'}`}>
                      {player.displayName}
                    </span>
                    {player.isMe && (
                      <span className="text-xs bg-primary/15 text-primary px-1.5 py-0.5 rounded-full font-medium flex-shrink-0">You</span>
                    )}
                    {player.hasFanPass && (
                      <span className="flex items-center gap-0.5 text-xs text-amber-400 font-bold flex-shrink-0">
                        <Star size={9} fill="currentColor" />
                        <span className="font-display text-[10px]">FAN PASS</span>
                      </span>
                    )}
                  </div>
                  {/* Mobile tier */}
                  <div className="sm:hidden mt-0.5">
                    <TierBadge tier={player.tier} tierColor={player.tierColor} tierBg={player.tierBg} />
                  </div>
                </div>
              </div>

              {/* Tier (desktop) */}
              <div className="hidden sm:block">
                <TierBadge tier={player.tier} tierColor={player.tierColor} tierBg={player.tierBg} />
              </div>

              {/* Accuracy */}
              <div className="hidden sm:block text-right">
                <div className="flex items-center gap-1 text-sm font-semibold text-foreground tabular-nums">
                  <TrendingUp size={12} className="text-muted-foreground" />
                  {player.accuracyPct}%
                </div>
              </div>

              {/* Exact scores */}
              <div className="hidden sm:block text-right">
                <div className="flex items-center gap-1 text-sm font-semibold text-foreground tabular-nums">
                  <Target size={12} className="text-muted-foreground" />
                  {player.exactScoreCount}
                </div>
              </div>

              {/* Points */}
              <div className="text-right flex-shrink-0">
                <div className="font-display text-xl font-extrabold text-accent tabular-nums">{player.totalPoints}</div>
                <div className="text-xs text-muted-foreground">pts</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="mt-8 text-center">
        <p className="text-sm text-muted-foreground mb-3">Want to climb the rankings?</p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link
            href="/predict"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold text-sm px-5 py-2.5 rounded-xl hover:opacity-90 active:scale-95 transition-all"
          >
            Start Predicting
          </Link>
          <Link
            href="/join-league-form"
            className="inline-flex items-center gap-2 border border-border text-foreground font-semibold text-sm px-5 py-2.5 rounded-xl hover:border-primary/40 transition-all"
          >
            Join a League
          </Link>
        </div>
      </div>
    </div>
  );
}
