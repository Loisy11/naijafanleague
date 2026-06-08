'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Globe, CheckCircle, X, Trophy, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';


interface SoloSession {
  soloId: string;
  displayName: string;
}

interface Match {
  id: string;
  teamA: string;
  teamAFlag: string;
  teamB: string;
  teamBFlag: string;
  kickoff: string;
  kickoffRaw: string;
  matchday: number;
  isLocked: boolean;
  resultA: number | null;
  resultB: number | null;
}

function formatKickoff(isoString: string): string {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const todayStr = now.toDateString();
    const tomorrowStr = new Date(now.getTime() + 86400000).toDateString();
    const timeStr = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) + ' WAT';
    if (date.toDateString() === todayStr) return `Today, ${timeStr}`;
    if (date.toDateString() === tomorrowStr) return `Tomorrow, ${timeStr}`;
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + timeStr;
  } catch { return isoString; }
}

const MOCK_MATCHES: Match[] = [
  { id: 'm1', teamA: 'Nigeria', teamAFlag: '🇳🇬', teamB: 'Brazil', teamBFlag: '🇧🇷', kickoff: 'Today, 18:00 WAT', kickoffRaw: new Date(Date.now() + 3600000).toISOString(), matchday: 1, isLocked: false, resultA: null, resultB: null },
  { id: 'm2', teamA: 'France', teamAFlag: '🇫🇷', teamB: 'Argentina', teamBFlag: '🇦🇷', kickoff: 'Today, 21:00 WAT', kickoffRaw: new Date(Date.now() + 7200000).toISOString(), matchday: 1, isLocked: false, resultA: null, resultB: null },
  { id: 'm3', teamA: 'Germany', teamAFlag: '🇩🇪', teamB: 'Spain', teamBFlag: '🇪🇸', kickoff: 'Tomorrow, 18:00 WAT', kickoffRaw: new Date(Date.now() + 86400000).toISOString(), matchday: 1, isLocked: false, resultA: null, resultB: null },
];

