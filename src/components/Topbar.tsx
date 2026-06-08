'use client';
import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import { Menu, X, Star, Calendar, ChevronDown, Trophy, BarChart2 } from 'lucide-react';
import { getAllSessions, getAppTier, LeagueSession, FAN_PASS_JOIN_LIMIT } from '@/lib/leagueSession';
import NotificationCenter from '@/components/NotificationCenter';

const FREE_JOIN_LIMIT = 5;

const navLinks = [
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Scoring', href: '/#scoring' },
  { label: 'Premium', href: '/#premium' },
  { label: 'Rankings', href: '/rankings' },
  { label: 'Results', href: '/results' },
];

export default function Topbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sessions, setSessions] = useState<LeagueSession[]>([]);
  const [mounted, setMounted] = useState(false);
  const [leagueDropdownOpen, setLeagueDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const refreshSessions = () => {
    setSessions(getAllSessions());
  };

  useEffect(() => {
    refreshSessions();
    setMounted(true);

    // Listen for storage changes (league join/create/payment success)
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'nfl_league_sessions' || e.key === 'nfl_app_tier') {
        refreshSessions();
      }
    };
    // Also listen for custom events dispatched within the same tab
    const handleLeagueUpdate = () => refreshSessions();

    window.addEventListener('storage', handleStorage);
    window.addEventListener('nfl_league_updated', handleLeagueUpdate);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('nfl_league_updated', handleLeagueUpdate);
    };
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setLeagueDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasSessions = mounted && sessions.length > 0;
  const hasMultipleLeagues = mounted && sessions.length > 1;
  const singleLeague = mounted && sessions.length === 1 ? sessions[0] : null;

  // Join cap logic
  const tier = mounted ? getAppTier() : null;
  const hasFanPass = tier?.hasFanPass ?? false;
  const joinLimit = hasFanPass ? FAN_PASS_JOIN_LIMIT : FREE_JOIN_LIMIT;
  const joinedCount = sessions.filter((s) => !s.isCreator).length;
  const canJoinMore = joinedCount < joinLimit;

  const isOnJoinLeaguePage = pathname === '/join-league-form';
  const isOnLeagueDashboard = pathname === '/league-dashboard';

  // ── Dynamic CTA logic ──────────────────────────────────────────────────────
  // Returns the primary CTA element for desktop
  const renderDesktopCTA = () => {
    if (!mounted) return null;

    // On league dashboard → show "Join League" so user can add more leagues
    if (isOnLeagueDashboard) {
      return (
        <Link
          href="/join-league-form"
          className="text-sm font-semibold bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:opacity-90 active:scale-95 transition-all duration-150 flex items-center gap-1.5"
        >
          Join League
        </Link>
      );
    }

    // Multiple leagues → switcher dropdown
    if (hasMultipleLeagues) {
      return (
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setLeagueDropdownOpen((v) => !v)}
            className="text-sm font-semibold bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:opacity-90 active:scale-95 transition-all duration-150 flex items-center gap-1.5"
          >
            <Trophy size={14} />
            My League Hub
            <ChevronDown size={13} className={`transition-transform duration-150 ${leagueDropdownOpen ? 'rotate-180' : ''}`} />
          </button>
          {leagueDropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="px-3 py-2 border-b border-border">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Your Leagues</p>
              </div>
              {sessions.map((s) => (
                <button
                  key={s.leagueId}
                  onClick={() => {
                    setLeagueDropdownOpen(false);
                    router.push(`/league-dashboard?leagueId=${s.leagueId}`);
                  }}
                  className="w-full text-left px-4 py-3 text-sm text-foreground hover:bg-muted transition-colors flex items-center gap-2"
                >
                  <span className="text-base">{s.countryFlag}</span>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{s.leagueName}</p>
                    <p className="text-xs text-muted-foreground">{s.isCreator ? 'Creator' : 'Member'}</p>
                  </div>
                </button>
              ))}
              <div className="border-t border-border">
                <Link
                  href="/my-leagues"
                  onClick={() => setLeagueDropdownOpen(false)}
                  className="flex items-center gap-2 px-4 py-3 text-sm text-primary font-medium hover:bg-muted transition-colors"
                >
                  <Trophy size={13} />
                  All My Leagues
                </Link>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Single league → direct hub link
    if (singleLeague) {
      return (
        <Link
          href={`/league-dashboard?leagueId=${singleLeague.leagueId}`}
          className="text-sm font-semibold bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:opacity-90 active:scale-95 transition-all duration-150 flex items-center gap-1.5"
        >
          <Trophy size={14} />
          My League Hub
        </Link>
      );
    }

    // No leagues → Get Started (payment-first onboarding) as primary CTA
    return (
      <Link
        href="/onboarding"
        className="text-sm font-semibold bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:opacity-90 active:scale-95 transition-all duration-150 flex items-center gap-1.5"
      >
        Get Started
      </Link>
    );
  };

  // Secondary CTA (Join League) — only show when NOT on join-league page and user has no leagues or can join more
  const renderSecondaryDesktopCTA = () => {
    if (!mounted) return null;
    // On join-league page: never show "Join League" — primary CTA handles it
    if (isOnJoinLeaguePage) return null;
    // If user already has leagues, no need to show "Join League"
    if (hasSessions) return null;
    // Show join league for users with no leagues
    if (canJoinMore) {
      return (
        <Link
          href="/join-league-form"
          className="text-sm font-semibold text-foreground border border-border px-4 py-2 rounded-lg hover:border-primary hover:text-primary transition-all duration-150"
        >
          Join League
        </Link>
      );
    }
    return (
      <Link
        href="/payment?plan=fan-pass"
        className="text-sm font-semibold text-accent border border-accent px-4 py-2 rounded-lg hover:bg-accent/10 transition-all duration-150 flex items-center gap-1.5"
      >
        <Star size={13} />
        Upgrade to Premium
      </Link>
    );
  };

  // Mobile CTA
  const renderMobileCTA = () => {
    if (!mounted) return null;

    // On league dashboard → show "Join League"
    if (isOnLeagueDashboard) {
      return (
        <Link
          href="/join-league-form"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-3 py-3 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm font-semibold"
        >
          Join League
        </Link>
      );
    }

    if (hasMultipleLeagues) {
      return (
        <>
          <Link
            href="/my-leagues"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-3 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm font-semibold"
          >
            <Trophy size={16} />
            My League Hub
          </Link>
          {sessions.map((s) => (
            <Link
              key={s.leagueId}
              href={`/league-dashboard?leagueId=${s.leagueId}`}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm font-medium pl-8"
            >
              <span>{s.countryFlag}</span>
              <span className="truncate">{s.leagueName}</span>
            </Link>
          ))}
        </>
      );
    }

    if (singleLeague) {
      return (
        <Link
          href={`/league-dashboard?leagueId=${singleLeague.leagueId}`}
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-3 py-3 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm font-semibold"
        >
          <Trophy size={16} />
          My League Hub
        </Link>
      );
    }

    // No leagues
    return (
      <>
        <Link
          href="/onboarding"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-3 py-3 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm font-semibold"
        >
          Get Started
        </Link>
        {!isOnJoinLeaguePage && (
          <Link
            href="/join-league-form"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm font-medium"
          >
            Join League
          </Link>
        )}
      </>
    );
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5">
            <AppLogo size={36} />
            <span className="font-display text-xl font-bold tracking-wide text-foreground uppercase hidden sm:block">
              NaijaFanLeague
            </span>
            <span className="font-display text-lg font-bold tracking-wide text-foreground uppercase sm:hidden">
              NFL
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            {!hasSessions && navLinks?.map((link) => (
              <a
                key={`nav-${link?.label}`}
                href={link?.href}
                className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors duration-150"
              >
                {link?.label}
              </a>
            ))}
          </nav>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-3">
            {/* Calendar — always visible */}
            <Link
              href="/match-calendar"
              className="text-sm font-semibold text-foreground border border-border px-4 py-2 rounded-lg hover:border-primary hover:text-primary transition-all duration-150 flex items-center gap-1.5"
            >
              <Calendar size={14} />
              Calendar
            </Link>

            {/* Notification bell — visible when user has at least one league */}
            {hasSessions && mounted && (
              <NotificationCenter
                leagueId={sessions[0]?.leagueId ?? ''}
                playerId={sessions[0]?.playerId ?? ''}
              />
            )}

            {/* Secondary CTA (Join League / Upgrade) */}
            {renderSecondaryDesktopCTA()}

            {/* Primary CTA — dynamic based on league state */}
            {renderDesktopCTA()}
          </div>

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileOpen(true)}
            className="md:hidden p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={`fixed top-0 right-0 bottom-0 z-50 w-72 bg-card border-l border-border md:hidden transition-transform duration-300 ease-in-out ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <span className="font-display text-lg font-bold uppercase text-foreground">Menu</span>
          <button
            onClick={() => setMobileOpen(false)}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="p-4 flex flex-col gap-1">
          {!hasSessions && navLinks?.map((link) => (
            <a
              key={`mobile-nav-${link?.label}`}
              href={link?.href}
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm font-medium"
            >
              {link?.label}
            </a>
          ))}

          {/* Notification bell in mobile drawer */}
          {hasSessions && mounted && (
            <div className="px-3 py-2">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-1">
                Activity
              </div>
              <NotificationCenter
                leagueId={sessions[0]?.leagueId ?? ''}
                playerId={sessions[0]?.playerId ?? ''}
              />
            </div>
          )}

          {/* Calendar — always visible in mobile drawer */}
          <Link
            href="/match-calendar"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm font-medium"
          >
            <Calendar size={16} />
            Match Calendar
          </Link>

          {/* Rankings — always visible in mobile drawer */}
          <Link
            href="/rankings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors text-sm font-medium"
          >
            <BarChart2 size={16} />
            Nigeria Rankings
          </Link>

          {/* Dynamic mobile CTA */}
          {renderMobileCTA()}
        </nav>
      </div>
    </>
  );
}