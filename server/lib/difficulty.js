import { LEVELS } from "./levels.js";

// share of games in which a question of this level is expected to be answered correctly
export const TARGET = { 200: 0.75, 400: 0.5, 600: 0.25 };

export function suggestLevel(rate) {
  let best = LEVELS[0];
  for (const p of LEVELS) if (Math.abs(rate - TARGET[p]) < Math.abs(rate - TARGET[best])) best = p;
  return best;
}

// returns null when the question looks fine, otherwise { rate, suggest, dist }
export function review({ points, asked, correct = 0 }, minAsked = 3, gap = 0.25) {
  if (!asked || asked < minAsked) return null;
  const rate = correct / asked;
  const dist = Math.abs(rate - TARGET[points]);
  const suggest = suggestLevel(rate);
  return dist >= gap && suggest !== points ? { rate, suggest, dist } : null;
}
