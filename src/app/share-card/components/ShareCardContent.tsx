'use client';
import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { ChevronRight, Download, Share2, Check, Copy, Trophy, Star } from 'lucide-react';
import { toast } from 'sonner';
import ShareCardPreview from './ShareCardPreview';

const LEAGUE = {
  name: 'Warri Boys FC',
  code: 'WB2026',
  isPremium: true,
  matchday: 3,
  phase: 'Group Stage',
};

const TOP_PLAYERS = [
  { id: 'scp-001', rank: 1, name: 'Chukwuemeka O.', country: '🇧🇷', countryName: 'Brazil', pts: 47, exactScores: 3 },
  { id: 'scp-002', rank: 2, name: 'Adaeze Nwosu', country: '🇫🇷', countryName: 'France', pts: 39, exactScores: 2 },
  { id: 'scp-003', rank: 3, name: 'Tunde Bakare', country: '🇦🇷', countryName: 'Argentina', pts: 35, exactScores: 2 },
  { id: 'scp-004', rank: 4, name: 'Ngozi Okafor', country: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', countryName: 'England', pts: 30, exactScores: 1 },
  { id: 'scp-005', rank: 5, name: 'Segun Adewale', country: '🇩🇪', countryName: 'Germany', pts: 27, exactScores: 1 },
];

// ── Build the payload for the server-side PNG endpoint ────────────────────────
function buildSharePayload() {
  return {
    leagueName: LEAGUE.name,
    matchday: LEAGUE.matchday,
    phase: LEAGUE.phase,
    leagueCode: LEAGUE.code,
    players: TOP_PLAYERS.map((p) => ({
      rank: p.rank,
      name: p.name,
      flag: p.country,
      countryName: p.countryName,
      pts: p.pts,
    })),
  };
}

export default function ShareCardContent() {
  const [linkCopied, setLinkCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [sharingWA, setSharingWA] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const shareLink = `https://naijafanleague.com/join?code=${LEAGUE?.code}`;
  const whatsappText = `🏆 ${LEAGUE?.name} — Matchday ${LEAGUE?.matchday} Standings\n\n` +
    TOP_PLAYERS?.map((p, i) => `${i + 1}. ${p?.country} ${p?.name} — ${p?.pts}pts`)?.join('\n') +
    `\n\nJoin the league: ${shareLink}`;

  const copyLink = async () => {
    await navigator.clipboard?.writeText(shareLink);
    setLinkCopied(true);
    toast?.success('Invite link copied!');
    setTimeout(() => setLinkCopied(false), 2000);
  };

  // ── Fetch PNG from server endpoint ─────────────────────────────────────────
  const fetchPng = async (): Promise<Blob | null> => {
    const res = await fetch('/api/share-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildSharePayload()),
    });
    if (!res.ok) return null;
    return res.blob();
  };

  // ── Download PNG ────────────────────────────────────────────────────────────
  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await fetchPng();
      if (!blob) {
        toast?.error('Failed to generate image. Please try again.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `naijafanleague-${LEAGUE.name.replace(/\s+/g, '-').toLowerCase()}-md${LEAGUE.matchday}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast?.success('Card downloaded!');
    } catch {
      toast?.error('Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  // ── WhatsApp share with image (Web Share API) or fallback to text link ──────
  const handleWhatsAppShare = async () => {
    setSharingWA(true);
    try {
      // Try Web Share API with image file (supported on mobile browsers)
      if (typeof navigator !== 'undefined' && navigator.canShare) {
        const blob = await fetchPng();
        if (blob) {
          const file = new File([blob], `naijafanleague-md${LEAGUE.matchday}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `${LEAGUE.name} — Matchday ${LEAGUE.matchday} Standings`,
              text: whatsappText,
              files: [file],
            });
            return;
          }
        }
      }
      // Fallback: open WhatsApp with text only
      window.open(`https://wa.me/?text=${encodeURIComponent(whatsappText)}`, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      // User cancelled share — not an error
      if (err instanceof Error && err.name !== 'AbortError') {
        window.open(`https://wa.me/?text=${encodeURIComponent(whatsappText)}`, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setSharingWA(false);
    }
  };

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
        <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
        <ChevronRight size={14} />
        <Link href="/league-dashboard" className="hover:text-foreground transition-colors">Warri Boys FC</Link>
        <ChevronRight size={14} />
        <span className="text-foreground">Share Card</span>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left: Card preview */}
        <div className="lg:col-span-3 flex flex-col items-center">
          <div className="w-full max-w-sm">
            <div className="flex items-center justify-between mb-4">
              <h1 className="font-display text-xl font-extrabold text-foreground uppercase">
                Share Standings
              </h1>
              {LEAGUE?.isPremium && (
                <div className="flex items-center gap-1 gradient-gold text-accent-foreground text-xs font-bold px-2.5 py-0.5 rounded-full">
                  <Star size={10} fill="currentColor" />
                  Premium
                </div>
              )}
            </div>

            {/* Card preview */}
            <div ref={cardRef}>
              <ShareCardPreview
                league={LEAGUE}
                players={TOP_PLAYERS}
              />
            </div>

            <p className="text-xs text-muted-foreground text-center mt-3">
              Preview at screen size · Downloads at 1080×1350px for WhatsApp
            </p>
          </div>
        </div>

        {/* Right: Share actions */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-card border border-border rounded-2xl p-6">
            <h2 className="font-display text-lg font-bold text-foreground uppercase mb-5 flex items-center gap-2">
              <Share2 size={17} className="text-primary" />
              Share This Card
            </h2>

            {/* WhatsApp — image share via Web Share API, text fallback */}
            <button
              onClick={handleWhatsAppShare}
              disabled={sharingWA}
              className="flex items-center justify-center gap-3 w-full py-4 rounded-xl bg-[#25D366]/15 border border-[#25D366]/30 text-[#25D366] font-bold hover:bg-[#25D366]/25 transition-all duration-150 mb-3 disabled:opacity-60"
            >
              {sharingWA ? (
                <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> Preparing image…</>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Share on WhatsApp
                </>
              )}
            </button>

            {/* Download PNG — calls server-side Satori endpoint */}
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center justify-center gap-2 w-full py-3.5 rounded-xl border border-border text-foreground font-semibold hover:border-primary hover:text-primary transition-all duration-150 disabled:opacity-60 mb-4"
            >
              {downloading ? (
                <><span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> Generating PNG…</>
              ) : (
                <><Download size={16} /> Download as PNG (1080×1350)</>
              )}
            </button>

            {/* Copy invite link */}
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Or share the invite link</div>
              <div className="flex items-center gap-2 bg-input border border-border rounded-xl px-3 py-2.5">
                <span className="text-xs text-muted-foreground truncate flex-1">{shareLink}</span>
                <button
                  onClick={copyLink}
                  className="text-primary hover:text-primary/80 transition-colors flex-shrink-0"
                >
                  {linkCopied ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
            </div>
          </div>

          {/* Card info */}
          <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-foreground uppercase">Card Details</h3>
            {[
              { label: 'League', value: LEAGUE?.name },
              { label: 'Matchday', value: `${LEAGUE?.matchday} · ${LEAGUE?.phase}` },
              { label: 'Players shown', value: 'Top 5' },
              { label: 'Format', value: '1080×1350px (4:5 portrait)' },
              { label: 'Branding', value: LEAGUE?.isPremium ? 'Custom league badge' : 'NaijaFanLeague' },
            ]?.map((row) => (
              <div key={`cd-${row?.label}`} className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{row?.label}</span>
                <span className="font-medium text-foreground">{row?.value}</span>
              </div>
            ))}
          </div>

          {/* Upgrade prompt if free */}
          {!LEAGUE?.isPremium && (
            <div className="bg-accent/10 border border-accent/30 rounded-2xl p-5">
              <div className="flex items-start gap-3">
                <Star size={18} className="text-accent flex-shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-foreground text-sm mb-1">Remove NaijaFanLeague branding</div>
                  <p className="text-xs text-secondary-foreground mb-3">
                    Premium leagues get a custom badge on share cards. Upgrade for ₦1,500.
                  </p>
                  <Link
                    href="/create-league-form?tier=premium"
                    className="inline-flex items-center gap-1.5 gradient-gold text-accent-foreground text-xs font-bold px-3 py-1.5 rounded-lg hover:opacity-90 transition-all"
                  >
                    <Trophy size={12} />
                    Upgrade to Premium
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}