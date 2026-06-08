export const RANK_UP = [
  'You are eating. Up {n} spots.',
  'The table is shifting. {name} is rising.',
  'Do not sleep on {name}.',
  'Up {n}. {name} is not here to play.',
  '{name} climbing. Somebody check on them.',
];

export const RANK_DOWN = [
  'You are chopping L. Down {n}.',
  '{name} is falling. Somebody help them.',
  'Down {n} spots. {name} needs to wake up.',
  'The table has spoken about {name}.',
  '{name} needs to find their feet.',
];

export const EXACT_SCORE = [
  '{name} predicted the exact score. Wizard.',
  'Exact score from {name}. Did not come to play.',
  '{name} knows ball. Exactly.',
];

export const NO_PREDICTION = [
  '{name} did not predict this match. Ghost energy.',
  'No prediction from {name}. Are they watching?',
];

export const SUPERPOWER_WIN = [
  '{name} activated Double Down and it paid off.',
  'Exact Score Lock from {name}. Maximum points.',
  '{name} used Shield wisely this round.',
];

export const MATCHDAY_MVP = [
  '{name} is the Matchday {n} MVP. {points} points this round.',
  'Matchday {n} belongs to {name}. {points} points. Respect.',
];

export function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? ''));
}
