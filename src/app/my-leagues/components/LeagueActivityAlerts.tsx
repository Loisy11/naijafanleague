'use client';
import React, { useState, useEffect } from 'react';
import { Bell, Vote, UserPlus, UserMinus, Trash2, CheckCircle2, XCircle, Clock, Crown, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { getAllSessions } from '@/lib/leagueSession';

interface DeletionProposal {
  id: string;
  league_id: string;
  league_name: string;
  proposed_by_player_id: string;
  status: string;
  voting_deadline: string;
  created_at: string;
  approve_count: number;
  reject_count: number;
  total_members: number;
  player_vote?: 'approve' | 'reject' | null;
}

interface ActivityItem {
  id: string;
  league_id: string;
  league_name: string;
  activity_type: string;
  actor_name?: string;
  details: Record<string, any>;
  created_at: string;
}

interface LeagueInvitation {
  id: string;
  league_id: string;
  league_name: string;
  invited_player_name: string;
  invited_by_name?: string;
  status: string;
  created_at: string;
}

function formatTimeAgo(dateStr: string): string {
  const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function formatDeadline(isoStr: string): string {
  const diff = new Date(isoStr).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  if (h > 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}

function activityIcon(type: string) {
  switch (type) {
    case 'member_joined': return <UserPlus size={14} className="text-green-400" />;
    case 'member_left': return <UserMinus size={14} className="text-red-400" />;
    case 'ownership_transferred': return <Crown size={14} className="text-accent" />;
    case 'deletion_proposed': return <Trash2 size={14} className="text-destructive" />;
    case 'vote_cast': return <Vote size={14} className="text-blue-400" />;
    default: return <Bell size={14} className="text-muted-foreground" />;
  }
}

function activityLabel(item: ActivityItem): string {
  switch (item.activity_type) {
    case 'member_joined': return `${item.actor_name || 'Someone'} joined ${item.league_name}`;
    case 'member_left': return `${item.actor_name || 'Someone'} left ${item.league_name}`;
    case 'ownership_transferred': return `Ownership of ${item.league_name} transferred to ${item.details?.new_owner || 'new member'}`;
    case 'deletion_proposed': return `${item.actor_name || 'Owner'} proposed deleting ${item.league_name}`;
    case 'vote_cast': return `${item.actor_name || 'A member'} voted on deletion of ${item.league_name}`;
    default: return `Activity in ${item.league_name}`;
  }
}

export default function LeagueActivityAlerts() {
  const [proposals, setProposals] = useState<DeletionProposal[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [invitations, setInvitations] = useState<LeagueInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const supabase = createClient();

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const isRealUuid = (id: string) => uuidRegex.test(id);

  const leagueIds = getAllSessions().map((s) => s.leagueId).filter(isRealUuid);
  const playerIds = getAllSessions().map((s) => s.playerId).filter(isRealUuid);

  useEffect(() => {
    if (leagueIds.length === 0) {
      setLoading(false);
      return;
    }
    fetchAll();
  }, []);

  async function fetchAll() {
    setLoading(true);
    try {
      // Fetch deletion proposals for all user leagues
      const { data: proposalData } = await supabase
        .from('deletion_proposals')
        .select('*, leagues(name)')
        .in('league_id', leagueIds)
        .eq('status', 'pending');

      if (proposalData) {
        const enriched: DeletionProposal[] = await Promise.all(
          proposalData.map(async (p: any) => {
            const { data: votes } = await supabase
              .from('deletion_votes')
              .select('vote, player_id')
              .eq('proposal_id', p.id);

            const { count: memberCount } = await supabase
              .from('players')
              .select('id', { count: 'exact', head: true })
              .eq('league_id', p.league_id);

            const approveCount = votes?.filter((v: any) => v.vote === 'approve').length ?? 0;
            const rejectCount = votes?.filter((v: any) => v.vote === 'reject').length ?? 0;
            const myVote = votes?.find((v: any) => playerIds.includes(v.player_id))?.vote ?? null;

            return {
              id: p.id,
              league_id: p.league_id,
              league_name: p.leagues?.name ?? 'Unknown League',
              proposed_by_player_id: p.proposed_by_player_id,
              status: p.status,
              voting_deadline: p.voting_deadline,
              created_at: p.created_at,
              approve_count: approveCount,
              reject_count: rejectCount,
              total_members: memberCount ?? 0,
              player_vote: myVote as 'approve' | 'reject' | null,
            };
          })
        );
        setProposals(enriched);
      }

      // Fetch recent activity log
      const { data: activityData } = await supabase
        .from('league_activity_log')
        .select('*, leagues(name)')
        .in('league_id', leagueIds)
        .order('created_at', { ascending: false })
        .limit(20);

      if (activityData) {
        setActivities(
          activityData.map((a: any) => ({
            id: a.id,
            league_id: a.league_id,
            league_name: a.leagues?.name ?? 'Unknown League',
            activity_type: a.activity_type,
            actor_name: a.actor_name,
            details: a.details ?? {},
            created_at: a.created_at,
          }))
        );
      }

      // Fetch pending invitations for current player names
      const playerNames = getAllSessions().map((s) => s.playerName);
      if (playerNames.length > 0) {
        const { data: inviteData } = await supabase
          .from('league_invitations')
          .select('*, leagues(name), players(display_name)')
          .in('league_id', leagueIds)
          .in('invited_player_name', playerNames)
          .eq('status', 'pending');

        if (inviteData) {
          setInvitations(
            inviteData.map((inv: any) => ({
              id: inv.id,
              league_id: inv.league_id,
              league_name: inv.leagues?.name ?? 'Unknown League',
              invited_player_name: inv.invited_player_name,
              invited_by_name: inv.players?.display_name,
              status: inv.status,
              created_at: inv.created_at,
            }))
          );
        }
      }
    } catch {
      // silently fail — alerts are non-critical
    } finally {
      setLoading(false);
    }
  }

  async function handleVote(proposalId: string, vote: 'approve' | 'reject') {
    const session = getAllSessions().find((s) => proposals.find((p) => p.id === proposalId && p.league_id === s.leagueId));
    if (!session) return;

    setVotingId(proposalId);
    try {
      const { error } = await supabase
        .from('deletion_votes')
        .insert({ proposal_id: proposalId, player_id: session.playerId, vote });

      if (error) {
        if (error.code === '23505') {
          toast.error('You have already voted on this proposal.');
        } else {
          toast.error('Could not cast vote. Try again.');
        }
        return;
      }

      toast.success(vote === 'approve' ? 'Vote cast: Approve deletion' : 'Vote cast: Reject deletion');
      setProposals((prev) =>
        prev.map((p) =>
          p.id === proposalId
            ? {
                ...p,
                approve_count: vote === 'approve' ? p.approve_count + 1 : p.approve_count,
                reject_count: vote === 'reject' ? p.reject_count + 1 : p.reject_count,
                player_vote: vote,
              }
            : p
        )
      );
    } catch {
      toast.error('Could not cast vote.');
    } finally {
      setVotingId(null);
    }
  }

  async function handleInviteResponse(inviteId: string, accept: boolean) {
    setRespondingId(inviteId);
    try {
      const { error } = await supabase
        .from('league_invitations')
        .update({ status: accept ? 'accepted' : 'declined', responded_at: new Date().toISOString() })
        .eq('id', inviteId);

      if (error) {
        toast.error('Could not respond to invitation.');
        return;
      }

      toast.success(accept ? 'Invitation accepted!' : 'Invitation declined.');
      setInvitations((prev) => prev.filter((inv) => inv.id !== inviteId));
    } catch {
      toast.error('Could not respond to invitation.');
    } finally {
      setRespondingId(null);
    }
  }

  const totalAlerts = proposals.length + invitations.length;
  const hasContent = totalAlerts > 0 || activities.length > 0;

  if (!hasContent && !loading) return null;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden mb-6">
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/20 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
            <Bell size={15} className="text-primary" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground text-sm">League Activity</span>
              {totalAlerts > 0 && (
                <span className="text-xs bg-destructive text-white px-2 py-0.5 rounded-full font-bold">
                  {totalAlerts} action{totalAlerts !== 1 ? 's' : ''} needed
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Alerts, votes, and invitations</p>
          </div>
        </div>
        {expanded ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="border-t border-border">
          {loading ? (
            <div className="px-5 py-6 text-center text-sm text-muted-foreground">Loading activity...</div>
          ) : (
            <>
              {/* Deletion Proposals — require voting */}
              {proposals.length > 0 && (
                <div className="px-5 py-4 border-b border-border">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">Deletion Votes</p>
                  <div className="space-y-3">
                    {proposals.map((proposal) => {
                      const deadline = formatDeadline(proposal.voting_deadline);
                      const isExpired = new Date(proposal.voting_deadline).getTime() < Date.now();
                      const majority = Math.floor(proposal.total_members / 2) + 1;
                      const approvePercent = proposal.total_members > 0
                        ? Math.round((proposal.approve_count / proposal.total_members) * 100)
                        : 0;

                      return (
                        <div key={proposal.id} className="bg-destructive/5 border border-destructive/20 rounded-xl p-4">
                          <div className="flex items-start gap-2.5 mb-3">
                            <div className="w-8 h-8 rounded-lg bg-destructive/15 flex items-center justify-center flex-shrink-0">
                              <Trash2 size={14} className="text-destructive" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-foreground">
                                Deletion proposed for <span className="text-destructive">{proposal.league_name}</span>
                              </p>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Clock size={10} />
                                  {isExpired ? 'Voting ended' : deadline}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  · Needs {majority} votes to pass
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Vote tally */}
                          <div className="mb-3">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-green-400 font-medium">Approve: {proposal.approve_count}</span>
                              <span className="text-red-400 font-medium">Reject: {proposal.reject_count}</span>
                            </div>
                            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-green-500 rounded-full transition-all"
                                style={{ width: `${approvePercent}%` }}
                              />
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {proposal.approve_count + proposal.reject_count} of {proposal.total_members} members voted
                            </p>
                          </div>

                          {/* Action buttons */}
                          {proposal.player_vote ? (
                            <div className={`flex items-center gap-2 text-xs font-medium py-2 px-3 rounded-lg ${
                              proposal.player_vote === 'approve' ?'bg-green-500/10 text-green-400' :'bg-red-500/10 text-red-400'
                            }`}>
                              <CheckCircle2 size={13} />
                              You voted: {proposal.player_vote === 'approve' ? 'Approve deletion' : 'Reject deletion'}
                            </div>
                          ) : isExpired ? (
                            <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                              <AlertTriangle size={13} />
                              Voting period has ended
                            </div>
                          ) : (
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleVote(proposal.id, 'approve')}
                                disabled={votingId === proposal.id}
                                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-green-500/15 text-green-400 text-xs font-semibold hover:bg-green-500/25 transition-colors disabled:opacity-50"
                              >
                                <CheckCircle2 size={13} />
                                Approve
                              </button>
                              <button
                                onClick={() => handleVote(proposal.id, 'reject')}
                                disabled={votingId === proposal.id}
                                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500/15 text-red-400 text-xs font-semibold hover:bg-red-500/25 transition-colors disabled:opacity-50"
                              >
                                <XCircle size={13} />
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* League Invitations */}
              {invitations.length > 0 && (
                <div className="px-5 py-4 border-b border-border">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">League Invitations</p>
                  <div className="space-y-3">
                    {invitations.map((inv) => (
                      <div key={inv.id} className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                        <div className="flex items-start gap-2.5 mb-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center flex-shrink-0">
                            <UserPlus size={14} className="text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              Invited to join <span className="text-primary">{inv.league_name}</span>
                            </p>
                            {inv.invited_by_name && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                Invited by {inv.invited_by_name} · {formatTimeAgo(inv.created_at)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleInviteResponse(inv.id, true)}
                            disabled={respondingId === inv.id}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                          >
                            <CheckCircle2 size={13} />
                            Accept
                          </button>
                          <button
                            onClick={() => handleInviteResponse(inv.id, false)}
                            disabled={respondingId === inv.id}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-muted text-muted-foreground text-xs font-semibold hover:text-foreground transition-colors disabled:opacity-50"
                          >
                            <XCircle size={13} />
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Activity Log */}
              {activities.length > 0 && (
                <div className="px-5 py-4">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide mb-3">Recent Activity</p>
                  <div className="space-y-2">
                    {activities.slice(0, 8).map((item) => (
                      <div key={item.id} className="flex items-start gap-2.5 py-1.5">
                        <div className="w-6 h-6 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 mt-0.5">
                          {activityIcon(item.activity_type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-foreground leading-relaxed">{activityLabel(item)}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{formatTimeAgo(item.created_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty state */}
              {proposals.length === 0 && invitations.length === 0 && activities.length === 0 && (
                <div className="px-5 py-6 text-center">
                  <Bell size={20} className="text-muted-foreground mx-auto mb-2 opacity-40" />
                  <p className="text-sm text-muted-foreground">No recent activity</p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
