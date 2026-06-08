'use client';
import React, { useState, useEffect } from 'react';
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

interface TrophyCardProps {
  leagueId: string;
  leagueName: string;
  onDismiss: () => void;
}

export default function TrophyCard({ leagueId, leagueName, onDismiss }: TrophyCardProps) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from('players')
          .select('display_name, total_points, countries(flag_emoji)')
          .eq('league_id', leagueId)
          .order('total_points', { ascending: false })
          .limit(3);

        if (data && data.length > 0) {
          setPlayers(data.map((p: any, i: number) => ({
            rank: i + 1,
            name: p.display_name,
            flag: (p.countries as any)?.flag_emoji ?? '🏳️',
            pts: p.total_points ?? 0,
          })));
        }
      } catch { /* ignore */ }
      finally { setLoading(false); }
    };
    fetchPlayers();
  }, [leagueId]);

  const handleShare = async () => {
    setSharing(true);
    try {
      const top3 = players.slice(0, 3);
      const text = `🏆 FINAL STANDINGS\n"${leagueName}"\n\n${top3.map((p) => `${p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : '🥉'} ${p.flag} ${p.name} — ${p.pts}pts`).join('\n')}\n\n${SITE_URL}`;
      if (navigator.share) {
        await navigator.share({ text, title: `${leagueName} Final Standings` });
      } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
      }
    } catch { toast.error('Could not share'); }
    finally { setSharing(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl" style={{ background: 'linear-gradient(135deg, #0a2e1a 0%, #0d3d22 100%)', border: '2px solid #D4AF37' }}>
        {/* Close */}
        <div className="flex justify-end p-3">
          <button onClick={onDismiss} className="p-1.5 rounded-lg text-white/60 hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 pb-6">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="text-5xl mb-3">🏆</div>
            <p className="font-display text-3xl font-extrabold uppercase tracking-wide" style={{ color: '#D4AF37' }}>
              FINAL STANDINGS
            </p>
            <p className="font-display text-xl font-bold text-white uppercase mt-1">{leagueName}</p>
          </div>

          {/* Top 3 */}
          {loading ? (
            <div className="flex justify-center py-6">
              <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            </div>
          ) : (
            <div className="space-y-3 mb-6">
              {players.slice(0, 3).map((p) => (
                <div key={p.rank} className="flex items-center gap-3 rounded-xl px-4 py-3" style={{ background: p.rank === 1 ? 'rgba(212,175,55,0.15)' : 'rgba(255,255,255,0.08)', border: p.rank === 1 ? '1px solid rgba(212,175,55,0.4)' : '1px solid rgba(255,255,255,0.1)' }}>
                  <span className="text-2xl">{p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : '🥉'}</span>
                  <span className="text-xl">{p.flag}</span>
                  <span className="flex-1 font-semibold text-white truncate">{p.name}</span>
                  <span className="font-display text-xl font-extrabold tabular-nums" style={{ color: '#D4AF37' }}>{p.pts}pts</span>
                </div>
              ))}
            </div>
          )}

          {/* Footer */}
          <p className="text-center text-xs mb-5" style={{ color: 'rgba(255,255,255,0.4)' }}>naijafanleague.com</p>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={handleShare}
              disabled={sharing}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white hover:opacity-90 active:scale-95 transition-all disabled:opacity-60"
              style={{ backgroundColor: '#25D366' }}
            >
              <Share2 size={14} />
              Share to WhatsApp
            </button>
            <button
              onClick={onDismiss}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm border border-white/20 text-white/70 hover:text-white hover:border-white/40 transition-all"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
