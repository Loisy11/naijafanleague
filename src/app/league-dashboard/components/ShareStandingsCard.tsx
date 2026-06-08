'use client';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Share2, X } from 'lucide-react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';

const SITE_URL = 'https://naijafanle4850.builtwithrocket.new';

interface Player {
  rank: number;
  name: string;
  flag: string;
  pts: number;
}

interface ShareCardProps {
  leagueId: string;
  leagueName: string;
  onClose: () => void;
}

export default function ShareStandingsCard({ leagueId, leagueName, onClose }: ShareCardProps) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('players')
          .select('display_name, total_points, countries(flag_emoji)')
          .eq('league_id', leagueId)
          .order('total_points', { ascending: false })
          .limit(5);

        if (data && data.length > 0) {
          setPlayers(data.map((p: any, i: number) => ({
            rank: i + 1,
            name: p.display_name,
            flag: (p.countries as any)?.flag_emoji ?? '🏳️',
            pts: p.total_points ?? 0,
          })));
        } else {
          // Fallback mock
          setPlayers([
            { rank: 1, name: 'Chukwuemeka O.', flag: '🇧🇷', pts: 47 },
            { rank: 2, name: 'Adaeze Nwosu', flag: '🇫🇷', pts: 39 },
            { rank: 3, name: 'Tunde Bakare', flag: '🇦🇷', pts: 35 },
          ]);
        }
      } catch {
        setPlayers([
          { rank: 1, name: 'Chukwuemeka O.', flag: '🇧🇷', pts: 47 },
          { rank: 2, name: 'Adaeze Nwosu', flag: '🇫🇷', pts: 39 },
        ]);
      } finally {
        setLoading(false);
      }
    };
    fetchPlayers();
  }, [leagueId]);

  const handleShare = useCallback(async () => {
    setGenerating(true);
    try {
      // Build WhatsApp share text (image fallback)
      const topPlayers = players.slice(0, 5);
      const standingsText = topPlayers
        .map((p) => `${p.rank}. ${p.flag} ${p.name} — ${p.pts}pts`)
        .join('\n');

      const shareText = `🏆 NAIJA FAN LEAGUE\n"${leagueName}" Standings\n\n${standingsText}\n\n${SITE_URL}`;

      if (navigator.share) {
        await navigator.share({ text: shareText, title: `${leagueName} Standings` });
      } else {
        const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
        window.open(waUrl, '_blank');
      }
    } catch {
      toast.error('Could not share standings');
    } finally {
      setGenerating(false);
    }
  }, [players, leagueName]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Share2 size={16} className="text-primary" />
            <span className="font-semibold text-foreground text-sm">Share Standings</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Preview card */}
        <div ref={cardRef} className="mx-5 my-4 rounded-xl overflow-hidden" style={{ background: 'linear-gradient(135deg, #0a2e1a 0%, #0d3d22 100%)' }}>
          <div className="p-5">
            {/* Header */}
            <div className="text-center mb-4">
              <p className="text-xs font-bold tracking-widest uppercase mb-1" style={{ color: '#D4AF37' }}>
                NAIJA FAN LEAGUE
              </p>
              <p className="font-display text-xl font-extrabold uppercase text-white leading-tight">
                {leagueName}
              </p>
              <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.6)' }}>Current Standings</p>
            </div>

            {/* Players */}
            {loading ? (
              <div className="flex justify-center py-4">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-2">
                {players.slice(0, 5).map((p) => (
                  <div key={p.rank} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: 'rgba(255,255,255,0.08)' }}>
                    <span className="font-display text-lg font-bold w-6 text-center" style={{ color: p.rank === 1 ? '#D4AF37' : p.rank === 2 ? '#C0C0C0' : p.rank === 3 ? '#CD7F32' : 'rgba(255,255,255,0.5)' }}>
                      {p.rank}
                    </span>
                    <span className="text-lg">{p.flag}</span>
                    <span className="flex-1 text-sm font-semibold text-white truncate">{p.name}</span>
                    <span className="font-display text-base font-bold tabular-nums" style={{ color: '#D4AF37' }}>{p.pts}pts</span>
                  </div>
                ))}
              </div>
            )}

            {/* Footer */}
            <p className="text-center text-xs mt-4" style={{ color: 'rgba(255,255,255,0.4)' }}>
              naijafanleague.com
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 flex gap-3">
          <button
            onClick={handleShare}
            disabled={generating || loading}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white hover:opacity-90 active:scale-95 transition-all disabled:opacity-60"
            style={{ backgroundColor: '#25D366' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
            Share to WhatsApp
          </button>
        </div>
      </div>
    </div>
  );
}
