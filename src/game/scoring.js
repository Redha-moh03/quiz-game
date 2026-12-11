// How many points a question is worth right now: normal, doubled, or the amount the team bet.
export const effectiveValue = (points, bonus, wager) =>
  bonus === "wager" ? (wager ?? 0) : bonus === "double" ? points * 2 : points;

// Score change per team when a question is closed.
//   winner     team index that got it right (or null)
//   missed     team indexes that answered wrong
//   value      points of the question
//   penaltyPct % of the value taken from a wrong team (ignored for a wager, where a wrong answer loses the whole bet)
export function computeDeltas({ teams, winner = null, missed = [], value, penaltyPct = 0, wager = false }) {
  const d = Array(teams).fill(0);
  if (winner != null) d[winner] += value;
  const loss = wager ? value : Math.round((value * penaltyPct) / 100);
  for (const i of missed) if (i !== winner) d[i] -= loss;
  return d;
}
