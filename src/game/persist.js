import { MAX_CATS, MIN_CATS, SAVE_KEY } from "../constants.js";
import { store } from "../storage.js";
import { normalizeRules } from "./rules.js";
import { zeros } from "./reducer.js";

// older saves stored { team, pts } per log entry instead of the per-team score changes
const upgradeEntry = (e, teams) =>
  e.deltas
    ? e
    : { ...e, deltas: Object.assign(zeros(teams), e.team != null ? { [e.team]: e.pts } : {}), outcome: e.team != null ? "correct" : "missed" };

// the saved game from localStorage, or null if there is none / it no longer matches the categories
export function readSavedGame(categories) {
  const s = store.get(SAVE_KEY);
  if (!s || !["board", "end"].includes(s.phase)) return null;
  const ids = new Set(categories.map((c) => c.id));
  const ok =
    Array.isArray(s.chosen) && s.chosen.length >= MIN_CATS && s.chosen.length <= MAX_CATS && s.chosen.every((id) => ids.has(id)) &&
    Array.isArray(s.names) && Array.isArray(s.scores) && s.names.length === s.scores.length;
  if (!ok) return null;
  return {
    phase: s.phase,
    rules: { ...normalizeRules(s.rules), cats: s.chosen.length, ownBoards: s.rules?.ownBoards === true },
    names: s.names,
    chosen: s.chosen,
    scores: s.scores,
    turn: s.turn || 0,
    done: Array.isArray(s.done) ? s.done : [],
    log: (Array.isArray(s.log) ? s.log : []).map((e) => upgradeEntry(e, s.names.length)),
    bonusKey: s.bonusKey || null,
    finalDone: s.finalDone === true,
    fifty: Array.isArray(s.fifty) ? s.fifty : [],
    swaps: Array.isArray(s.swaps) ? s.swaps : [],
  };
}
