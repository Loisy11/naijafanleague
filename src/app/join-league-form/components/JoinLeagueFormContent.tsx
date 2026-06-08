'use client';
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, AlertCircle, Search, Loader2, Users, Globe, Trophy, Star, X, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { getAppTier, FREE_JOIN_LIMIT, FAN_PASS_JOIN_LIMIT, FAN_PASS_PRICE, getAllSessions, saveSession } from '@/lib/leagueSession';
import { createClient } from '@/lib/supabase/client';

function formatPrice(price: number): string {
  return price.toLocaleString('en-NG');
}

type Step1Data = { joinCode: string; displayName: string };

interface Country {
  id: string;
  flag: string;
  name: string;
  group: string;
}

interface FanPassModalProps {
  onClose: () => void;
  onUpgrade: () => void;
}

function FanPassModal({ onClose, onUpgrade }: FanPassModalProps) {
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
        <h3 className="font-display text-lg font-bold text-foreground uppercase mb-1">Upgrade to Fan Pass</h3>
        <p className="text-sm text-secondary-foreground mb-4">
          Free tier allows joining 1 league. Upgrade to Fan Pass to join unlimited leagues.
        </p>
        <div className="bg-accent/8 border border-accent/25 rounded-xl p-4 mb-5 space-y-2">
          {['Join unlimited leagues', 'Create unlimited leagues', 'Unlimited banter messages', 'Fan Pass badge on leaderboards'].map((f) => (
            <div key={f} className="flex items-center gap-2 text-sm text-foreground">
              <CheckCircle2 size={14} className="text-accent flex-shrink-0" />
              {f}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-muted-foreground">One-time per tournament</span>
          <span className="font-display text-2xl font-extrabold text-accent">₦{formatPrice(FAN_PASS_PRICE)}</span>
        </div>
        <button
          onClick={onUpgrade}
          className="w-full flex items-center justify-center gap-2 gradient-gold text-accent-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all mb-3"
        >
          <Star size={15} fill="currentColor" />
          Get Fan Pass — ₦{formatPrice(FAN_PASS_PRICE)}
        </button>
        <button onClick={onClose} className="w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          Maybe later
        </button>
      </div>
    </div>
  );
}

export default function JoinLeagueFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState(1);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [countrySearch, setCountrySearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step1Data, setStep1Data] = useState<Step1Data | null>(null);
  const [showFanPassModal, setShowFanPassModal] = useState(false);
  const [canJoin, setCanJoin] = useState(true);
  const [countries, setCountries] = useState<Country[]>([]);
  const [takenCountryIds, setTakenCountryIds] = useState<string[]>([]);
  const [loadingCountries, setLoadingCountries] = useState(false);

  useEffect(() => {
    // If user returned from payment with upgraded=true, allow access
    const upgraded = searchParams.get('upgraded') === 'true';
    if (upgraded) {
      setCanJoin(true);
      setShowFanPassModal(false);
      return;
    }
    const tier = getAppTier();
    const sessions = getAllSessions();
    const joinedCount = sessions.filter((s) => !s.isCreator).length;
    const limit = tier.hasFanPass ? FAN_PASS_JOIN_LIMIT : FREE_JOIN_LIMIT;
    if (joinedCount >= limit) {
      setCanJoin(false);
      setShowFanPassModal(true);
    }
  }, [searchParams]);

  // Load countries from Supabase
  useEffect(() => {
    const loadCountries = async () => {
      setLoadingCountries(true);
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('countries')
          .select('id, name, flag_emoji, group_letter')
          .order('name', { ascending: true });
        if (data) {
          setCountries(data.map((c: any) => ({
            id: c.id,
            flag: c.flag_emoji,
            name: c.name,
            group: c.group_letter ? `Group ${c.group_letter}` : 'Group Stage',
          })));
        }
      } catch { /* ignore */ }
      finally { setLoadingCountries(false); }
    };
    loadCountries();
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
  } = useForm<Step1Data>({
    defaultValues: { joinCode: '', displayName: '' },
  });

  const joinCode = watch('joinCode');

  const filteredCountries = countries.filter((c) =>
    c.name.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const selectedCountryData = countries.find((c) => c.id === selectedCountry);

  const onStep1Submit = async (data: Step1Data) => {
    if (!canJoin) {
      setShowFanPassModal(true);
      return;
    }
    // Validate join code exists and load taken countries
    setIsSubmitting(true);
    try {
      const supabase = createClient();
      const { data: league } = await supabase
        .from('leagues')
        .select('id, name, join_code')
        .eq('join_code', data.joinCode.toUpperCase())
        .single();

      if (!league) {
        toast.error('League not found. Check your join code.');
        setIsSubmitting(false);
        return;
      }

      // Load taken countries for this league
      const { data: players } = await supabase
        .from('players')
        .select('country_id')
        .eq('league_id', league.id);

      setTakenCountryIds((players ?? []).map((p: any) => p.country_id).filter(Boolean));
      setStep1Data(data);
      setStep(2);
    } catch {
      toast.error('Failed to validate join code. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const onFinalSubmit = async () => {
    if (!selectedCountry) {
      toast.error('Please pick a country first');
      return;
    }
    if (!step1Data) return;
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/join-league', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          joinCode: step1Data.joinCode.toUpperCase(),
          displayName: step1Data.displayName,
          countryId: selectedCountry,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error ?? 'Failed to join league. Please try again.');
        setIsSubmitting(false);
        return;
      }

      saveSession({
        leagueId: data.leagueId,
        leagueName: data.leagueName,
        playerId: data.playerId,
        playerName: data.playerName,
        countryId: data.countryId,
        countryFlag: data.countryFlag,
        countryName: data.countryName,
        joinCode: data.joinCode,
        isCreator: false,
        totalPoints: 0,
        rank: data.rank,
        totalPlayers: data.totalPlayers,
        matchday: 1,
        nextDeadline: null,
        hasFanPass: data.hasFanPass ?? false,
        hasUnlimitedMessages: data.hasUnlimitedMessages ?? false,
        joinedAt: data.joinedAt ?? new Date().toISOString(),
      });

      window.dispatchEvent(new Event('nfl_league_updated'));
      toast.success(`You're in! ${data.countryName} is yours 🎉`);
      setTimeout(() => router.push(`/league-dashboard?league=${data.leagueId}`), 1000);
    } catch {
      toast.error('Failed to join league. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepLabels = [
    { id: 'sl-1', num: 1, label: 'Enter Code' },
    { id: 'sl-2', num: 2, label: 'Pick Country' },
    { id: 'sl-3', num: 3, label: 'Confirm' },
  ];

  return (
    <>
      <div className="min-h-[calc(100vh-4rem)] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-screen-md mx-auto">
          {/* Back button */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6 min-h-[48px]"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>

          {/* Header */}
          <div className="mb-8">
            <h1 className="font-display text-hero-md font-extrabold text-foreground uppercase">
              Join a League
            </h1>
            <p className="text-secondary-foreground mt-2">
              Got a join code from your group? Enter it below and claim your country.
            </p>
          </div>

          {!canJoin ? (
            <div className="flex items-center justify-center py-10">
              <div className="max-w-sm w-full text-center">
                <div className="w-16 h-16 rounded-2xl gradient-gold flex items-center justify-center mx-auto mb-5">
                  <Star size={28} className="text-accent-foreground" fill="currentColor" />
                </div>
                <h2 className="font-display text-xl font-bold text-foreground uppercase mb-2">Fan Pass Required</h2>
                <p className="text-sm text-secondary-foreground mb-6">
                  You've reached the free tier league join limit. Upgrade to Fan Pass to join more leagues.
                </p>
                <button
                  onClick={() => setShowFanPassModal(true)}
                  className="w-full flex items-center justify-center gap-2 gradient-gold text-accent-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all mb-3"
                >
                  <Star size={15} fill="currentColor" />
                  Upgrade to Fan Pass
                </button>
                <Link href="/my-leagues" className="block w-full py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors text-center">
                  Back to My Leagues
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Step Progress */}
              <div className="flex items-center gap-0 mb-8">
                {stepLabels.map((s, i) => (
                  <React.Fragment key={s.id}>
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-200 ${
                          step > s.num
                            ? 'bg-primary text-primary-foreground'
                            : step === s.num
                            ? 'bg-primary/20 border-2 border-primary text-primary' :'bg-muted text-muted-foreground'
                        }`}
                      >
                        {step > s.num ? <Check size={14} /> : s.num}
                      </div>
                      <span className={`text-sm font-medium hidden sm:block ${step === s.num ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {s.label}
                      </span>
                    </div>
                    {i < stepLabels.length - 1 && (
                      <div className={`flex-1 h-0.5 mx-3 transition-all duration-300 ${step > s.num ? 'bg-primary' : 'bg-border'}`} />
                    )}
                  </React.Fragment>
                ))}
              </div>

              {/* Step 1 */}
              {step === 1 && (
                <form onSubmit={handleSubmit(onStep1Submit)} className="animate-fade-in">
                  <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5" htmlFor="joinCode">
                        League Join Code <span className="text-destructive">*</span>
                      </label>
                      <p className="text-xs text-muted-foreground mb-2">The 6-character code shared by your group admin.</p>
                      <input
                        id="joinCode"
                        type="text"
                        placeholder="e.g. XK7P2M"
                        maxLength={6}
                        className={`w-full bg-input border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all font-display text-2xl font-bold tracking-[0.3em] uppercase text-center ${errors.joinCode ? 'border-destructive' : 'border-border'}`}
                        {...register('joinCode', {
                          required: 'Enter the 6-character join code',
                          minLength: { value: 6, message: 'Code must be 6 characters' },
                          maxLength: { value: 6, message: 'Code must be 6 characters' },
                          pattern: { value: /^[A-Z0-9]+$/i, message: 'Letters and numbers only' },
                        })}
                        onChange={(e) => { e.target.value = e.target.value.toUpperCase(); }}
                      />
                      {errors.joinCode && (
                        <p className="flex items-center gap-1.5 text-xs text-destructive mt-1.5">
                          <AlertCircle size={12} />{errors.joinCode.message}
                        </p>
                      )}
                      {joinCode.length === 6 && !errors.joinCode && (
                        <p className="flex items-center gap-1.5 text-xs text-success mt-1.5">
                          <Check size={12} />Code looks valid — tap Next to continue
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-foreground mb-1.5" htmlFor="displayName">
                        Your Display Name <span className="text-destructive">*</span>
                      </label>
                      <p className="text-xs text-muted-foreground mb-2">This is how you appear on the leaderboard. No account needed.</p>
                      <input
                        id="displayName"
                        type="text"
                        placeholder="e.g. Chukwuemeka O., Adaeze N."
                        className={`w-full bg-input border rounded-xl px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all text-sm ${errors.displayName ? 'border-destructive' : 'border-border'}`}
                        {...register('displayName', {
                          required: 'Enter your display name',
                          minLength: { value: 2, message: 'Minimum 2 characters' },
                          maxLength: { value: 25, message: 'Maximum 25 characters' },
                        })}
                      />
                      {errors.displayName && (
                        <p className="flex items-center gap-1.5 text-xs text-destructive mt-1.5">
                          <AlertCircle size={12} />{errors.displayName.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-5 w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold py-4 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-60"
                  >
                    {isSubmitting ? <><Loader2 size={16} className="animate-spin" />Checking…</> : <>Next: Pick Your Country<ArrowRight size={18} /></>}
                  </button>
                </form>
              )}

              {/* Step 2: Country Selection */}
              {step === 2 && (
                <div className="animate-fade-in">
                  <div className="bg-card border border-border rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className="font-display text-lg font-bold text-foreground uppercase">Pick Your Country</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">Greyed out = already taken. First come, first served.</p>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">Available</div>
                        <div className="font-display text-xl font-bold text-primary">
                          {countries.length - takenCountryIds.length}
                          <span className="text-muted-foreground text-sm font-normal">/{countries.length}</span>
                        </div>
                      </div>
                    </div>

                    <div className="relative mb-4">
                      <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Search countries…"
                        value={countrySearch}
                        onChange={(e) => setCountrySearch(e.target.value)}
                        className="w-full bg-input border border-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    {loadingCountries ? (
                      <div className="flex items-center justify-center py-12">
                        <Loader2 size={24} className="animate-spin text-primary" />
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 max-h-96 overflow-y-auto pr-1">
                        {filteredCountries.map((country) => {
                          const isTaken = takenCountryIds.includes(country.id);
                          const isSelected = selectedCountry === country.id;
                          return (
                            <button
                              key={country.id}
                              type="button"
                              disabled={isTaken}
                              onClick={() => !isTaken && setSelectedCountry(country.id)}
                              className={`country-card relative flex flex-col items-center gap-1 p-2.5 rounded-xl border text-center ${
                                isSelected ? 'selected border-primary bg-primary/12' : isTaken ? 'taken border-border bg-muted/30' : 'border-border bg-secondary/30 hover:border-primary/50'
                              }`}
                            >
                              {isTaken && (
                                <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-destructive/80 flex items-center justify-center">
                                  <span className="text-white text-xs font-bold leading-none">×</span>
                                </div>
                              )}
                              {isSelected && (
                                <div className="absolute top-1 right-1 w-3.5 h-3.5 rounded-full bg-primary flex items-center justify-center">
                                  <Check size={9} className="text-white" />
                                </div>
                              )}
                              <span className="text-2xl">{country.flag}</span>
                              <span className="text-xs font-semibold text-foreground leading-tight">{country.name}</span>
                              <span className="text-xs text-muted-foreground">{country.group}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {!loadingCountries && filteredCountries.length === 0 && (
                      <div className="text-center py-8 text-muted-foreground text-sm">No countries match your search</div>
                    )}
                  </div>

                  {selectedCountry && selectedCountryData && (
                    <div className="mt-4 bg-primary/10 border border-primary/30 rounded-xl px-4 py-3 flex items-center gap-3">
                      <span className="text-3xl">{selectedCountryData.flag}</span>
                      <div className="flex-1">
                        <div className="font-semibold text-foreground text-sm">{selectedCountryData.name} selected</div>
                        <div className="text-xs text-muted-foreground">Their matches will earn you double points throughout the tournament.</div>
                      </div>
                      <Check size={18} className="text-primary" />
                    </div>
                  )}

                  <div className="flex gap-3 mt-5">
                    <button type="button" onClick={() => setStep(1)} className="flex items-center gap-2 border border-border text-foreground font-semibold py-3.5 px-5 rounded-xl hover:border-primary/40 transition-all duration-150">
                      <ArrowLeft size={16} />Back
                    </button>
                    <button
                      type="button"
                      onClick={() => selectedCountry && setStep(3)}
                      disabled={!selectedCountry}
                      className="flex-1 flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Next: Confirm<ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Confirm */}
              {step === 3 && step1Data && selectedCountryData && (
                <div className="animate-fade-in">
                  <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
                    <h2 className="font-display text-lg font-bold text-foreground uppercase mb-1">Confirm Your Entry</h2>
                    <p className="text-sm text-muted-foreground">Double-check before joining — your country choice is final.</p>

                    <div className="space-y-3">
                      {[
                        { icon: Users, label: 'Join Code', value: step1Data.joinCode },
                        { icon: Globe, label: 'Your Name', value: step1Data.displayName },
                        { icon: Trophy, label: 'Your Country', value: `${selectedCountryData.flag} ${selectedCountryData.name} (${selectedCountryData.group})` },
                      ].map((row) => (
                        <div key={`confirm-${row.label}`} className="flex items-center gap-3 bg-muted/40 rounded-xl px-4 py-3">
                          <row.icon size={16} className="text-muted-foreground flex-shrink-0" />
                          <div className="flex-1">
                            <div className="text-xs text-muted-foreground">{row.label}</div>
                            <div className="font-semibold text-foreground text-sm">{row.value}</div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-accent/10 border border-accent/25 rounded-xl px-4 py-3 flex items-start gap-2.5">
                      <AlertCircle size={15} className="text-accent flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-secondary-foreground">
                        Your country choice cannot be changed after joining. If {selectedCountryData.name} is eliminated,
                        you can still earn points from other matches — just no double multiplier.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 mt-5">
                    <button type="button" onClick={() => setStep(2)} className="flex items-center gap-2 border border-border text-foreground font-semibold py-3.5 px-5 rounded-xl hover:border-primary/40 transition-all duration-150">
                      <ArrowLeft size={16} />Back
                    </button>
                    <button
                      type="button"
                      onClick={onFinalSubmit}
                      disabled={isSubmitting}
                      className="flex-1 flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold py-3.5 rounded-xl hover:opacity-90 active:scale-95 transition-all duration-150 disabled:opacity-60"
                    >
                      {isSubmitting ? (
                        <><Loader2 size={16} className="animate-spin" />Joining…</>
                      ) : (
                        <><Check size={16} />Join League</>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showFanPassModal && (
        <FanPassModal
          onClose={() => {
            setShowFanPassModal(false);
            if (!canJoin) {
              router.push('/my-leagues');
            }
          }}
          onUpgrade={() => {
            router.push('/payment?plan=fan-pass&returnTo=join-league-form');
          }}
        />
      )}
    </>
  );
}