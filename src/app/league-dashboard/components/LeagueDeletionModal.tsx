'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { X, Trash2, AlertCircle, Loader2, Clock, Users, CheckCircle, XCircle, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';
import {
  hasActivePredictions,
  getDeletionProposal,
  createDeletionProposal,
  cancelDeletionProposal,
  getDeletionVotes,
  castDeletionVote,
  deleteLeague,
  fetchLeagueMembers,
  isMockLeagueId,
  DeletionProposal,
  DeletionVote,
} from '@/lib/services/leagueManagementService';
import { removeSession } from '@/lib/leagueSession';

type Step = 'check' | 'locked' | 'create_proposal' | 'voting' | 'final_confirm';

interface LeagueDeletionModalProps {
  leagueId: string;
  leagueName: string;
  currentPlayerId: string;
  onDeleted: () => void;
  onCancel: () => void;
}

function formatTimeLeft(deadline: string): string {
  const diff = new Date(deadline).getTime() - Date.now();
  if (diff <= 0) return 'Voting ended';
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h > 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

export default function LeagueDeletionModal({
  leagueId,
  leagueName,
  currentPlayerId,
  onDeleted,
  onCancel,
}: LeagueDeletionModalProps) {
  const [step, setStep] = useState<Step>('check');
  const [loading, setLoading] = useState(true);
  const [proposal, setProposal] = useState<DeletionProposal | null>(null);
  const [votes, setVotes] = useState<DeletionVote[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [votingHours, setVotingHours] = useState(48);
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [myVote, setMyVote] = useState<'approve' | 'reject' | null>(null);
  const [timeLeft, setTimeLeft] = useState('');

  const loadState = useCallback(async () => {
    // Guard: mock/demo league IDs cannot be queried against Supabase
    if (isMockLeagueId(leagueId)) {
      setStep('create_proposal');
      setTotalMembers(1);
      setLoading(false);
      return;
    }

    try {
      const [activePreds, existingProposal, members] = await Promise.all([
        hasActivePredictions(leagueId),
        getDeletionProposal(leagueId),
        fetchLeagueMembers(leagueId),
      ]);

      setTotalMembers(members.length);

      if (activePreds) {
        setStep('locked');
        setLoading(false);
        return;
      }

      if (existingProposal) {
        setProposal(existingProposal);
        const proposalVotes = await getDeletionVotes(existingProposal.id);
        setVotes(proposalVotes);
        const myExistingVote = proposalVotes.find((v) => v.player_id === currentPlayerId);
        if (myExistingVote) setMyVote(myExistingVote.vote);

        const deadlinePassed = new Date(existingProposal.voting_deadline).getTime() < Date.now();
        const approveCount = proposalVotes.filter((v) => v.vote === 'approve').length;
        const majority = Math.floor(members.length / 2) + 1;
        const hasMajority = approveCount >= majority;

        if (deadlinePassed && hasMajority) {
          setStep('final_confirm');
        } else {
          setStep('voting');
          setTimeLeft(formatTimeLeft(existingProposal.voting_deadline));
        }
      } else {
        setStep('create_proposal');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Show a specific message rather than a generic toast
      if (message.toLowerCase().includes('active prediction') || message.toLowerCase().includes('is_final')) {
        setStep('locked');
      } else {
        toast.error('Failed to load deletion status. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [leagueId, currentPlayerId]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (step !== 'voting' || !proposal) return;
    const interval = setInterval(() => {
      setTimeLeft(formatTimeLeft(proposal.voting_deadline));
    }, 30000);
    return () => clearInterval(interval);
  }, [step, proposal]);

  const handleCreateProposal = async () => {
    if (isMockLeagueId(leagueId)) {
      toast.error('Demo leagues cannot be deleted. Join or create a real league first.');
      return;
    }
    setSubmitting(true);
    try {
      const newProposal = await createDeletionProposal(leagueId, currentPlayerId, votingHours);
      setProposal(newProposal);
      setStep('voting');
      setTimeLeft(formatTimeLeft(newProposal.voting_deadline));
      toast.success('Deletion proposal created. Members can now vote.');
    } catch {
      toast.error('Failed to create deletion proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelProposal = async () => {
    if (!proposal) return;
    setSubmitting(true);
    try {
      await cancelDeletionProposal(proposal.id);
      setProposal(null);
      setVotes([]);
      setStep('create_proposal');
      toast.success('Deletion proposal cancelled.');
    } catch {
      toast.error('Failed to cancel proposal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVote = async (vote: 'approve' | 'reject') => {
    if (!proposal || myVote) return;
    setSubmitting(true);
    try {
      await castDeletionVote(proposal.id, currentPlayerId, vote);
      setMyVote(vote);
      const updatedVotes = await getDeletionVotes(proposal.id);
      setVotes(updatedVotes);
      toast.success(vote === 'approve' ? 'You voted to approve deletion.' : 'You voted to reject deletion.');

      // Check if majority reached
      const approveCount = updatedVotes.filter((v) => v.vote === 'approve').length;
      const majority = Math.floor(totalMembers / 2) + 1;
      const deadlinePassed = new Date(proposal.voting_deadline).getTime() < Date.now();
      if (deadlinePassed && approveCount >= majority) {
        setStep('final_confirm');
      }
    } catch {
      toast.error('Failed to cast vote. You may have already voted.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalDelete = async () => {
    if (confirmText !== leagueName) {
      toast.error('League name does not match. Please type it exactly.');
      return;
    }
    if (isMockLeagueId(leagueId)) {
      toast.error('Demo leagues cannot be deleted. Join or create a real league first.');
      return;
    }
    setSubmitting(true);
    try {
      await deleteLeague(leagueId);
      removeSession(leagueId);
      toast.success(`League "${leagueName}" has been permanently deleted.`);
      onDeleted();
    } catch {
      toast.error('Failed to delete league. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const approveCount = votes.filter((v) => v.vote === 'approve').length;
  const rejectCount = votes.filter((v) => v.vote === 'reject').length;
  const majority = Math.floor(totalMembers / 2) + 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-destructive/15 flex items-center justify-center flex-shrink-0">
              <Trash2 size={18} className="text-destructive" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-foreground uppercase leading-tight">
                Delete League
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[160px]">{leagueName}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex-shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 size={24} className="animate-spin text-muted-foreground" />
          </div>
        ) : step === 'locked' ? (
          <>
            <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-5">
              <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">
                This league cannot be deleted until all active predictions have been closed.
              </p>
            </div>
            <p className="text-xs text-muted-foreground mb-5">
              Wait for all ongoing match predictions to be finalized before initiating deletion.
            </p>
            <button onClick={onCancel} className="w-full py-3 rounded-xl bg-muted text-foreground font-semibold text-sm hover:bg-muted/80 transition-colors">
              Got It
            </button>
          </>
        ) : step === 'create_proposal' ? (
          <>
            {isMockLeagueId(leagueId) && (
              <div className="flex items-start gap-2.5 bg-muted/60 border border-border rounded-xl p-3 mb-4">
                <AlertCircle size={15} className="text-muted-foreground flex-shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  This is a demo league. Join or create a real league to use the deletion flow.
                </p>
              </div>
            )}
            <div className="flex items-start gap-2.5 bg-destructive/10 border border-destructive/30 rounded-xl p-3 mb-4">
              <ShieldAlert size={15} className="text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">
                Deleting this league is permanent and cannot be undone. All data including standings, predictions, and chat will be removed.
              </p>
            </div>

            <div className="mb-5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Voting Period
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[24, 48, 72].map((h) => (
                  <button
                    key={h}
                    onClick={() => setVotingHours(h)}
                    className={`py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                      votingHours === h
                        ? 'border-primary bg-primary/10 text-primary' :'border-border text-muted-foreground hover:border-primary/40'
                    }`}
                  >
                    {h}h
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                All {totalMembers} members will have {votingHours} hours to vote. Majority approval required.
              </p>
            </div>

            <div className="flex gap-3">
              <button onClick={onCancel} className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors">
                Cancel
              </button>
              <button
                onClick={handleCreateProposal}
                disabled={submitting}
                className="flex-1 py-3 rounded-xl bg-destructive text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Start Vote
              </button>
            </div>
          </>
        ) : step === 'voting' ? (
          <>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4 bg-muted/40 rounded-xl px-3 py-2">
              <Clock size={13} />
              <span>{timeLeft}</span>
              <span className="mx-1">·</span>
              <Users size={13} />
              <span>{votes.length}/{totalMembers} voted</span>
            </div>

            {/* Vote tally */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="bg-success/10 border border-success/30 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-success font-display">{approveCount}</div>
                <div className="text-xs text-muted-foreground mt-0.5">Approve</div>
              </div>
              <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold text-destructive font-display">{rejectCount}</div>
                <div className="text-xs text-muted-foreground mt-0.5">Reject</div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground mb-4 text-center">
              Needs {majority} of {totalMembers} approvals for deletion
            </p>

            {myVote ? (
              <div className={`flex items-center gap-2 rounded-xl p-3 mb-4 ${myVote === 'approve' ? 'bg-success/10 border border-success/30' : 'bg-destructive/10 border border-destructive/30'}`}>
                {myVote === 'approve' ? <CheckCircle size={15} className="text-success" /> : <XCircle size={15} className="text-destructive" />}
                <p className="text-sm font-medium text-foreground">
                  You voted to <span className="font-bold">{myVote}</span> deletion.
                </p>
              </div>
            ) : (
              <div className="mb-4">
                <p className="text-sm text-foreground font-medium mb-3">Cast your vote:</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => handleVote('approve')}
                    disabled={submitting}
                    className="flex-1 py-3 rounded-xl bg-success/15 border border-success/40 text-success font-semibold text-sm hover:bg-success/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <CheckCircle size={14} /> Approve
                  </button>
                  <button
                    onClick={() => handleVote('reject')}
                    disabled={submitting}
                    className="flex-1 py-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive font-semibold text-sm hover:bg-destructive/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    <XCircle size={14} /> Reject
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={handleCancelProposal}
              disabled={submitting}
              className="w-full py-2.5 rounded-xl border border-border text-muted-foreground font-semibold text-sm hover:text-foreground hover:border-primary/40 transition-colors disabled:opacity-50"
            >
              Cancel Proposal
            </button>
          </>
        ) : step === 'final_confirm' ? (
          <>
            <div className="flex items-start gap-2.5 bg-destructive/10 border border-destructive/30 rounded-xl p-3 mb-4">
              <ShieldAlert size={15} className="text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-foreground mb-1">This action is permanent and cannot be undone.</p>
                <p className="text-xs text-muted-foreground">
                  The majority has approved deletion. All league data — standings, predictions, chat, and settings — will be permanently removed.
                </p>
              </div>
            </div>

            <div className="mb-5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Type league name to confirm
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={leagueName}
                className="w-full bg-muted border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-destructive/60 transition-colors"
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                Type <span className="font-mono font-semibold text-foreground">{leagueName}</span> exactly
              </p>
            </div>

            <div className="flex gap-3">
              <button onClick={onCancel} className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors">
                Cancel
              </button>
              <button
                onClick={handleFinalDelete}
                disabled={submitting || confirmText !== leagueName}
                className="flex-1 py-3 rounded-xl bg-destructive text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submitting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Delete Forever
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
