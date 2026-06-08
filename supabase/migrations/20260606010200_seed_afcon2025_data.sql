-- Seed: AFCON 2025 Countries & Matches
-- Populates countries and matches tables so the predictions page shows real data.

DO $$
DECLARE
  -- Group A
  v_nigeria    UUID := gen_random_uuid();
  v_guinea_b   UUID := gen_random_uuid();
  v_tanzania   UUID := gen_random_uuid();
  v_tunisia    UUID := gen_random_uuid();

  -- Group B
  v_egypt      UUID := gen_random_uuid();
  v_ghana      UUID := gen_random_uuid();
  v_mozambique UUID := gen_random_uuid();
  v_cape_verde UUID := gen_random_uuid();

  -- Group C
  v_senegal    UUID := gen_random_uuid();
  v_cameroon   UUID := gen_random_uuid();
  v_drc        UUID := gen_random_uuid();
  v_angola     UUID := gen_random_uuid();

  -- Group D
  v_morocco    UUID := gen_random_uuid();
  v_mali       UUID := gen_random_uuid();
  v_zambia     UUID := gen_random_uuid();
  v_comoros    UUID := gen_random_uuid();

  -- Group E
  v_ivory_c    UUID := gen_random_uuid();
  v_algeria    UUID := gen_random_uuid();
  v_burkina    UUID := gen_random_uuid();
  v_equat_g    UUID := gen_random_uuid();

  -- Group F
  v_south_a    UUID := gen_random_uuid();
  v_zimbabwe   UUID := gen_random_uuid();
  v_benin      UUID := gen_random_uuid();
  v_botswana   UUID := gen_random_uuid();

