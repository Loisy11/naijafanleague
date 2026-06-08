// Predictor Rank System — Feature 5

export interface PredictorTier {
  name: string;
  minScore: number;
  maxScore: number;
  color: string;
  bgColor: string;
  textColor: string;
}

export const PREDICTOR_TIERS: PredictorTier[] = [
  { name: 'Street Predictor', minScore: 0, maxScore: 99, color: 'gray', bgColor: 'bg-gray-500/15', textColor: 'text-gray-400' },
  { name: 'Match Reader', minScore: 100, maxScore: 249, color: 'blue', bgColor: 'bg-blue-500/15', textColor: 'text-blue-400' },
  { name: 'Football Analyst', minScore: 250, maxScore: 449, color: 'green', bgColor: 'bg-emerald-500/15', textColor: 'text-emerald-400' },
  { name: 'Tactical Genius', minScore: 450, maxScore: 649, color: 'purple', bgColor: 'bg-purple-500/15', textColor: 'text-purple-400' },
  { name: 'Football Prophet', minScore: 650, maxScore: 849, color: 'orange', bgColor: 'bg-orange-500/15', textColor: 'text-orange-400' },
  { name: 'Naija Oracle', minScore: 850, maxScore: Infinity, color: 'gold', bgColor: 'bg-amber-400/15', textColor: 'text-amber-400' },
];

export function calculateRankScore(
  accuracyPct: number,
  exactScoreRate: number,
  matchesPredicted: number,
  totalMatchesPlayed: number
): number {
  const participationRate = matchesPredicted / Math.max(totalMatchesPlayed, 1);
  const participationMultiplier = 0.5 + participationRate * 0.5;
  return ((accuracyPct * 50) + (exactScoreRate * 30)) * participationMultiplier;
}

export function getTierForScore(score: number): PredictorTier {
  for (let i = PREDICTOR_TIERS.length - 1; i >= 0; i--) {
    if (score >= PREDICTOR_TIERS[i].minScore) return PREDICTOR_TIERS[i];
  }
  return PREDICTOR_TIERS[0];
}

export function getNextTier(currentTier: PredictorTier): PredictorTier | null {
  const idx = PREDICTOR_TIERS.findIndex((t) => t.name === currentTier.name);
  return idx < PREDICTOR_TIERS.length - 1 ? PREDICTOR_TIERS[idx + 1] : null;
}

export function getProgressToNextTier(score: number): { pointsAway: number; percentage: number; nextTierName: string | null } {
  const currentTier = getTierForScore(score);
  const nextTier = getNextTier(currentTier);
  if (!nextTier) return { pointsAway: 0, percentage: 100, nextTierName: null };
  const range = nextTier.minScore - currentTier.minScore;
  const progress = score - currentTier.minScore;
  return {
    pointsAway: nextTier.minScore - score,
    percentage: Math.min(100, Math.round((progress / range) * 100)),
    nextTierName: nextTier.name,
  };
}

export function isGhost(
  playerPredictions: { match_id: string }[],
  pastMatches: { id: string; is_final: boolean; kickoff_time: string }[]
): boolean {
  const lastThree = pastMatches
    .filter((m) => m.is_final)
    .sort((a, b) => new Date(b.kickoff_time).getTime() - new Date(a.kickoff_time).getTime())
    .slice(0, 3);

  if (lastThree.length < 3) return false;

  return lastThree.every(
    (m) => !playerPredictions.find((p) => p.match_id === m.id)
  );
}

export function calculatePointsWithSuperpower(
  basePoints: number,
  predictedA: number,
  predictedB: number,
  resultA: number,
  resultB: number,
  superpower: string | null
): number {
  if (superpower === 'double_down') {
    return basePoints > 0 ? basePoints * 2 : 0;
  }
  if (superpower === 'shield') {
    return basePoints > 0 ? basePoints : 0;
  }
  if (superpower === 'exact_score_lock') {
    const isExact = predictedA === resultA && predictedB === resultB;
    if (isExact) {
      const resultBonus = Math.sign(predictedA - predictedB) === Math.sign(resultA - resultB) ? 3 : 0;
      return resultBonus + 9;
    }
  }
  return basePoints;
}
