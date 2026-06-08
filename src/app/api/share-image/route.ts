import { NextRequest, NextResponse } from 'next/server';
import satori from 'satori';
import sharp from 'sharp';
import { createElement } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────
interface Player {
  rank: number;
  name: string;
  flag: string;
  countryName: string;
  pts: number;
}

interface ShareImagePayload {
  leagueName: string;
  matchday: number;
  phase?: string;
  leagueCode?: string;
  players: Player[];
}

// ── Rank badge colours (inline styles only — Satori doesn't support Tailwind) ─
const RANK_BG = ['#D4AF37', '#A8A9AD', '#CD7F32', '#1e293b', '#1e293b'];
const RANK_FG = ['#0a0a0a', '#0a0a0a', '#0a0a0a', '#f8fafc', '#f8fafc'];

// ── Card JSX (all inline styles — Satori requirement) ─────────────────────────
function buildCard(data: ShareImagePayload) {
  const { leagueName, matchday, phase = 'Group Stage', leagueCode = '', players } = data;
  const top5 = players.slice(0, 5);

  return createElement(
    'div',
    {
      style: {
        width: '1080px',
        height: '1350px',
        background: 'linear-gradient(160deg, #0f172a 0%, #1e293b 60%, #0f172a 100%)',
        display: 'flex',
        flexDirection: 'column',
        padding: '64px',
        fontFamily: 'Inter',
        position: 'relative',
      },
    },
    // Top accent bar
    createElement('div', {
      style: {
        width: '100%',
        height: '6px',
        background: 'linear-gradient(90deg, #22c55e, #16a34a)',
        borderRadius: '3px',
        marginBottom: '52px',
      },
    }),

    // Header row
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '48px',
        },
      },
      // Left: branding + league name
      createElement(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        createElement('div', {
          style: {
            fontSize: '22px',
            fontWeight: 700,
            color: '#22c55e',
            letterSpacing: '0.15em',
            textTransform: 'uppercase',
          },
        }, 'NaijaFanLeague · 2026 FIFA World Cup'),
        createElement('div', {
          style: {
            fontSize: '64px',
            fontWeight: 900,
            color: '#f8fafc',
            textTransform: 'uppercase',
            lineHeight: 1.05,
            letterSpacing: '-0.02em',
            maxWidth: '700px',
          },
        }, leagueName),
        createElement('div', {
          style: {
            fontSize: '22px',
            color: '#94a3b8',
            marginTop: '4px',
          },
        }, phase),
      ),
      // Right: matchday badge
      createElement(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            background: 'rgba(34,197,94,0.12)',
            border: '2px solid rgba(34,197,94,0.35)',
            borderRadius: '20px',
            padding: '20px 28px',
          },
        },
        createElement('div', {
          style: {
            fontSize: '56px',
            fontWeight: 900,
            color: '#22c55e',
            lineHeight: 1,
            letterSpacing: '-0.03em',
          },
        }, `MD${matchday}`),
        createElement('div', {
          style: { fontSize: '20px', color: '#94a3b8', marginTop: '4px' },
        }, 'Matchday'),
      ),
    ),

    // Section label
    createElement('div', {
      style: {
        fontSize: '20px',
        fontWeight: 700,
        color: '#64748b',
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
        marginBottom: '24px',
      },
    }, '🏆  Top 5 Standings'),

    // Player rows
    createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: '20px', flex: 1 } },
      ...top5.map((player, i) =>
        createElement(
          'div',
          {
            key: `p-${i}`,
            style: {
              display: 'flex',
              alignItems: 'center',
              gap: '28px',
              background: i === 0
                ? 'linear-gradient(90deg, rgba(212,175,55,0.18) 0%, rgba(212,175,55,0.06) 100%)'
                : 'rgba(255,255,255,0.04)',
              border: i === 0
                ? '1.5px solid rgba(212,175,55,0.45)'
                : '1.5px solid rgba(255,255,255,0.08)',
              borderRadius: '20px',
              padding: '28px 36px',
            },
          },
          // Rank badge
          createElement(
            'div',
            {
              style: {
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: RANK_BG[i] ?? '#1e293b',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '26px',
                fontWeight: 900,
                color: RANK_FG[i] ?? '#f8fafc',
                flexShrink: 0,
              },
            },
            String(i + 1),
          ),
          // Flag
          createElement('div', {
            style: { fontSize: '52px', flexShrink: 0, lineHeight: 1 },
          }, player.flag),
          // Name + country
          createElement(
            'div',
            { style: { display: 'flex', flexDirection: 'column', flex: 1, gap: '4px' } },
            createElement('div', {
              style: {
                fontSize: '34px',
                fontWeight: 800,
                color: i === 0 ? '#D4AF37' : '#f8fafc',
                lineHeight: 1.1,
              },
            }, player.name),
            createElement('div', {
              style: { fontSize: '22px', color: '#64748b' },
            }, player.countryName),
          ),
          // Points
          createElement(
            'div',
            { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 } },
            createElement('div', {
              style: {
                fontSize: '56px',
                fontWeight: 900,
                color: i === 0 ? '#D4AF37' : '#f8fafc',
                lineHeight: 1,
                letterSpacing: '-0.03em',
              },
            }, String(player.pts)),
            createElement('div', {
              style: { fontSize: '20px', color: '#64748b', marginTop: '2px' },
            }, 'pts'),
          ),
        ),
      ),
    ),

    // Footer
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: '48px',
          paddingTop: '32px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
        },
      },
      createElement(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
        createElement('div', { style: { fontSize: '20px', color: '#64748b' } }, 'Join this league'),
        createElement('div', {
          style: {
            fontSize: '32px',
            fontWeight: 900,
            color: '#22c55e',
            letterSpacing: '0.15em',
          },
        }, leagueCode || 'naijafanleague.com'),
      ),
      createElement(
        'div',
        { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' } },
        createElement('div', {
          style: {
            fontSize: '26px',
            fontWeight: 800,
            color: '#f8fafc',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          },
        }, 'naijafanleague.com'),
        createElement('div', { style: { fontSize: '18px', color: '#64748b' } }, 'Create your league · Free'),
      ),
    ),

    // Bottom accent bar
    createElement('div', {
      style: {
        width: '100%',
        height: '6px',
        background: 'linear-gradient(90deg, #22c55e, #16a34a)',
        borderRadius: '3px',
        marginTop: '40px',
      },
    }),
  );
}