export default function PredictContent() {
  const router = useRouter();
  const [soloSession, setSoloSession] = useState<SoloSession | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [creating, setCreating] = useState(false);
  const [matches, setMatches] = useState<Match[]>(MOCK_MATCHES);
  const [predictions, setPredictions] = useState<Record<string, { a: string; b: string }>>({});
  const [overUnder, setOverUnder] = useState<Record<string, 'over' | 'under' | null>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Check for existing solo session from Supabase (via cookie/localStorage key)
    const loadSoloSession = async () => {
      try {
        // First check localStorage for the soloId
        const raw = localStorage.getItem('nfl_solo');
        if (raw) {
          const cached = JSON.parse(raw) as SoloSession;
          setSoloSession(cached);
          // Verify it still exists in Supabase
          const supabase = createClient();
          const { data } = await supabase
            .from('solo_predictors')
            .select('id, display_name')
            .eq('id', cached.soloId)
            .single();
          if (data) {
            setSoloSession({ soloId: data.id, displayName: data.display_name });
          } else {
            // Record deleted — clear local cache
            localStorage.removeItem('nfl_solo');
            setSoloSession(null);
          }
        }
      } catch { /* ignore */ }

      try {
        const dismissed = localStorage.getItem('nfl_solo_banner_dismissed');
        setBannerDismissed(dismissed === 'true');
      } catch { /* ignore */ }
    };
    loadSoloSession();

    // Load matches from Supabase
    const loadMatches = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('matches')
          .select('id, match_number, kickoff_time, is_final, result_a, result_b, team_a:countries!matches_team_a_id_fkey(name, flag_emoji), team_b:countries!matches_team_b_id_fkey(name, flag_emoji)')
          .gte('kickoff_time', new Date().toISOString())
          .order('kickoff_time', { ascending: true })
          .limit(30);

        if (data && data.length > 0) {
          const formatted: Match[] = data.map((m: any) => ({
            id: m.id,
            teamA: m.team_a?.name ?? 'Team A',
            teamAFlag: m.team_a?.flag_emoji ?? '🏳️',
            teamB: m.team_b?.name ?? 'Team B',
            teamBFlag: m.team_b?.flag_emoji ?? '🏳️',
            kickoff: formatKickoff(m.kickoff_time),
            kickoffRaw: m.kickoff_time,
            matchday: Math.ceil(m.match_number / 8),
            isLocked: m.is_final || new Date(m.kickoff_time) <= new Date(),
            resultA: m.result_a,
            resultB: m.result_b,
          }));
          setMatches(formatted);
        }
      } catch { /* use mock */ }
    };
    loadMatches();
  }, []);

  const handleCreateSolo = async () => {
    const name = displayName.trim();
    if (name.length < 2 || name.length > 20) {
      toast.error('Name must be 2 to 20 characters');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/create-solo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: name }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? 'Failed to create predictor profile');
        return;
      }
      const session: SoloSession = { soloId: data.soloId, displayName: data.displayName };
      // Cache soloId locally so we can look it up on next visit
      try { localStorage.setItem('nfl_solo', JSON.stringify(session)); } catch { /* ignore */ }
      setSoloSession(session);
      toast.success(`Welcome, ${data.displayName}! Start predicting.`);
    } catch {
      toast.error('Failed to create profile. Please try again.');
    } finally {
      setCreating(false);
    }
  };

  const handleSavePrediction = async (matchId: string) => {
    const pred = predictions[matchId];
    if (!pred || pred.a === '' || pred.b === '') {
      toast.error('Enter both scores');
      return;
    }
    if (!soloSession) return;
    setSaving(matchId);
    try {
      const supabase = createClient();
      await supabase.from('predictions').upsert({
        solo_predictor_id: soloSession.soloId,
        match_id: matchId,
        predicted_a: parseInt(pred.a, 10),
        predicted_b: parseInt(pred.b, 10),
        over_under_prediction: overUnder[matchId] ?? null,
      }, { onConflict: 'solo_predictor_id,match_id' });

      toast.success('Prediction saved!');
      // Show banner after first prediction
      if (!bannerDismissed) setShowBanner(true);
    } catch {
      toast.error('Failed to save prediction');
    } finally {
      setSaving(null);
    }
  };

  const dismissBanner = () => {
    setShowBanner(false);
    setBannerDismissed(true);
    try { localStorage.setItem('nfl_solo_banner_dismissed', 'true'); } catch { /* ignore */ }
  };

  if (!mounted) return null;

  // Step 1: No solo session — show name input
  if (!soloSession) {
    return (
      <div className="max-w-screen-sm mx-auto px-4 py-12">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8 min-h-[48px]">
          <ArrowLeft size={16} />
          Back to Home
        </Link>

        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
            <Globe size={28} className="text-primary" />
          </div>
          <h1 className="font-display text-4xl font-extrabold text-foreground uppercase mb-2">
            Start Predicting
          </h1>
          <p className="text-secondary-foreground text-sm">
            No league needed. Start predicting and join friends later.
          </p>
        </div>

        <div className="bg-card border border-border rounded-2xl p-6">
          <label className="block text-sm font-semibold text-foreground mb-2">
            Choose a display name
          </label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value.slice(0, 20))}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreateSolo(); }}
            placeholder="e.g. Tunde Bakare"
            maxLength={20}
            className="w-full bg-input border border-border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 mb-1"
          />
          <p className="text-xs text-muted-foreground mb-4">{displayName.length}/20 characters</p>

          <button
            onClick={handleCreateSolo}
            disabled={creating || displayName.trim().length < 2}
            className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl gradient-primary text-primary-foreground font-display font-bold text-sm uppercase tracking-wide hover:opacity-90 active:scale-95 transition-all disabled:opacity-60"
          >
            {creating ? 'Creating…' : 'Start Predicting →'}
          </button>

          <p className="text-xs text-muted-foreground text-center mt-3">
            No account required. Join a league anytime to compete with friends.
          </p>
        </div>
      </div>
    );
  }

  // Step 2: Has solo session — show prediction form
  const openMatches = matches.filter((m) => !m.isLocked);
  const matchdays = Array.from(new Set(openMatches.map((m) => m.matchday))).sort((a, b) => a - b);

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[48px]">
        <ArrowLeft size={16} />
        Back to Home
      </Link>

      {/* Global leaderboard banner */}
      {showBanner && !bannerDismissed && (
        <div className="mb-6 flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3">
          <TrendingUp size={16} className="text-emerald-400 flex-shrink-0" />
          <p className="text-sm text-foreground flex-1">
            You are on the global leaderboard. Join a league to compete with friends.
          </p>
          <Link
            href="/join-league-form"
            className="flex-shrink-0 text-xs font-bold text-primary hover:underline whitespace-nowrap"
          >
            Join a League
          </Link>
          <button onClick={dismissBanner} className="flex-shrink-0 text-muted-foreground hover:text-foreground transition-colors">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase">
            Predictions
          </h1>
          <p className="text-secondary-foreground text-sm mt-1">
            Welcome back, <span className="font-semibold text-foreground">{soloSession.displayName}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/rankings"
            className="inline-flex items-center gap-1.5 border border-border text-foreground font-semibold text-xs px-3 py-2 rounded-xl hover:border-primary/40 transition-all"
          >
            <Trophy size={12} />
            Rankings
          </Link>
          <Link
            href="/join-league-form"
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground font-semibold text-xs px-3 py-2 rounded-xl hover:opacity-90 transition-all"
          >
            Join a League
          </Link>
        </div>
      </div>

      {/* Matches grouped by matchday */}
      {matchdays.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg font-semibold">No upcoming matches</p>
          <p className="text-sm mt-1">Check back when the next matchday is scheduled.</p>
        </div>
      ) : (
        matchdays.map((md) => {
          const mdMatches = openMatches.filter((m) => m.matchday === md);
          return (
            <div key={md} className="mb-8">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <h2 className="font-display text-lg font-bold text-foreground uppercase">Matchday {md}</h2>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{mdMatches.length} matches</span>
              </div>

              <div className="space-y-4">
                {mdMatches.map((match) => (
                  <div key={match.id} className="bg-card border border-border rounded-2xl overflow-hidden">
                    {/* Match header */}
                    <div className="px-4 py-3 border-b border-border/50 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{match.teamAFlag}</span>
                        <span className="text-sm font-semibold text-foreground">{match.teamA}</span>
                        <span className="text-xs text-muted-foreground">vs</span>
                        <span className="text-sm font-semibold text-foreground">{match.teamB}</span>
                        <span className="text-2xl">{match.teamBFlag}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{match.kickoff}</span>
                    </div>

                    {/* Score inputs */}
                    <div className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex-1 text-center">
                          <p className="text-xs text-muted-foreground mb-1">{match.teamA}</p>
                          <input
                            type="number"
                            min="0"
                            max="20"
                            value={predictions[match.id]?.a ?? ''}
                            onChange={(e) => setPredictions((prev) => ({ ...prev, [match.id]: { ...prev[match.id], a: e.target.value } }))}
                            className="w-full text-center bg-input border border-border rounded-xl py-2.5 text-lg font-bold text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                            placeholder="0"
                          />
                        </div>
                        <span className="text-muted-foreground font-bold text-lg">—</span>
                        <div className="flex-1 text-center">
                          <p className="text-xs text-muted-foreground mb-1">{match.teamB}</p>
                          <input
                            type="number"
                            min="0"
                            max="20"
                            value={predictions[match.id]?.b ?? ''}
                            onChange={(e) => setPredictions((prev) => ({ ...prev, [match.id]: { ...prev[match.id], b: e.target.value } }))}
                            className="w-full text-center bg-input border border-border rounded-xl py-2.5 text-lg font-bold text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Over/Under */}
                    <div className="px-4 pb-3 border-t border-border/50 pt-3">
                      <p className="text-xs text-muted-foreground font-medium mb-2">Over/Under 2.5 goals (bonus +1pt)</p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setOverUnder((prev) => ({ ...prev, [match.id]: prev[match.id] === 'over' ? null : 'over' }))}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-all ${overUnder[match.id] === 'over' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary/40'}`}
                        >
                          Over 2.5 goals
                        </button>
                        <button
                          onClick={() => setOverUnder((prev) => ({ ...prev, [match.id]: prev[match.id] === 'under' ? null : 'under' }))}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold border transition-all ${overUnder[match.id] === 'under' ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground hover:border-primary/40'}`}
                        >
                          Under 2.5 goals
                        </button>
                      </div>
                    </div>

                    {/* Save button */}
                    <div className="px-4 pb-4">
                      <button
                        onClick={() => handleSavePrediction(match.id)}
                        disabled={saving === match.id || !predictions[match.id]?.a || !predictions[match.id]?.b}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                      >
                        {saving === match.id ? 'Saving…' : <><CheckCircle size={14} /> Save Prediction</>}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
