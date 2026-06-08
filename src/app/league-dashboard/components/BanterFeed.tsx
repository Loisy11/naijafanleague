'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MessageSquare, Send, Clock, Flame, Star, X, Lock, Timer, ChevronDown, ChevronUp, Users, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';
import { getBanterCount, incrementBanterCount, FREE_BANTER_LIMIT, FAN_PASS_PRICE, BANTER_UNLOCK_PRICE, getSession, setFanPass } from '@/lib/leagueSession';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const MAX_CHARS = 120;
const COOLDOWN_SECONDS = 15;

interface BanterComment {
  id: string;
  player_id: string;
  match_id: string;
  league_id: string;
  content: string;
  created_at: string;
  matchday: number;
  player_name?: string;
  player_flag?: string;
  player_country?: string;
}

interface MatchOption {
  id: string;
  label: string;
  matchday: number;
}

interface BanterFeedProps {
  leagueId: string;
  currentPlayerId?: string;
  currentPlayerName?: string;
  matchday?: number;
  isCreator?: boolean;
}

const MOCK_COMMENTS: BanterComment[] = [
  {
    id: 'bc-001', player_id: 'pl-001', match_id: 'match-001', league_id: 'league-001',
    content: 'Brazil go win this one easy easy 🇧🇷🔥 Vinicius is on fire!',
    created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(), matchday: 1,
    player_name: 'Chukwuemeka O.', player_flag: '🇧🇷', player_country: 'Brazil',
  },
  {
    id: 'bc-002', player_id: 'pl-002', match_id: 'match-001', league_id: 'league-001',
    content: 'France dey always disappoint when it matters most 😂 watch and see',
    created_at: new Date(Date.now() - 1000 * 60 * 10).toISOString(), matchday: 1,
    player_name: 'Adaeze Nwosu', player_flag: '🇫🇷', player_country: 'France',
  },
  {
    id: 'bc-003', player_id: 'pl-003', match_id: 'match-002', league_id: 'league-001',
    content: 'Argentina with Messi is different level abeg. 2-0 minimum 🏆',
    created_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(), matchday: 2,
    player_name: 'Tunde Bakare', player_flag: '🇦🇷', player_country: 'Argentina',
  },
  {
    id: 'bc-004', player_id: 'pl-004', match_id: 'match-002', league_id: 'league-001',
    content: 'England will bottle it as usual 😭 penalty shootout incoming',
    created_at: new Date(Date.now() - 1000 * 60 * 2).toISOString(), matchday: 2,
    player_name: 'Ngozi Okafor', player_flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', player_country: 'England',
  },
];

const MOCK_MATCHES: MatchOption[] = [
  { id: 'match-001', label: '🇧🇷 Brazil vs France 🇫🇷', matchday: 1 },
  { id: 'match-002', label: '🇦🇷 Argentina vs England 🏴󠁧󠁢󠁥󠁮󠁧󠁿', matchday: 2 },
  { id: 'match-003', label: '🇩🇪 Germany vs Spain 🇪🇸', matchday: 2 },
];

function formatTimeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = Math.floor((now - then) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// Count messages per player in a list
function getPlayerMessageCounts(comments: BanterComment[]): Record<string, number> {
  return comments.reduce((acc, c) => {
    acc[c.player_id] = (acc[c.player_id] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
}

// Returns true when leagueId is a local/mock ID (not a real Supabase UUID)
function isMockLeagueId(id: string): boolean {
  // Real UUIDs match xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return !uuidRegex.test(id);
}

// ─── Paystack inline loader ───────────────────────────────────────────────────

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    PaystackPop?: any;
  }
}

function usePaystackScript() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.PaystackPop) { setLoaded(true); return; }
    const script = document.createElement('script');
    script.src = 'https://js.paystack.co/v1/inline.js';
    script.async = true;
    script.onload = () => setLoaded(true);
    document.body.appendChild(script);
  }, []);
  return loaded;
}

interface FanPassUpgradePromptProps {
  leagueId: string;
  currentPlayerId?: string;
  onClose: () => void;
  onUnlocked: () => void;
}

