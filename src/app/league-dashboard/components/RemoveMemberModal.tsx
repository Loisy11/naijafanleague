'use client';
import React, { useState, useEffect } from 'react';
import { UserMinus, X, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { fetchLeagueMembers, removeMember, LeagueMember, isMockLeagueId } from '@/lib/services/leagueManagementService';

interface RemoveMemberModalProps {
  leagueId: string;
  currentPlayerId: string;
  leagueName: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function RemoveMemberModal({
  leagueId,
  currentPlayerId,
  leagueName,
  onSuccess,
  onCancel,
}: RemoveMemberModalProps) {
  const [members, setMembers] = useState<LeagueMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<LeagueMember | null>(null);

  useEffect(() => {
    async function load() {
      if (isMockLeagueId(leagueId)) {
        setLoading(false);
        return;
      }
      try {
        const all = await fetchLeagueMembers(leagueId);
        // Exclude the current player (creator) from the list
        setMembers(all.filter((m) => m.id !== currentPlayerId));
      } catch {
        toast.error('Failed to load members');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [leagueId, currentPlayerId]);

  const handleRemove = async () => {
    if (!confirmTarget) return;
    setRemoving(confirmTarget.id);
    try {
      await removeMember(leagueId, confirmTarget.id);
      toast.success(`${confirmTarget.display_name} has been removed from the league`);
      setConfirmTarget(null);
      onSuccess();
    } catch {
      toast.error('Failed to remove member. Please try again.');
    } finally {
      setRemoving(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-destructive/15 flex items-center justify-center flex-shrink-0">
              <UserMinus size={18} className="text-destructive" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-foreground uppercase leading-tight">
                Remove Member
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">{leagueName}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Confirm step */}
        {confirmTarget ? (
          <div>
            <div className="flex items-start gap-2.5 bg-destructive/10 border border-destructive/30 rounded-xl p-3 mb-5">
              <AlertCircle size={15} className="text-destructive flex-shrink-0 mt-0.5" />
              <p className="text-sm text-foreground">
                Remove <span className="font-semibold">{confirmTarget.display_name}</span> from the league? They will lose their spot and all their predictions will remain but they won't be able to rejoin unless they use the join code.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmTarget(null)}
                disabled={!!removing}
                className="flex-1 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleRemove}
                disabled={!!removing}
                className="flex-1 py-3 rounded-xl bg-destructive text-white font-semibold text-sm hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {removing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <UserMinus size={14} />
                )}
                Remove
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-muted-foreground mb-4">
              Select a member to remove from the league.
            </p>

            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={22} className="animate-spin text-muted-foreground" />
              </div>
            ) : isMockLeagueId(leagueId) ? (
              <div className="flex items-start gap-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-2">
                <AlertCircle size={15} className="text-amber-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-foreground">
                  This league was created in demo mode and isn't stored in the database yet. Members can only be managed once the league is backed by a real account.
                </p>
              </div>
            ) : members.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">
                No other members in this league yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border hover:border-destructive/40 hover:bg-destructive/5 transition-all group"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {member.display_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member.total_points} pts
                      </p>
                    </div>
                    <button
                      onClick={() => setConfirmTarget(member)}
                      className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold text-destructive border border-destructive/30 px-3 py-1.5 rounded-lg hover:bg-destructive hover:text-white transition-all opacity-0 group-hover:opacity-100"
                    >
                      <UserMinus size={12} />
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={onCancel}
              className="w-full mt-4 py-3 rounded-xl border border-border text-foreground font-semibold text-sm hover:border-primary/40 transition-colors"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
