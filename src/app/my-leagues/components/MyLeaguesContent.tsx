'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Trophy, Star, Users, Clock, Crown, ArrowRight, LogOut, MoreVertical, X, AlertCircle, CheckCircle2, Plus, Trash2, ArrowLeft } from 'lucide-react';
import {
  getAllSessions, removeSession, getAppTier, refreshAllSessionsFromSupabase,
  LeagueSession, AppTier,
  FREE_JOIN_LIMIT, FREE_CREATE_LIMIT, FAN_PASS_JOIN_LIMIT, FAN_PASS_CREATE_LIMIT,
  FAN_PASS_PRICE
} from '@/lib/leagueSession';
import { toast } from 'sonner';
import LeagueActivityAlerts from './LeagueActivityAlerts';
import TransferOwnershipModal from '@/app/league-dashboard/components/TransferOwnershipModal';
import LeagueDeletionModal from '@/app/league-dashboard/components/LeagueDeletionModal';

function formatCountdown(isoString: string | null): string {
  if (!isoString) return 'No upcoming deadline';
  const diff = new Date(isoString).getTime() - Date.now();
  if (diff <= 0) return 'Deadline passed';
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h > 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

interface LeaveModalProps {
  league: LeagueSession;
  onConfirm: () => void;
  onCancel: () => void;
  onTransferOwnership: () => void;
}

function LeaveModal({ league, onConfirm, onCancel, onTransferOwnership }: LeaveModalProps) {
  const hasActivePredictions = false;

  if (league.isCreator) {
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
            <button
              onClick={onCancel}
              className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors"
            >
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

        {hasActivePredictions ? (
          <>
            <h3 className="font-display text-lg font-bold text-foreground uppercase mb-2">Can't Leave Yet</h3>
            <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-5">
              <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">
                You have active predictions for today's matches. You can leave after today's matchday ends.
              </p>
            </div>
            <button
              onClick={onCancel}
              className="w-full py-3 rounded-xl bg-muted text-foreground font-semibold text-sm hover:bg-muted/80 transition-colors"
            >
              Got It
            </button>
          </>
        ) : (
          <>
            <h3 className="font-display text-lg font-bold text-foreground uppercase mb-2">Leave League?</h3>
            <p className="text-sm text-secondary-foreground mb-5">
              Are you sure you want to leave <span className="font-semibold text-foreground">{league.leagueName}</span>? You will lose your place on the leaderboard.
            </p>
            <div className="flex gap-3">
              <button
                onClick={onCancel}
                className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={onConfirm}
                className="flex-1 py-3 rounded-xl bg-destructive text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all"
              >
                Leave League
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface FanPassModalProps {
  reason: 'join' | 'create';
  onClose: () => void;
  onUpgrade: () => void;
}

function FanPassModal({ reason, onClose, onUpgrade }: FanPassModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-xl gradient-gold flex items-center justify-center flex-shrink-0">
            <Star size={18} className="text-accent-foreground" fill="currentColor" />
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>

        <h3 className="font-display text-lg font-bold text-foreground uppercase mb-1">Upgrade to Premium</h3>
        <p className="text-sm text-secondary-foreground mb-4">
          {reason === 'join' ? 'Free tier allows joining 1 league. Upgrade to Fan Pass to join unlimited leagues.' : 'Free tier allows creating 1 league. Upgrade to Fan Pass to create unlimited leagues.'}
        </p>

        <div className="bg-accent/8 border border-accent/25 rounded-xl p-4 mb-5 space-y-2">
          {[
            'Join unlimited leagues',
            'Create unlimited leagues',
            'Unlimited banter messages across all leagues',
            'Premium badge on every leaderboard',
          ].map((f) => (
            <div key={f} className="flex items-center gap-2 text-sm text-foreground">
              <CheckCircle2 size={14} className="text-accent flex-shrink-0" />
              {f}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-muted-foreground">One-time per tournament</span>
          <span className="font-display text-2xl font-extrabold text-accent">₦{FAN_PASS_PRICE.toLocaleString()}</span>
        </div>

        <button
          onClick={onUpgrade}
          className="w-full flex items-center justify-center gap-2 gradient-gold text-accent-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all mb-3"
        >
          <Star size={15} fill="currentColor" />
          Get Premium — ₦{FAN_PASS_PRICE.toLocaleString()}
        </button>
        <button
          onClick={onClose}
          className="w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

interface LeagueCardProps {
  session: LeagueSession;
  onLeave: (session: LeagueSession) => void;
  onTransferOwnership: (session: LeagueSession) => void;
  onDeleteLeague: (session: LeagueSession) => void;
}

function LeagueCard({ session, onLeave, onTransferOwnership, onDeleteLeague }: LeagueCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  return (
    <div className="bg-card border border-border rounded-2xl p-5 card-glow relative">
      {/* Header row */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1 min-w-0 pr-2">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="font-display text-lg font-bold text-foreground uppercase leading-tight truncate">
              {session.leagueName}
            </h3>
            {session.isCreator && (
              <span className="flex-shrink-0 text-xs bg-primary/15 text-primary px-2 py-0.5 rounded-full font-semibold">
                Created by you
              </span>
            )}
            {session.hasFanPass && (
              <span className="flex-shrink-0 flex items-center gap-1 text-xs gradient-gold text-accent-foreground px-2 py-0.5 rounded-full font-bold">
                <Star size={9} fill="currentColor" /> Premium
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="text-base">{session.countryFlag}</span>
            <span>{session.countryName}</span>
          </div>
        </div>

        {/* Overflow menu */}
        <div className="relative flex-shrink-0">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <MoreVertical size={16} />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-9 z-20 bg-card border border-border rounded-xl shadow-xl py-1 w-48">
                {session.isCreator && (
                  <>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onTransferOwnership(session);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                    >
                      <Crown size={14} className="text-accent" />
                      Transfer Ownership
                    </button>
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteLeague(session);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                    >
                      <Trash2 size={14} />
                      Delete League
                    </button>
                    <div className="my-1 border-t border-border" />
                  </>
                )}
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onLeave(session);
                  }}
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

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-muted/40 rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 mb-0.5">
            <Crown size={12} className="text-accent" />
          </div>
          <div className="font-display text-xl font-bold text-foreground">#{session.rank}</div>
          <div className="text-xs text-muted-foreground">of {session.totalPlayers}</div>
        </div>
        <div className="bg-muted/40 rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 mb-0.5">
            <Trophy size={12} className="text-primary" />
          </div>
          <div className="font-display text-xl font-bold text-foreground">{session.totalPoints}</div>
          <div className="text-xs text-muted-foreground">points</div>
        </div>
        <div className="bg-muted/40 rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1 mb-0.5">
            <Clock size={12} className="text-blue-400" />
          </div>
          <div className="font-display text-base font-bold text-foreground leading-tight">
            {formatCountdown(session.nextDeadline)}
          </div>
          <div className="text-xs text-muted-foreground">next deadline</div>
        </div>
      </div>

      {/* Actions */}
      <Link
        href={`/league-dashboard?league=${session.leagueId}`}
        className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold py-3 rounded-xl hover:opacity-90 active:scale-95 transition-all text-sm"
      >
        Go to Dashboard
        <ArrowRight size={15} />
      </Link>
    </div>
  );
}

export default function MyLeaguesContent() {
  const router = useRouter();
  const [sessions, setSessions] = useState<LeagueSession[]>([]);
  const [tier, setTier] = useState<AppTier>({ hasFanPass: false, joinedLeagueCount: 0, createdLeagueCount: 0 });
  const [mounted, setMounted] = useState(false);
  const [leaveTarget, setLeaveTarget] = useState<LeagueSession | null>(null);
  const [transferTarget, setTransferTarget] = useState<LeagueSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LeagueSession | null>(null);
  const [fanPassModal, setFanPassModal] = useState<'join' | 'create' | null>(null);

  useEffect(() => {
    const s = getAllSessions();
    setSessions(s);
    setTier(getAppTier());

    // Refresh sessions from Supabase in the background
    refreshAllSessionsFromSupabase().then((refreshed) => {
      if (refreshed.length > 0) {
        setSessions(refreshed);
        setTier(getAppTier());
      }
    });

    setMounted(true);
  }, []);

  const handleLeaveConfirm = () => {
    if (!leaveTarget) return;
    removeSession(leaveTarget.leagueId);
    setSessions(getAllSessions());
    setTier(getAppTier());
    setLeaveTarget(null);
    toast.success(`Left ${leaveTarget.leagueName}`);
    if (getAllSessions().length === 0) {
      router.push('/');
    }
  };

  const handleLeaveToTransfer = () => {
    if (!leaveTarget) return;
    const target = leaveTarget;
    setLeaveTarget(null);
    setTransferTarget(target);
  };

  const handleTransferSuccess = () => {
    setTransferTarget(null);
    toast.success('Ownership transferred successfully.');
    setSessions(getAllSessions());
  };

  const handleDeletedLeague = () => {
    if (!deleteTarget) return;
    removeSession(deleteTarget.leagueId);
    setSessions(getAllSessions());
    setTier(getAppTier());
    setDeleteTarget(null);
    if (getAllSessions().length === 0) {
      router.push('/');
    }
  };

  const handleFanPassUpgrade = () => {
    router.push('/payment?type=fan-pass&returnTo=/my-leagues');
    setFanPassModal(null);
  };

  const joinLimit = tier.hasFanPass ? FAN_PASS_JOIN_LIMIT : FREE_JOIN_LIMIT;
  const createLimit = tier.hasFanPass ? FAN_PASS_CREATE_LIMIT : FREE_CREATE_LIMIT;
  const joinedCount = sessions.filter((s) => !s.isCreator).length;
  const createdCount = sessions.filter((s) => s.isCreator).length;
  const canJoinMore = joinedCount < joinLimit;
  const canCreateMore = createdCount < createLimit;

  if (!mounted) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center px-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
          <Trophy size={28} className="text-primary" />
        </div>
        <h2 className="font-display text-2xl font-bold text-foreground uppercase mb-2">No Leagues Yet</h2>
        <p className="text-secondary-foreground mb-6 max-w-sm">
          You haven't joined or created any leagues. Get started below!
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href="/create-league-form"
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground font-bold px-6 py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all"
          >
            <Plus size={16} />
            Create a League
          </Link>
          <Link
            href="/join-league-form"
            className="inline-flex items-center gap-2 border border-border text-foreground font-bold px-6 py-3.5 rounded-xl hover:border-primary hover:text-primary transition-all"
          >
            Join a League
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Back to Home */}
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[48px]"
      >
        <ArrowLeft size={16} />
        Back to Home
      </Link>

      {/* Page header */}
      <div className="mb-8">
        <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase mb-1">My Leagues</h1>
        <p className="text-secondary-foreground">All your active prediction leagues in one place.</p>
      </div>

      {/* League Activity Alerts */}
      <LeagueActivityAlerts />

      {/* Tier status bar */}
      <div className={`mb-6 rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
        tier.hasFanPass ? 'border-accent/30 bg-accent/5' : 'border-border bg-muted/30'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
            tier.hasFanPass ? 'gradient-gold' : 'bg-muted'
          }`}>
            {tier.hasFanPass ? (
              <Star size={16} className="text-accent-foreground" fill="currentColor" />
            ) : (
              <Users size={16} className="text-muted-foreground" />
            )}
          </div>
          <div>
            <div className="font-semibold text-foreground text-sm">
              {tier.hasFanPass ? 'Fan Pass Active' : 'Free Tier'}
            </div>
            <div className="text-xs text-muted-foreground">
              {tier.hasFanPass
                ? `${joinedCount} leagues joined · ${createdCount} leagues created (unlimited)`
                : `${joinedCount}/${joinLimit} leagues joined · ${createdCount}/${createLimit} leagues created`}
            </div>
          </div>
        </div>
        {!tier.hasFanPass && (!canJoinMore || !canCreateMore) && (
          <button
            onClick={() => setFanPassModal(!canJoinMore ? 'join' : 'create')}
            className="flex-shrink-0 flex items-center gap-1.5 gradient-gold text-accent-foreground text-xs font-bold px-4 py-2 rounded-xl hover:opacity-90 active:scale-95 transition-all whitespace-nowrap"
          >
            <Star size={12} fill="currentColor" />
            Upgrade to Premium
          </button>
        )}
      </div>

      {/* League cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
        {sessions.map((session) => (
          <LeagueCard
            key={session.leagueId}
            session={session}
            onLeave={setLeaveTarget}
            onTransferOwnership={setTransferTarget}
            onDeleteLeague={setDeleteTarget}
          />
        ))}
      </div>

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => {
            if (!canJoinMore) {
              setFanPassModal('join');
            } else {
              router.push('/join-league-form');
            }
          }}
          className="flex-1 flex items-center justify-center gap-2 border border-border text-foreground font-bold py-3.5 rounded-xl hover:border-primary hover:text-primary transition-all text-sm"
        >
          <Users size={16} />
          Join Another League
          {!canJoinMore && !tier.hasFanPass && (
            <span className="ml-1 text-xs bg-accent/20 text-accent px-1.5 py-0.5 rounded-full">Fan Pass</span>
          )}
        </button>
        <button
          onClick={() => {
            if (!canCreateMore) {
              setFanPassModal('create');
            } else {
              router.push('/create-league-form');
            }
          }}
          className="flex-1 flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all text-sm"
        >
          <Plus size={16} />
          Create Another League
          {!canCreateMore && !tier.hasFanPass && (
            <span className="ml-1 text-xs bg-white/20 px-1.5 py-0.5 rounded-full">Fan Pass</span>
          )}
        </button>
      </div>

      {/* Modals */}
      {leaveTarget && (
        <LeaveModal
          league={leaveTarget}
          onConfirm={handleLeaveConfirm}
          onCancel={() => setLeaveTarget(null)}
          onTransferOwnership={handleLeaveToTransfer}
        />
      )}
      {transferTarget && (
        <TransferOwnershipModal
          leagueId={transferTarget.leagueId}
          currentPlayerId={transferTarget.playerId}
          leagueName={transferTarget.leagueName}
          onSuccess={handleTransferSuccess}
          onCancel={() => setTransferTarget(null)}
        />
      )}
      {deleteTarget && (
        <LeagueDeletionModal
          leagueId={deleteTarget.leagueId}
          leagueName={deleteTarget.leagueName}
          currentPlayerId={deleteTarget.playerId}
          onDeleted={handleDeletedLeague}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      {fanPassModal && (
        <FanPassModal
          reason={fanPassModal}
          onClose={() => setFanPassModal(null)}
          onUpgrade={handleFanPassUpgrade}
        />
      )}
    </div>
  );
}