function FanPassUpgradePrompt({ leagueId, currentPlayerId, onClose, onUnlocked }: FanPassUpgradePromptProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [selectedOption, setSelectedOption] = useState<'banter-unlock' | 'fan-pass' | null>(null);
  const [status, setStatus] = useState<'idle' | 'processing' | 'verifying' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const paystackLoaded = usePaystackScript();

  const handlePay = useCallback((upgradeType: 'banter-unlock' | 'fan-pass') => {
    if (!email.trim() || !name.trim()) {
      setErrorMsg('Please enter your name and email to continue.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!paystackLoaded || !window.PaystackPop) {
      setErrorMsg('Payment gateway loading. Try again in a moment.');
      return;
    }
    setErrorMsg('');
    const price = upgradeType === 'fan-pass' ? FAN_PASS_PRICE : BANTER_UNLOCK_PRICE;
    const ts = Date.now();
    const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
    const ref = `NFL-${upgradeType.toUpperCase()}-${ts}-${rand}`;
    setStatus('processing');

    const handler = window.PaystackPop.setup({
      key: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '',
      email: email.trim(),
      amount: price * 100,
      currency: 'NGN',
      ref,
      metadata: {
        custom_fields: [
          { display_name: 'Player Name', variable_name: 'player_name', value: name.trim() },
          { display_name: 'Upgrade Type', variable_name: 'upgrade_type', value: upgradeType },
          { display_name: 'League ID', variable_name: 'league_id', value: leagueId },
          { display_name: 'Player ID', variable_name: 'player_id', value: currentPlayerId ?? '' },
        ],
      },
      onSuccess: async (transaction: { reference: string }) => {
        setStatus('verifying');
        const txRef = transaction.reference || ref;

        // Fire-and-forget verify — the success page polls Supabase independently.
        // We do NOT await or check the response here; navigation happens immediately
        // so the user always reaches the success screen.
        fetch('/api/paystack/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reference: txRef,
            upgradeType,
            leagueId,
            playerId: currentPlayerId,
          }),
        }).catch(() => {
          // Ignore — success page fallback polling will handle it
        });

        // Update localStorage for immediate UI feedback
        if (upgradeType === 'fan-pass') {
          setFanPass(true);
        }

        // Navigate immediately — success page will poll Supabase for confirmation
        const params = new URLSearchParams({
          reference: txRef,
          type: upgradeType,
          leagueId,
          returnTo: 'league-dashboard',
        });
        router.push('/payment/success?' + params.toString());
      },
      onCancel: () => {
        setStatus('idle');
      },
    });
    handler.openIframe();
  }, [email, name, paystackLoaded, leagueId, currentPlayerId, router]);

  const isLoading = status === 'processing' || status === 'verifying';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <div className="flex items-start justify-between mb-4">
          <div className="w-10 h-10 rounded-xl bg-orange-500/15 flex items-center justify-center flex-shrink-0">
            <Lock size={18} className="text-orange-400" />
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>

        <h3 className="font-display text-lg font-bold text-foreground uppercase mb-1">Banter Limit Reached</h3>
        <p className="text-sm text-secondary-foreground mb-4">
          You've used your {FREE_BANTER_LIMIT} free banter messages for this matchday. Choose an upgrade to keep going!
        </p>

        {/* Contact fields */}
        <div className="space-y-2.5 mb-4">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email for receipt"
            className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 transition-all"
          />
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-xl p-3 mb-4">
            <AlertCircle size={14} className="text-destructive flex-shrink-0 mt-0.5" />
            <p className="text-xs text-foreground">{errorMsg}</p>
          </div>
        )}

        <div className="space-y-3 mb-5">
          <button
            onClick={() => { setSelectedOption('banter-unlock'); handlePay('banter-unlock'); }}
            disabled={isLoading}
            className="w-full flex items-center justify-between bg-muted/60 border border-border rounded-xl px-4 py-3.5 hover:border-primary/40 transition-colors group disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <div className="text-left">
              <div className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                {isLoading && selectedOption === 'banter-unlock' ? (
                  <div className="w-3.5 h-3.5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                ) : null}
                Unlock this league
              </div>
              <div className="text-xs text-muted-foreground">Unlimited messages in this league only</div>
            </div>
            <div className="text-right flex-shrink-0 ml-3">
              <div className="font-display text-lg font-bold text-primary">₦{BANTER_UNLOCK_PRICE.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">one-time</div>
            </div>
          </button>

          <button
            onClick={() => { setSelectedOption('fan-pass'); handlePay('fan-pass'); }}
            disabled={isLoading}
            className="w-full flex items-center justify-between gradient-gold rounded-xl px-4 py-3.5 hover:opacity-90 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <div className="text-left">
              <div className="flex items-center gap-1.5 font-bold text-accent-foreground text-sm mb-0.5">
                {isLoading && selectedOption === 'fan-pass' ? (
                  <div className="w-3.5 h-3.5 border-2 border-accent-foreground border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Star size={13} fill="currentColor" />
                )}
                Fan Pass
              </div>
              <div className="text-xs text-accent-foreground/80">Unlimited messages across ALL leagues</div>
            </div>
            <div className="text-right flex-shrink-0 ml-3">
              <div className="font-display text-lg font-bold text-accent-foreground">₦{FAN_PASS_PRICE.toLocaleString()}</div>
              <div className="text-xs text-accent-foreground/80">one-time</div>
            </div>
          </button>
        </div>

        <button
          onClick={onClose}
          disabled={isLoading}
          className="w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
        >
          Maybe later
        </button>
      </div>
    </div>
  );
}

interface MatchdayGroupProps {
  matchday: number;
  comments: BanterComment[];
  currentPlayerId?: string;
  timeNow: number;
  playerCounts: Record<string, number>;
  defaultExpanded?: boolean;
}

function MatchdayGroup({ matchday, comments, currentPlayerId, timeNow, playerCounts, defaultExpanded = true }: MatchdayGroupProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const uniquePlayers = new Set(comments.map((c) => c.player_id)).size;

  return (
    <div className="border-b border-border last:border-b-0">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-muted/20 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-primary uppercase tracking-wide">Matchday {matchday}</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <MessageSquare size={10} />
            {comments.length} comments
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Users size={10} />
            {uniquePlayers} players
          </span>
        </div>
        {expanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="divide-y divide-border/50">
          {comments.map((comment) => (
            <div
              key={comment.id}
              className={`px-4 py-3 hover:bg-muted/20 transition-colors ${
                comment.player_id === currentPlayerId ? 'bg-primary/5 border-l-2 border-l-primary' : ''
              }`}
            >
              <div className="flex items-start gap-2.5">
                <span className="text-lg flex-shrink-0 mt-0.5">{comment.player_flag || '🏳️'}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className={`text-xs font-semibold ${comment.player_id === currentPlayerId ? 'text-primary' : 'text-foreground'}`}>
                      {comment.player_name || 'Unknown'}
                      {comment.player_id === currentPlayerId && (
                        <span className="ml-1.5 text-xs bg-primary/15 text-primary px-1.5 py-0.5 rounded-full font-medium">You</span>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">{comment.player_country}</span>
                    {/* Message count badge for this player in this matchday */}
                    {playerCounts[comment.player_id] > 1 && (
                      <span className="text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">
                        {playerCounts[comment.player_id]} msgs
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-xs text-muted-foreground ml-auto">
                      <Clock size={10} />
                      {timeNow > 0 ? formatTimeAgo(comment.created_at) : '...'}
                    </span>
                  </div>
                  <p className="text-sm text-foreground leading-relaxed">{comment.content}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BanterFeed({ leagueId, currentPlayerId, currentPlayerName, matchday = 1, isCreator = false }: BanterFeedProps) {
  const [comments, setComments] = useState<BanterComment[]>(MOCK_COMMENTS);
  const [selectedMatch, setSelectedMatch] = useState<string>(MOCK_MATCHES[0].id);
  const [inputText, setInputText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState<MatchOption[]>(MOCK_MATCHES);
  const [timeNow, setTimeNow] = useState(0);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [banterCount, setBanterCount] = useState(0);
  const [hasUnlimited, setHasUnlimited] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();
  const router = useRouter();

  const cooldownKey = `nfl_banter_cooldown_${leagueId}_${selectedMatch}`;

  const startCooldown = useCallback(() => {
    if (typeof window === 'undefined') return;
    const expiresAt = Date.now() + COOLDOWN_SECONDS * 1000;
    sessionStorage.setItem(cooldownKey, String(expiresAt));
    setCooldownRemaining(COOLDOWN_SECONDS);

    if (cooldownRef.current) clearInterval(cooldownRef.current);
    cooldownRef.current = setInterval(() => {
      const remaining = Math.ceil((Number(sessionStorage.getItem(cooldownKey) ?? 0) - Date.now()) / 1000);
      if (remaining <= 0) {
        setCooldownRemaining(0);
        if (cooldownRef.current) clearInterval(cooldownRef.current);
        sessionStorage.removeItem(cooldownKey);
      } else {
        setCooldownRemaining(remaining);
      }
    }, 500);
  }, [cooldownKey]);

  // Restore cooldown on mount / match change
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const expiresAt = Number(sessionStorage.getItem(cooldownKey) ?? 0);
    const remaining = Math.ceil((expiresAt - Date.now()) / 1000);
    if (remaining > 0) {
      setCooldownRemaining(remaining);
      cooldownRef.current = setInterval(() => {
        const r = Math.ceil((Number(sessionStorage.getItem(cooldownKey) ?? 0) - Date.now()) / 1000);
        if (r <= 0) {
          setCooldownRemaining(0);
          if (cooldownRef.current) clearInterval(cooldownRef.current);
          sessionStorage.removeItem(cooldownKey);
        } else {
          setCooldownRemaining(r);
        }
      }, 500);
    } else {
      setCooldownRemaining(0);
    }
    return () => { if (cooldownRef.current) clearInterval(cooldownRef.current); };
  }, [cooldownKey]);

  useEffect(() => {
    setTimeNow(Date.now());
    const interval = setInterval(() => setTimeNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  // Update banter count whenever selected match changes — count is per matchday
  useEffect(() => {
    const count = getBanterCount(leagueId, selectedMatch);
    setBanterCount(count);
    const session = getSession(leagueId);
    setHasUnlimited(session?.hasFanPass || session?.hasUnlimitedMessages || false);
  }, [leagueId, selectedMatch]);

  const handleUnlocked = useCallback(() => {
    setHasUnlimited(true);
    setBanterCount(0);
  }, []);

  useEffect(() => {
    if (!leagueId || isMockLeagueId(leagueId)) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const { data: matchData } = await supabase
          .from('matches')
          .select('id, match_number, team_a:countries!matches_team_a_id_fkey(name, flag_emoji), team_b:countries!matches_team_b_id_fkey(name, flag_emoji), kickoff_time')
          .order('kickoff_time', { ascending: false })
          .limit(20);

        if (matchData && matchData.length > 0) {
          // Group matches by matchday (approximate by date)
          const formattedMatches: MatchOption[] = matchData.map((m: any, idx: number) => ({
            id: m.id,
            label: `${m.team_a?.flag_emoji || ''} ${m.team_a?.name || ''} vs ${m.team_b?.name || ''} ${m.team_b?.flag_emoji || ''}`,
            matchday: Math.floor(idx / 4) + 1,
          }));
          setMatches(formattedMatches);
          setSelectedMatch(formattedMatches[0].id);
        }

        // Fetch ALL comments for this league (grouped by matchday in UI)
        const { data: commentData } = await supabase
          .from('banter_comments')
          .select('*, players(display_name, countries(flag_emoji, name))')
          .eq('league_id', leagueId)
          .order('created_at', { ascending: false })
          .limit(100);

        if (commentData) {
          const formatted: BanterComment[] = commentData.map((c: any) => ({
            id: c.id, player_id: c.player_id, match_id: c.match_id, league_id: c.league_id,
            content: c.content, created_at: c.created_at, matchday: c.matchday ?? 1,
            player_name: c.players?.display_name,
            player_flag: c.players?.countries?.flag_emoji,
            player_country: c.players?.countries?.name,
          }));
          setComments(formatted);
        }
      } catch {
        // fall back to mock
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    const channel = supabase
      .channel(`banter_${leagueId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'banter_comments', filter: `league_id=eq.${leagueId}` },
        async (payload) => {
          const newComment = payload.new as any;
          const { data: playerData } = await supabase
            .from('players')
            .select('display_name, countries(flag_emoji, name)')
            .eq('id', newComment.player_id)
            .single();
          setComments((prev) => [{
            ...newComment,
            matchday: newComment.matchday ?? 1,
            player_name: (playerData as any)?.display_name,
            player_flag: (playerData as any)?.countries?.flag_emoji,
            player_country: (playerData as any)?.countries?.name,
          }, ...prev]);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [leagueId]);

  // Get current matchday for selected match
  const selectedMatchObj = matches.find((m) => m.id === selectedMatch);
  const currentMatchday = selectedMatchObj?.matchday ?? matchday;

  // Filter comments for selected match
  const filteredComments = comments.filter((c) => c.match_id === selectedMatch);

  // Group ALL comments by matchday for the feed view
  const commentsByMatchday = comments.reduce((acc, c) => {
    const md = c.matchday ?? 1;
    if (!acc[md]) acc[md] = [];
    acc[md].push(c);
    return acc;
  }, {} as Record<number, BanterComment[]>);

  const sortedMatchdays = Object.keys(commentsByMatchday)
    .map(Number)
    .sort((a, b) => b - a); // newest matchday first

  // Limit is per matchday: 5 messages per matchday
  const matchdayBanterCount = getBanterCount(leagueId, `matchday_${currentMatchday}`);
  const isAtLimit = !hasUnlimited && banterCount >= FREE_BANTER_LIMIT;

  const handleSubmit = async () => {
    const trimmed = inputText.trim();
    if (!trimmed || trimmed.length > MAX_CHARS) return;
    if (!currentPlayerId) {
      toast.error('Join the league to post banter!');
      return;
    }
    if (isAtLimit) {
      setShowLimitModal(true);
      return;
    }
    if (cooldownRemaining > 0) {
      toast.error(`Please wait ${cooldownRemaining}s before posting again.`);
      return;
    }

    setSubmitting(true);
    try {
      if (isMockLeagueId(leagueId)) {
        const newComment: BanterComment = {
          id: `bc-${Date.now()}`, player_id: currentPlayerId, match_id: selectedMatch,
          league_id: leagueId, content: trimmed, created_at: new Date().toISOString(),
          matchday: currentMatchday,
          player_name: currentPlayerName || 'You', player_flag: '🏳️', player_country: 'Unknown',
        };
        setComments((prev) => [newComment, ...prev]);
        setInputText('');
        incrementBanterCount(leagueId, selectedMatch);
        setBanterCount((c) => c + 1);
        startCooldown();
        toast.success('Banter posted! 🔥');
        return;
      }

      const { error } = await supabase.from('banter_comments').insert({
        player_id: currentPlayerId,
        match_id: selectedMatch,
        league_id: leagueId,
        content: trimmed,
        matchday: currentMatchday,
      });

      if (error) {
        if (error.code === '42501' || error.message?.toLowerCase().includes('policy')) {
          setBanterCount(FREE_BANTER_LIMIT);
          setShowLimitModal(true);
        } else if (error.code === '23505') {
          // Unique constraint — shouldn't happen after migration fix, but handle gracefully
          toast.error('You already posted this exact message. Try something different!');
        } else {
          toast.error(`Could not post banter: ${error.message}`);
        }
        return;
      }

      setInputText('');
      incrementBanterCount(leagueId, selectedMatch);
      setBanterCount((c) => c + 1);
      startCooldown();
      toast.success('Banter posted! 🔥');
    } catch (err: any) {
      toast.error('Could not post banter. Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const charsLeft = MAX_CHARS - inputText.length;
  const isCoolingDown = cooldownRemaining > 0 && !hasUnlimited;
  const totalComments = comments.length;

  return (
    <>
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame size={14} className="text-orange-400" />
            <span className="text-sm font-semibold text-foreground">Banter Feed</span>
            {!hasUnlimited && (
              <span className="text-xs text-muted-foreground">
                · {Math.max(0, FREE_BANTER_LIMIT - banterCount)}/{FREE_BANTER_LIMIT} left
              </span>
            )}
            {hasUnlimited && (
              <span className="flex items-center gap-1 text-xs text-accent font-semibold">
                <Star size={10} fill="currentColor" /> Unlimited
              </span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">{totalComments} total comments</span>
        </div>

        {/* Match selector */}
        <div className="px-4 pt-3 pb-2 border-b border-border">
          <p className="text-xs text-muted-foreground mb-2 font-medium">Post banter for match:</p>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {matches.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedMatch(m.id)}
                className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-full font-medium transition-all ${
                  selectedMatch === m.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Input area */}
        <div className="px-4 py-3 border-b border-border bg-muted/20">
          {isAtLimit ? (
            <div className="flex items-center justify-between gap-3 py-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Lock size={13} className="text-orange-400" />
                <span>{FREE_BANTER_LIMIT} message limit reached for this matchday.</span>
              </div>
              <button
                onClick={() => setShowLimitModal(true)}
                className="flex-shrink-0 text-xs font-bold text-accent hover:text-accent/80 transition-colors whitespace-nowrap"
              >
                Get Fan Pass →
              </button>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value.slice(0, MAX_CHARS))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit(); }
                  }}
                  placeholder={currentPlayerId ? 'Talk your talk... 🗣️' : 'Join the league to post banter'}
                  disabled={!currentPlayerId || submitting || isCoolingDown}
                  rows={2}
                  className="w-full bg-background border border-border rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <div className="flex items-center justify-between mt-1">
                  {isCoolingDown ? (
                    <span className="flex items-center gap-1 text-xs text-orange-400 font-medium">
                      <Timer size={11} />
                      Wait {cooldownRemaining}s before next post
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {!hasUnlimited && `${Math.max(0, FREE_BANTER_LIMIT - banterCount)} posts left this matchday`}
                    </span>
                  )}
                  <span className={`text-xs ${charsLeft <= 20 ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {charsLeft} chars left
                  </span>
                </div>
              </div>
              <button
                onClick={handleSubmit}
                disabled={!inputText.trim() || submitting || !currentPlayerId || charsLeft < 0 || isCoolingDown}
                className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center hover:opacity-90 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed mb-6"
              >
                {submitting ? (
                  <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                ) : isCoolingDown ? (
                  <Timer size={15} />
                ) : (
                  <Send size={15} />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Fan Pass inline prompt when approaching limit */}
        {!hasUnlimited && banterCount >= FREE_BANTER_LIMIT - 1 && banterCount < FREE_BANTER_LIMIT && (
          <div className="px-4 py-2.5 bg-orange-500/8 border-b border-orange-500/20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-orange-400">
              <Flame size={12} />
              <span>1 banter left this matchday!</span>
            </div>
            <Link
              href="/payment?plan=fan-pass&returnTo=league-dashboard"
              className="text-xs font-bold text-accent hover:text-accent/80 transition-colors whitespace-nowrap"
            >
              Upgrade to Fan Pass →
            </Link>
          </div>
        )}

        {/* Comments list — grouped by matchday */}
        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">Loading banter feed...</div>
          ) : comments.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <MessageSquare size={24} className="text-muted-foreground mx-auto mb-2 opacity-40" />
              <p className="text-sm text-muted-foreground">No banter yet.</p>
              <p className="text-xs text-muted-foreground mt-0.5">Be the first to talk your talk! 🗣️</p>
            </div>
          ) : (
            sortedMatchdays.map((md) => {
              const mdComments = commentsByMatchday[md];
              const playerCounts = getPlayerMessageCounts(mdComments);
              return (
                <MatchdayGroup
                  key={md}
                  matchday={md}
                  comments={mdComments}
                  currentPlayerId={currentPlayerId}
                  timeNow={timeNow}
                  playerCounts={playerCounts}
                  defaultExpanded={md === Math.max(...sortedMatchdays)}
                />
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {showLimitModal && (
        <FanPassUpgradePrompt
          leagueId={leagueId}
          currentPlayerId={currentPlayerId}
          onClose={() => setShowLimitModal(false)}
          onUnlocked={handleUnlocked}
        />
      )}
    </>
  );
}