// ── Route handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const body: ShareImagePayload = await req.json();

    if (!body.leagueName || !body.players?.length) {
      return NextResponse.json({ error: 'leagueName and players are required' }, { status: 400 });
    }

    // Fetch Inter font — use bunny.net CDN as a reliable alternative
    const fontBase = 'https://fonts.bunny.net/inter/files';
    let interRegular: ArrayBuffer | undefined;
    let interBold: ArrayBuffer | undefined;
    let interBlack: ArrayBuffer | undefined;

    try {
      [interRegular, interBold, interBlack] = await Promise.all([
        fetch(`${fontBase}/inter-latin-400-normal.woff`).then((r) => {
          if (!r.ok) throw new Error(`Font fetch failed: ${r.status}`);
          return r.arrayBuffer();
        }),
        fetch(`${fontBase}/inter-latin-700-normal.woff`).then((r) => {
          if (!r.ok) throw new Error(`Font fetch failed: ${r.status}`);
          return r.arrayBuffer();
        }),
        fetch(`${fontBase}/inter-latin-900-normal.woff`).then((r) => {
          if (!r.ok) throw new Error(`Font fetch failed: ${r.status}`);
          return r.arrayBuffer();
        }),
      ]);
    } catch {
      // Fallback: try Google Fonts static CDN
      [interRegular, interBold, interBlack] = await Promise.all([
        fetch('https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff')
          .then((r) => r.arrayBuffer()),
        fetch('https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuI6fAZ9hiJ-Ek-_EeA.woff')
          .then((r) => r.arrayBuffer()),
        fetch('https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuBWfAZ9hiJ-Ek-_EeA.woff')
          .then((r) => r.arrayBuffer()),
      ]);
    }

    const svg = await satori(buildCard(body), {
      width: 1080,
      height: 1350,
      fonts: [
        { name: 'Inter', data: interRegular!, weight: 400, style: 'normal' },
        { name: 'Inter', data: interBold!, weight: 700, style: 'normal' },
        { name: 'Inter', data: interBlack!, weight: 900, style: 'normal' },
      ],
    });

    // Convert SVG → PNG using sharp (Node.js native, no WASM)
    const pngBuffer = await sharp(Buffer.from(svg))
      .png()
      .toBuffer();

    return new NextResponse(pngBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Content-Disposition': `attachment; filename="naijafanleague-matchday${body.matchday ?? ''}.png"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[share-image] generation error:', err);
    return NextResponse.json({ error: 'Image generation failed' }, { status: 500 });
  }
}
