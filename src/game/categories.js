import { LEVELS } from "../constants.js";

// a category can be played only if it has at least one question on every level
export const isReady = (c) => c.counts[200] > 0 && c.counts[400] > 0 && c.counts[600] > 0;

export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// `count` random ready categories, spread over as many different groups as possible
export function randomPicks(categories, count, rng = Math.random) {
  const lists = new Map();
  for (const c of shuffle(categories.filter(isReady), rng)) {
    const g = c.groupKey || "_other";
    if (!lists.has(g)) lists.set(g, []);
    lists.get(g).push(c.id);
  }
  const cols = shuffle([...lists.values()], rng);
  const picks = [];
  for (let round = 0; picks.length < count && cols.some((l) => l.length > round); round++)
    for (const l of cols) if (l[round] && picks.length < count) picks.push(l[round]);
  return picks;
}

// the hidden bonus tile: one random "<category>-<points>" key of the board
export function pickBonusKey(chosen, rng = Math.random) {
  if (!chosen.length) return null;
  const cat = chosen[Math.floor(rng() * chosen.length)];
  const lvl = LEVELS[Math.floor(rng() * LEVELS.length)];
  return `${cat}-${lvl.points}`;
}
