'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Trophy, Share2, Zap, Star, TrendingUp, Target, Crown, Copy, Check, Zap as ZapIcon, MoreVertical, LogOut, X, AlertCircle, Trash2, UserMinus, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import LeaderboardTable from './LeaderboardTable';
import UpcomingMatchCards from './UpcomingMatchCards';
import RecentResultsStrip from './RecentResultsStrip';
import PointsProgressChart from './PointsProgressChart';
import BanterFeed from './BanterFeed';
import ConfirmedResultsPanel from './ConfirmedResultsPanel';
import TransferOwnershipModal from './TransferOwnershipModal';
import LeagueDeletionModal from './LeagueDeletionModal';
import CompletedMatchesView from './CompletedMatchesView';
import RemoveMemberModal from './RemoveMemberModal';


import { removeSession, getSession, LeagueSession } from '@/lib/leagueSession';
import { createClient } from '@/lib/supabase/client';
import NotificationCenter from '@/components/NotificationCenter';

const SITE_URL = 'https://naijafanle4850.builtwithrocket.new';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

interface LeaveLeagueModalProps {
  leagueName: string;
  isOwner: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onTransferOwnership: () => void;
}

function LeaveLeagueModal({ leagueName, isOwner, onConfirm, onCancel, onTransferOwnership }: LeaveLeagueModalProps) {
  if (isOwner) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
          <div className="flex items-start justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center flex-shrink-0">
              <Crown size={18} className="text-amber-400" />
            </div>
            <button onClick={onCancel} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
              <X size={16} />
            </button>
          </div>
          <h3 className="font-display text-lg font-bold text-foreground uppercase mb-2">Can't Leave Yet</h3>
          <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-5">
            <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-foreground">
              You must transfer league ownership to another member before leaving the league.
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={onCancel} className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors">
              Cancel
            </button>
            <button
              onClick={onTransferOwnership}
              className="flex-1 py-3 rounded-xl bg-accent text-accent-foreground font-semibold text-sm hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <Crown size={14} />
              Transfer Ownership
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-xl bg-destructive/15 flex items-center justify-center flex-shrink-0">
            <LogOut size={18} className="text-destructive" />
          </div>
          <button onClick={onCancel} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>
        <h3 className="font-display text-lg font-bold text-foreground uppercase mb-2">Leave League?</h3>
        <p className="text-sm text-secondary-foreground mb-5">
          Are you sure you want to leave <span className="font-semibold text-foreground">{leagueName}</span>? You will lose your place on the leaderboard.
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors">
            Cancel
          </button>
          <button onClick={onConfirm} className="flex-1 py-3 rounded-xl bg-destructive text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all">
            Leave League
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LeagueDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'chart' | 'results'>('leaderboard');
  const [copied, setCopied] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRemoveMemberModal, setShowRemoveMemberModal] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const [showTrophyCard, setShowTrophyCard] = useState(false);
  const [session, setSession] = useState<LeagueSession | null>(null);
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<number>(0);
  const [leaderboardKey, setLeaderboardKey] = useState(0);

  // Refresh session data from storage (called after real-time updates)
  const refreshSession = useCallback((leagueId: string) => {
    const updated = getSession(leagueId);
    if (updated) setSession(updated);
  }, []);

  useEffect(() => {
    const leagueId = searchParams.get('league') || searchParams.get('leagueId');
    if (!leagueId) {
      router.replace('/my-leagues');
      return;
    }
    const found = getSession(leagueId);
    if (!found) {
      router.replace('/my-leagues');
      return;
    }
    setSession(found);
    setMounted(true);

    // Check if trophy card should be shown
    try {
      const checkTrophyDismissed = async () => {
        let dismissed = false;
        // Check Supabase user_preferences first
        const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (found && UUID_REGEX.test(found.playerId)) {
          try {
            const { createClient } = await import('@/lib/supabase/client');
            const supabase = createClient();
            const { data: pref } = await supabase
              .from('user_preferences')
              .select('pref_value')
              .eq('player_id', found.playerId)
              .eq('pref_key', `trophy_dismissed_${leagueId}`)
              .single();
            dismissed = pref?.pref_value === 'true';
          } catch { /* fall through to localStorage */ }
        }
        // Fallback: localStorage
        if (!dismissed) {
          dismissed = !!localStorage.getItem(`nfl_trophy_dismissed_${leagueId}`);
        }
        if (!dismissed) {
          // Check if tournament is final
          const { createClient } = await import('@/lib/supabase/client');
          const supabase = createClient();
          const { data } = await supabase
            .from('matches')
            .select('id')
            .eq('is_tournament_final', true)
            .eq('is_final', true)
            .limit(1);
          if (data && data.length > 0) {
            setShowTrophyCard(true);
          }
        }
      };
      checkTrophyDismissed();
    } catch { /* ignore */ }
  }, [searchParams, router]);

  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  // ── Real-time subscriptions ───────────────────────────────────────────────
  useEffect(() => {
    if (!session?.leagueId) return;
    const leagueId = session.leagueId;
    const supabase = createClient();
    const channels: ReturnType<typeof supabase.channel>[] = [];

    // 1. Subscribe to payment_transactions — refresh session when a payment is confirmed
    const paymentChannel = supabase
      .channel(`dashboard_payments_${leagueId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'payment_transactions',
          filter: `league_id=eq.${leagueId}`,
        },
        (payload) => {
          if (payload.new?.status === 'success') {
            refreshSession(leagueId);
            setLeaderboardKey((k) => k + 1);
            toast.success('League updated — a new payment was confirmed!', { id: 'payment-rt' });
          }
        }
      )
      .subscribe();
    channels.push(paymentChannel);

    // 2. Subscribe to players table — refresh session when rank/points change for current player
    if (session.playerId && isValidUUID(session.playerId)) {
      const playerChannel = supabase
        .channel(`dashboard_player_${session.playerId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'players',
            filter: `id=eq.${session.playerId}`,
          },
          (payload) => {
            if (payload.new) {
              // Update session points/rank from live data
              setSession((prev) => {
                if (!prev) return prev;
                return {
                  ...prev,
                  totalPoints: payload.new.total_points ?? prev.totalPoints,
                };
              });
              setLeaderboardKey((k) => k + 1);
            }
          }
        )
        .subscribe();
      channels.push(playerChannel);
    }

    return () => {
      channels.forEach((ch) => supabase.removeChannel(ch));
    };
  }, [session?.leagueId, session?.playerId, refreshSession]);

  const handleCopyCode = async () => {
    if (!session) return;
    try {
      await navigator.clipboard.writeText(session.joinCode);
      setCopied(true);
      toast.success('Join code copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy code. Please copy it manually.');
    }
  };

  const handleLeaveConfirm = () => {
    if (!session) return;
    removeSession(session.leagueId);
    setShowLeaveModal(false);
    toast.success(`Left ${session.leagueName}`);
    router.push('/my-leagues');
  };

  const handleTransferSuccess = () => {
    setShowTransferModal(false);
    // Refresh session from storage
    if (session) {
      const updated = getSession(session.leagueId);
      if (updated) setSession(updated);
    }
  };

  const handleLeagueDeleted = () => {
    setShowDeleteModal(false);
    router.push('/my-leagues');
  };

  const openTransferFromLeave = () => {
    setShowLeaveModal(false);
    setShowTransferModal(true);
  };

  if (!mounted || !session) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const whatsappText = encodeURIComponent(
    `Join my Naija Fan League "${session?.leagueName}" and make your World Cup predictions! Use code ${session?.joinCode} or join here: ${SITE_URL}/join-league-form`
  );
  const whatsappUrl = `https://wa.me/?text=${whatsappText}`;

  return (
    <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8">
      {/* Back to Home */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[48px]"
      >
        <ArrowLeft size={16} />
        Back to Home
      </Link>

      {/* Premium Upgrade Banner */}
      {!session.hasFanPass && (
        <div className="mb-6 rounded-2xl border border-accent/30 bg-accent/5 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg gradient-gold flex items-center justify-center flex-shrink-0 mt-0.5">
              <ZapIcon size={15} className="text-accent-foreground" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Unlock unlimited banter &amp; Premium perks
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Upgrade to Premium for unlimited players · 1,500 NGN one-time
              </p>
            </div>
          </div>
          <Link
            href="/payment?plan=fan-pass"
            className="flex-shrink-0 inline-flex items-center gap-1.5 gradient-gold text-accent-foreground text-xs font-bold px-4 py-2 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 whitespace-nowrap"
          >
            <Star size={12} fill="currentColor" />
            {session.isCreator ? 'Upgrade to Fan pass' : 'Upgrade to Fan pass'}
          </Link>
        </div>
      )}

      {/* League Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase leading-none">
              {session.leagueName}
            </h1>
            {session.hasFanPass && (
              <div className="flex items-center gap-1 gradient-gold text-accent-foreground text-xs font-bold px-2.5 py-0.5 rounded-full">
                <Star size={10} fill="currentColor" />
                Premium
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="text-base">{session.countryFlag}</span>
              {session.countryName}
            </span>
            <span className="w-1 h-1 rounded-full bg-border" />
            <span className="flex items-center gap-1.5">
              <Target size={13} />
              Matchday {session.matchday}
            </span>
            <span className="w-1 h-1 rounded-full bg-border" />
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 font-mono text-xs bg-muted px-2 py-0.5 rounded hover:bg-muted/80 hover:text-foreground transition-colors group"
              title="Click to copy join code"
            >
              <span>Code: {session.joinCode}</span>
              {copied ? <Check size={11} className="text-success" /> : <Copy size={11} className="opacity-50 group-hover:opacity-100 transition-opacity" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          {/* Notification Center */}
          <NotificationCenter leagueId={session.leagueId} playerId={session.playerId} />
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 font-semibold text-sm px-4 py-2.5 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 text-white"
            style={{ backgroundColor: '#25D366' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Share on WhatsApp
          </a>
          <Link
            href={`/prediction-entry-form?league=${session.leagueId}`}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-semibold text-sm px-4 py-2.5 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150"
          >
            <Target size={15} />
            Enter Predictions
          </Link>
          <Link
            href={`/share-card?league=${session.leagueId}`}
            className="inline-flex items-center gap-2 border border-border text-foreground font-semibold text-sm px-4 py-2.5 rounded-xl hover:border-primary hover:text-primary transition-all duration-150"
          >
            <Share2 size={15} />
            Share Card
          </Link>
          {/* Overflow menu */}
          <div className="relative">
            <button
              onClick={() => setOverflowOpen((v) => !v)}
              className="inline-flex items-center justify-center w-10 h-10 border border-border text-muted-foreground rounded-xl hover:text-foreground hover:border-primary/40 transition-all"
              title="More options"
            >
              <MoreVertical size={16} />
            </button>
            {overflowOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setOverflowOpen(false)} />
                <div className="absolute right-0 top-12 z-20 bg-card border border-border rounded-xl shadow-xl py-1 w-52">
                  <Link
                    href="/my-leagues"
                    onClick={() => setOverflowOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                  >
                    <Trophy size={14} className="text-muted-foreground" />
                    My Leagues
                  </Link>

                  {/* Owner-only actions */}
                  {session.isCreator && (
                    <>
                      <div className="border-t border-border my-1" />
                      <button
                        onClick={() => { setOverflowOpen(false); setShowTransferModal(true); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                      >
                        <Crown size={14} className="text-accent" />
                        Transfer Ownership
                      </button>
                      <button
                        onClick={() => { setOverflowOpen(false); setShowRemoveMemberModal(true); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                      >
                        <UserMinus size={14} className="text-muted-foreground" />
                        Remove Member
                      </button>
                      <button
                        onClick={() => { setOverflowOpen(false); setShowDeleteModal(true); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 size={14} />
                        Delete League
                      </button>
                    </>
                  )}

                  <div className="border-t border-border my-1" />
                  <button
                    onClick={() => { setOverflowOpen(false); setShowLeaveModal(true); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <LogOut size={14} />
                    Leave League
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Quick stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        {[
          { id: 'qs-rank', icon: Crown, label: 'Your Rank', value: `#${session.rank}`, sub: `of ${session.totalPlayers} players`, color: 'text-accent', bg: 'bg-accent/10' },
          { id: 'qs-points', icon: Trophy, label: 'Your Points', value: `${session.totalPoints}`, sub: 'total points', color: 'text-primary', bg: 'bg-primary/10' },
          { id: 'qs-accuracy', icon: TrendingUp, label: 'Matchday', value: `MD ${session.matchday}`, sub: 'current matchday', color: 'text-blue-400', bg: 'bg-blue-400/10' },
          { id: 'qs-exact', icon: Zap, label: 'Next Deadline', value: session.nextDeadline ? (() => { const diff = new Date(session.nextDeadline!).getTime() - now; if (diff <= 0) return 'Passed'; const h = Math.floor(diff / 3600000); const m = Math.floor((diff % 3600000) / 60000); if (h > 24) return `${Math.floor(h / 24)}d ${h % 24}h`; if (h > 0) return `${h}h ${m}m`; return `${m}m`; })() : 'No deadline', sub: 'prediction window', color: 'text-orange-400', bg: 'bg-orange-400/10' },
        ].map((stat) => (
          <div key={stat.id} className="bg-card border border-border rounded-2xl p-4 card-glow">
            <div className={`w-9 h-9 rounded-xl ${stat.bg} flex items-center justify-center mb-3`}>
              <stat.icon size={17} className={stat.color} />
            </div>
            <div className="text-xs text-muted-foreground font-medium mb-0.5">{stat.label}</div>
            <div className="font-display text-xl font-bold text-foreground leading-tight">{stat.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <div>
            <div className="flex items-center gap-1 bg-muted/40 border border-border rounded-xl p-1 mb-4 w-fit">
              {[
                { id: 'tab-lb', key: 'leaderboard' as const, label: 'Leaderboard', icon: Trophy },
                { id: 'tab-chart', key: 'chart' as const, label: 'Points Trend', icon: TrendingUp },
                { id: 'tab-results', key: 'results' as const, label: 'Results', icon: Target },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-150 ${
                    activeTab === tab.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <tab.icon size={14} />
                  {tab.label}
                </button>
              ))}
            </div>
            {activeTab === 'leaderboard' ? (
              <>
                <LeaderboardTable key={leaderboardKey} leagueId={session.leagueId} currentPlayerId={session.playerId} />
                {/* Share Standings button */}
                <div className="mt-3 flex justify-center">
                  <button
                    onClick={() => setShowShareCard(true)}
                    className="inline-flex items-center gap-2 border border-border text-foreground font-semibold text-sm px-4 py-2.5 rounded-xl hover:border-primary hover:text-primary transition-all"
                  >
                    <Share2 size={14} />
                    Share Standings
                  </button>
                </div>
              </>
            ) : activeTab === 'chart' ? (
              <PointsProgressChart />
            ) : (
              <CompletedMatchesView leagueId={session.leagueId} currentPlayerId={session.playerId} />
            )}
          </div>

          <BanterFeed
            leagueId={session.leagueId}
            currentPlayerId={session.playerId}
            currentPlayerName={session.playerName}
            matchday={session.matchday}
            isCreator={session.isCreator}
          />
        </div>

        <div className="space-y-5">
          <UpcomingMatchCards leagueId={session.leagueId} currentPlayerId={session.playerId} />
          <ConfirmedResultsPanel leagueId={session.leagueId} currentPlayerId={session.playerId} />
          <RecentResultsStrip playerId={session.playerId} />
        </div>
      </div>

      {/* Modals */}
      {showLeaveModal && (
        <LeaveLeagueModal
          leagueName={session.leagueName}
          isOwner={session.isCreator}
          onConfirm={handleLeaveConfirm}
          onCancel={() => setShowLeaveModal(false)}
          onTransferOwnership={openTransferFromLeave}
        />
      )}

      {showTransferModal && (
        <TransferOwnershipModal
          leagueId={session.leagueId}
          currentPlayerId={session.playerId}
          leagueName={session.leagueName}
          onSuccess={handleTransferSuccess}
          onCancel={() => setShowTransferModal(false)}
        />
      )}

      {showDeleteModal && (
        <LeagueDeletionModal
          leagueId={session.leagueId}
          leagueName={session.leagueName}
          currentPlayerId={session.playerId}
          onDeleted={handleLeagueDeleted}
          onCancel={() => setShowDeleteModal(false)}
        />
      )}

      {showRemoveMemberModal && (
        <RemoveMemberModal
          leagueId={session.leagueId}
          currentPlayerId={session.playerId}
          leagueName={session.leagueName}
          onSuccess={() => { setShowRemoveMemberModal(false); setLeaderboardKey((k) => k + 1); }}
          onCancel={() => setShowRemoveMemberModal(false)}
        />
      )}
    </div>
  );
}