import { LEVELS, MAX_CATS, MIN_CATS } from "../constants.js";

export const DEFAULT_RULES = {
  cats: 6,
  ownBoards: true, // every team has its own set of questions
  halfSteal: false, // stealing is worth half
  seconds: Object.fromEntries(LEVELS.map((l) => [l.points, l.seconds])),
  penalty: 0, // % of the points taken from a team that answers wrong (0 = no penalty)
  bonus: "off", // hidden tile: "off" | "double" | "wager"
};

const clamp = (n, lo, hi, fallback) => {
  n = Number(n);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : fallback;
};

// always returns a complete, valid rules object (also for old saves / hand edited localStorage)
export function normalizeRules(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    cats: clamp(r.cats, MIN_CATS, MAX_CATS, DEFAULT_RULES.cats),
    seconds: Object.fromEntries(LEVELS.map((l) => [l.points, clamp(r.seconds?.[l.points], 5, 300, l.seconds)])),
    ownBoards: r.ownBoards !== false,
    halfSteal: r.halfSteal === true,
    penalty: [0, 50, 100].includes(Number(r.penalty)) ? Number(r.penalty) : 0,
    bonus: ["off", "double", "wager"].includes(r.bonus) ? r.bonus : "off",
  };
}