BEGIN

  -- ── Countries ──────────────────────────────────────────────────────────────
  INSERT INTO public.countries (id, name, code, flag_emoji, group_letter) VALUES
    -- Group A
    (v_nigeria,    'Nigeria',         'NGA', '🇳🇬', 'A'),
    (v_guinea_b,   'Guinea-Bissau',   'GNB', '🇬🇼', 'A'),
    (v_tanzania,   'Tanzania',        'TZA', '🇹🇿', 'A'),
    (v_tunisia,    'Tunisia',         'TUN', '🇹🇳', 'A'),
    -- Group B
    (v_egypt,      'Egypt',           'EGY', '🇪🇬', 'B'),
    (v_ghana,      'Ghana',           'GHA', '🇬🇭', 'B'),
    (v_mozambique, 'Mozambique',      'MOZ', '🇲🇿', 'B'),
    (v_cape_verde, 'Cape Verde',      'CPV', '🇨🇻', 'B'),
    -- Group C
    (v_senegal,    'Senegal',         'SEN', '🇸🇳', 'C'),
    (v_cameroon,   'Cameroon',        'CMR', '🇨🇲', 'C'),
    (v_drc,        'DR Congo',        'COD', '🇨🇩', 'C'),
    (v_angola,     'Angola',          'AGO', '🇦🇴', 'C'),
    -- Group D
    (v_morocco,    'Morocco',         'MAR', '🇲🇦', 'D'),
    (v_mali,       'Mali',            'MLI', '🇲🇱', 'D'),
    (v_zambia,     'Zambia',          'ZMB', '🇿🇲', 'D'),
    (v_comoros,    'Comoros',         'COM', '🇰🇲', 'D'),
    -- Group E
    (v_ivory_c,    'Ivory Coast',     'CIV', '🇨🇮', 'E'),
    (v_algeria,    'Algeria',         'ALG', '🇩🇿', 'E'),
    (v_burkina,    'Burkina Faso',    'BFA', '🇧🇫', 'E'),
    (v_equat_g,    'Equatorial Guinea','EQG','🇬🇶', 'E'),
    -- Group F
    (v_south_a,    'South Africa',    'RSA', '🇿🇦', 'F'),
    (v_zimbabwe,   'Zimbabwe',        'ZIM', '🇿🇼', 'F'),
    (v_benin,      'Benin',           'BEN', '🇧🇯', 'F'),
    (v_botswana,   'Botswana',        'BOT', '🇧🇼', 'F')
  ON CONFLICT (code) DO NOTHING;

  -- Re-fetch IDs in case rows already existed (ON CONFLICT DO NOTHING keeps old IDs)
  SELECT id INTO v_nigeria    FROM public.countries WHERE code = 'NGA';
  SELECT id INTO v_guinea_b   FROM public.countries WHERE code = 'GNB';
  SELECT id INTO v_tanzania   FROM public.countries WHERE code = 'TZA';
  SELECT id INTO v_tunisia    FROM public.countries WHERE code = 'TUN';
  SELECT id INTO v_egypt      FROM public.countries WHERE code = 'EGY';
  SELECT id INTO v_ghana      FROM public.countries WHERE code = 'GHA';
  SELECT id INTO v_mozambique FROM public.countries WHERE code = 'MOZ';
  SELECT id INTO v_cape_verde FROM public.countries WHERE code = 'CPV';
  SELECT id INTO v_senegal    FROM public.countries WHERE code = 'SEN';
  SELECT id INTO v_cameroon   FROM public.countries WHERE code = 'CMR';
  SELECT id INTO v_drc        FROM public.countries WHERE code = 'COD';
  SELECT id INTO v_angola     FROM public.countries WHERE code = 'AGO';
  SELECT id INTO v_morocco    FROM public.countries WHERE code = 'MAR';
  SELECT id INTO v_mali       FROM public.countries WHERE code = 'MLI';
  SELECT id INTO v_zambia     FROM public.countries WHERE code = 'ZMB';
  SELECT id INTO v_comoros    FROM public.countries WHERE code = 'COM';
  SELECT id INTO v_ivory_c    FROM public.countries WHERE code = 'CIV';
  SELECT id INTO v_algeria    FROM public.countries WHERE code = 'ALG';
  SELECT id INTO v_burkina    FROM public.countries WHERE code = 'BFA';
  SELECT id INTO v_equat_g    FROM public.countries WHERE code = 'EQG';
  SELECT id INTO v_south_a    FROM public.countries WHERE code = 'RSA';
  SELECT id INTO v_zimbabwe   FROM public.countries WHERE code = 'ZIM';
  SELECT id INTO v_benin      FROM public.countries WHERE code = 'BEN';
  SELECT id INTO v_botswana   FROM public.countries WHERE code = 'BOT';

  -- ── Matches — Matchday 1 (matches 1-12) ────────────────────────────────────
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    -- Group A MD1
    (gen_random_uuid(),  1, v_nigeria,    v_guinea_b,   '2025-12-21 17:00:00+00', 'Group Stage', 'A'),
    (gen_random_uuid(),  2, v_tanzania,   v_tunisia,    '2025-12-21 20:00:00+00', 'Group Stage', 'A'),
    -- Group B MD1
    (gen_random_uuid(),  3, v_egypt,      v_mozambique, '2025-12-22 14:00:00+00', 'Group Stage', 'B'),
    (gen_random_uuid(),  4, v_ghana,      v_cape_verde, '2025-12-22 17:00:00+00', 'Group Stage', 'B'),
    -- Group C MD1
    (gen_random_uuid(),  5, v_senegal,    v_angola,     '2025-12-22 20:00:00+00', 'Group Stage', 'C'),
    (gen_random_uuid(),  6, v_cameroon,   v_drc,        '2025-12-23 14:00:00+00', 'Group Stage', 'C'),
    -- Group D MD1
    (gen_random_uuid(),  7, v_morocco,    v_comoros,    '2025-12-23 17:00:00+00', 'Group Stage', 'D'),
    (gen_random_uuid(),  8, v_mali,       v_zambia,     '2025-12-23 20:00:00+00', 'Group Stage', 'D'),
    -- Group E MD1
    (gen_random_uuid(),  9, v_ivory_c,    v_equat_g,    '2025-12-24 14:00:00+00', 'Group Stage', 'E'),
    (gen_random_uuid(), 10, v_algeria,    v_burkina,    '2025-12-24 17:00:00+00', 'Group Stage', 'E'),
    -- Group F MD1
    (gen_random_uuid(), 11, v_south_a,    v_botswana,   '2025-12-24 20:00:00+00', 'Group Stage', 'F'),
    (gen_random_uuid(), 12, v_zimbabwe,   v_benin,      '2025-12-25 14:00:00+00', 'Group Stage', 'F')
  ON CONFLICT (match_number) DO NOTHING;

  -- ── Matches — Matchday 2 (matches 13-24) ───────────────────────────────────
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    -- Group A MD2
    (gen_random_uuid(), 13, v_nigeria,    v_tanzania,   '2025-12-28 17:00:00+00', 'Group Stage', 'A'),
    (gen_random_uuid(), 14, v_guinea_b,   v_tunisia,    '2025-12-28 20:00:00+00', 'Group Stage', 'A'),
    -- Group B MD2
    (gen_random_uuid(), 15, v_egypt,      v_ghana,      '2025-12-29 14:00:00+00', 'Group Stage', 'B'),
    (gen_random_uuid(), 16, v_mozambique, v_cape_verde, '2025-12-29 17:00:00+00', 'Group Stage', 'B'),
    -- Group C MD2
    (gen_random_uuid(), 17, v_senegal,    v_cameroon,   '2025-12-29 20:00:00+00', 'Group Stage', 'C'),
    (gen_random_uuid(), 18, v_drc,        v_angola,     '2025-12-30 14:00:00+00', 'Group Stage', 'C'),
    -- Group D MD2
    (gen_random_uuid(), 19, v_morocco,    v_mali,       '2025-12-30 17:00:00+00', 'Group Stage', 'D'),
    (gen_random_uuid(), 20, v_zambia,     v_comoros,    '2025-12-30 20:00:00+00', 'Group Stage', 'D'),
    -- Group E MD2
    (gen_random_uuid(), 21, v_ivory_c,    v_algeria,    '2025-12-31 14:00:00+00', 'Group Stage', 'E'),
    (gen_random_uuid(), 22, v_burkina,    v_equat_g,    '2025-12-31 17:00:00+00', 'Group Stage', 'E'),
    -- Group F MD2
    (gen_random_uuid(), 23, v_south_a,    v_zimbabwe,   '2025-12-31 20:00:00+00', 'Group Stage', 'F'),
    (gen_random_uuid(), 24, v_benin,      v_botswana,   '2026-01-01 14:00:00+00', 'Group Stage', 'F')
  ON CONFLICT (match_number) DO NOTHING;

  -- ── Matches — Matchday 3 (matches 25-36) ───────────────────────────────────
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    -- Group A MD3
    (gen_random_uuid(), 25, v_nigeria,    v_tunisia,    '2026-01-04 17:00:00+00', 'Group Stage', 'A'),
    (gen_random_uuid(), 26, v_guinea_b,   v_tanzania,   '2026-01-04 17:00:00+00', 'Group Stage', 'A'),
    -- Group B MD3
    (gen_random_uuid(), 27, v_egypt,      v_cape_verde, '2026-01-05 17:00:00+00', 'Group Stage', 'B'),
    (gen_random_uuid(), 28, v_ghana,      v_mozambique, '2026-01-05 17:00:00+00', 'Group Stage', 'B'),
    -- Group C MD3
    (gen_random_uuid(), 29, v_senegal,    v_drc,        '2026-01-06 17:00:00+00', 'Group Stage', 'C'),
    (gen_random_uuid(), 30, v_cameroon,   v_angola,     '2026-01-06 17:00:00+00', 'Group Stage', 'C'),
    -- Group D MD3
    (gen_random_uuid(), 31, v_morocco,    v_zambia,     '2026-01-07 17:00:00+00', 'Group Stage', 'D'),
    (gen_random_uuid(), 32, v_mali,       v_comoros,    '2026-01-07 17:00:00+00', 'Group Stage', 'D'),
    -- Group E MD3
    (gen_random_uuid(), 33, v_ivory_c,    v_burkina,    '2026-01-08 17:00:00+00', 'Group Stage', 'E'),
    (gen_random_uuid(), 34, v_algeria,    v_equat_g,    '2026-01-08 17:00:00+00', 'Group Stage', 'E'),
    -- Group F MD3
    (gen_random_uuid(), 35, v_south_a,    v_benin,      '2026-01-09 17:00:00+00', 'Group Stage', 'F'),
    (gen_random_uuid(), 36, v_zimbabwe,   v_botswana,   '2026-01-09 17:00:00+00', 'Group Stage', 'F')
  ON CONFLICT (match_number) DO NOTHING;

  -- ── Matches — Round of 16 (matches 37-44) ──────────────────────────────────
  -- Placeholder teams (TBD) — use Nigeria vs Morocco as representative fixtures
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    (gen_random_uuid(), 37, v_nigeria,  v_morocco,   '2026-01-13 17:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 38, v_senegal,  v_egypt,     '2026-01-13 20:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 39, v_ivory_c,  v_cameroon,  '2026-01-14 17:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 40, v_ghana,    v_mali,      '2026-01-14 20:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 41, v_algeria,  v_drc,       '2026-01-15 17:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 42, v_south_a,  v_tunisia,   '2026-01-15 20:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 43, v_burkina,  v_angola,    '2026-01-16 17:00:00+00', 'Round of 16', NULL),
    (gen_random_uuid(), 44, v_cape_verde, v_zambia,  '2026-01-16 20:00:00+00', 'Round of 16', NULL)
  ON CONFLICT (match_number) DO NOTHING;

  -- ── Matches — Quarter-Finals (matches 45-48) ───────────────────────────────
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    (gen_random_uuid(), 45, v_nigeria,  v_senegal,   '2026-01-20 17:00:00+00', 'Quarter-Final', NULL),
    (gen_random_uuid(), 46, v_ivory_c,  v_ghana,     '2026-01-20 20:00:00+00', 'Quarter-Final', NULL),
    (gen_random_uuid(), 47, v_morocco,  v_algeria,   '2026-01-21 17:00:00+00', 'Quarter-Final', NULL),
    (gen_random_uuid(), 48, v_cameroon, v_egypt,     '2026-01-21 20:00:00+00', 'Quarter-Final', NULL)
  ON CONFLICT (match_number) DO NOTHING;

  -- ── Matches — Semi-Finals (matches 49-50) ──────────────────────────────────
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    (gen_random_uuid(), 49, v_nigeria,  v_ivory_c,   '2026-01-25 17:00:00+00', 'Semi-Final', NULL),
    (gen_random_uuid(), 50, v_morocco,  v_cameroon,  '2026-01-25 20:00:00+00', 'Semi-Final', NULL)
  ON CONFLICT (match_number) DO NOTHING;

  -- ── Matches — 3rd Place & Final (matches 51-52) ────────────────────────────
  INSERT INTO public.matches (id, match_number, team_a_id, team_b_id, kickoff_time, stage, group_letter) VALUES
    (gen_random_uuid(), 51, v_ivory_c,  v_cameroon,  '2026-01-28 17:00:00+00', '3rd Place',  NULL),
    (gen_random_uuid(), 52, v_nigeria,  v_morocco,   '2026-01-29 17:00:00+00', 'Final',      NULL)
  ON CONFLICT (match_number) DO NOTHING;

EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'Seed data error: %', SQLERRM;
END $$;
