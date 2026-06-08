-- Reschedule all matches to future dates so predictions are open.
-- Shifts every kickoff_time forward by ~6 months (180 days) from its original date,
-- placing Matchday 1 around 2026-06-20 and the Final around 2026-07-29.
-- Also resets is_final = false and clears result_a / result_b so matches appear open.

UPDATE public.matches
SET
  kickoff_time = kickoff_time + INTERVAL '180 days',
  is_final     = false,
  result_a     = NULL,
  result_b     = NULL;
