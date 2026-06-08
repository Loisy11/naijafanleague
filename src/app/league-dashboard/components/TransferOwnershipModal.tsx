'use client';
import React, { useState, useEffect } from 'react';
import { X, Crown, Check, AlertCircle, Loader2, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { fetchLeagueMembers, transferOwnership, isMockLeagueId, LeagueMember } from '@/lib/services/leagueManagementService';
import { saveSession, getSession } from '@/lib/leagueSession';

interface TransferOwnershipModalProps {
  leagueId: string;
  currentPlayerId: string;
  leagueName: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function TransferOwnershipModal({
  leagueId,
  currentPlayerId,
  leagueName,
  onSuccess,
  onCancel,
}: TransferOwnershipModalProps) {
  const [members, setMembers] = useState<LeagueMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState<LeagueMember | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [transferring, setTransferring] = useState(false);

  useEffect(() => {
    if (isMockLeagueId(leagueId)) {
      setLoading(false);
      return;
    }
    fetchLeagueMembers(leagueId)
      .then((all) => setMembers(all.filter((m) => m.id !== currentPlayerId)))
      .catch(() => toast.error('Failed to load members'))
      .finally(() => setLoading(false));
  }, [leagueId, currentPlayerId]);

  const handleSelectMember = (member: LeagueMember) => {
    setSelectedMember(member);
    setConfirming(true);
  };

  const handleConfirmTransfer = async () => {
    if (!selectedMember) return;
    setTransferring(true);
    try {
      await transferOwnership(leagueId, selectedMember.id);
      // Update local session: current player is no longer creator
      const session = getSession(leagueId);
      if (session) {
        saveSession({ ...session, isCreator: false });
      }
      toast.success(`Ownership transferred to ${selectedMember.display_name}`);
      onSuccess();
    } catch {
      toast.error('Failed to transfer ownership. Please try again.');
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between mb-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent/15 flex items-center justify-center flex-shrink-0">
              <Crown size={18} className="text-accent" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-foreground uppercase leading-tight">
                Transfer Ownership
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">{leagueName}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors flex-shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {!confirming ? (
          <>
            <p className="text-sm text-muted-foreground mb-4 flex-shrink-0">
              Select a member to become the new league owner. They will immediately receive all owner privileges.
            </p>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={24} className="animate-spin text-muted-foreground" />
              </div>
            ) : isMockLeagueId(leagueId) ? (
              <div className="flex items-start gap-2.5 bg-muted/60 border border-border rounded-xl p-3">
                <AlertCircle size={15} className="text-muted-foreground flex-shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  This is a demo league. Join or create a real league to transfer ownership.
                </p>
              </div>
            ) : members.length === 0 ? (
              <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3">
                <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  There are no other members in this league to transfer ownership to.
                </p>
              </div>
            ) : (
              <div className="overflow-y-auto flex-1 space-y-2 pr-1">
                {members.map((member) => (
                  <button
                    key={member.id}
                    onClick={() => handleSelectMember(member)}
                    className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-border hover:border-primary/40 hover:bg-muted/50 transition-all text-left group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-sm font-bold text-primary">
                          {member.display_name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{member.display_name}</p>
                        <p className="text-xs text-muted-foreground">{member.total_points} pts</p>
                      </div>
                    </div>
                    <ChevronRight size={14} className="text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={onCancel}
              className="mt-4 w-full py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors flex-shrink-0"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-5">
              <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">
                You are about to transfer ownership to{' '}
                <span className="font-bold">{selectedMember?.display_name}</span>. You will become a regular member and lose all owner privileges.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setConfirming(false); setSelectedMember(null); }}
                disabled={transferring}
                className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors disabled:opacity-50"
              >
                Back
              </button>
              <button
                onClick={handleConfirmTransfer}
                disabled={transferring}
                className="flex-1 py-3 rounded-xl bg-accent text-accent-foreground font-semibold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {transferring ? (
                  <><Loader2 size={14} className="animate-spin" /> Transferring...</>
                ) : (
                  <><Check size={14} /> Confirm Transfer</>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
