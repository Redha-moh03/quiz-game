import { DEFAULT_NAMES, LEVELS, RULES_KEY } from "../constants.js";
import { store } from "../storage.js";
import { normalizeRules } from "./rules.js";

export const zeros = (n) => Array(n).fill(0);

export function initialGame() {
  return {
    phase: "setup", // "setup" | "board" | "end"
    rules: normalizeRules(store.get(RULES_KEY)),
    names: DEFAULT_NAMES.slice(0, 2),
    chosen: [], // category ids
    scores: zeros(2),
    turn: 0,
    done: [], // finished tiles: "<category>-<points>"
    log: [], // one entry per finished question (used by undo and the stats)
    bonusKey: null, // the hidden bonus tile(s)
    swaps: [], // teams that used their question swap
  };
}

// a new round with the same teams: scores / board cleared
const fresh = (s, patch) => ({ ...s, scores: zeros(s.names.length), turn: 0, done: [], log: [], swaps: [], fifty: [], finalDone: false, ...patch });

// The whole game as one pure function. Open-question state lives in game/question.js.
export function gameReducer(s, a) {
  switch (a.type) {
    case "LOAD":
      return { ...s, ...a.saved };
    case "SET_NAMES":
      return { ...s, names: a.names };
    case "SET_RULES": {
      const rules = normalizeRules({ ...s.rules, ...a.patch, seconds: { ...s.rules.seconds, ...a.patch.seconds } });
      return { ...s, rules, chosen: s.chosen.slice(0, rules.cats) };
    }
    case "TOGGLE_CAT":
      if (s.chosen.includes(a.id)) return { ...s, chosen: s.chosen.filter((x) => x !== a.id) };
      return s.chosen.length < s.rules.cats ? { ...s, chosen: [...s.chosen, a.id] } : s;
    case "SET_CHOSEN":
      return { ...s, chosen: a.ids.slice(0, s.rules.cats) };
    case "START":
      return fresh(s, { phase: "board", names: a.names, bonusKey: a.bonusKey });
    case "REMATCH":
      return fresh(s, { phase: "board", bonusKey: a.bonusKey });
    case "NEW_GAME":
      return fresh(s, { phase: "setup", chosen: [], bonusKey: null });
    case "ADJUST":
      return { ...s, scores: s.scores.map((v, i) => (i === a.i ? v + a.delta : v)) };
    case "FIFTY":
      return { ...s, fifty: [...(s.fifty || []), a.team] };
    case "SWAP":
      return { ...s, swaps: [...(s.swaps || []), a.team] };
    case "FINAL":
      return {
        ...s,
        scores: s.scores.map((v, i) => v + a.deltas[i]),
        log: [...s.log, { extra: true, final: a.final, deltas: a.deltas }],
        finalDone: s.finalDone || a.final,
      };
    case "END":
      return { ...s, phase: "end" };
    case "FINISH": {
      const e = a.entry; // { key, qid, cat, pts, deltas, outcome }
      if (s.done.includes(e.key)) return s;
      const done = [...s.done, e.key];
      return {
        ...s,
        scores: s.scores.map((v, i) => v + (e.deltas[i] || 0)),
        log: [...s.log, { ...e, turnBefore: s.turn }],
        done,
        turn: (s.turn + 1) % s.names.length,
        phase: done.length >= s.chosen.length * LEVELS.length * (s.rules.ownBoards ? s.names.length : 1) ? "end" : s.phase,
      };
    }
    case "UNDO": {
      const last = s.log[s.log.length - 1];
      if (!last) return s;
      if (last.extra)
        return {
          ...s,
          log: s.log.slice(0, -1),
          scores: s.scores.map((v, i) => v - last.deltas[i]),
          finalDone: last.final ? false : s.finalDone,
        };
      return {
        ...s,
        phase: "board",
        log: s.log.slice(0, -1),
        done: s.done.filter((k) => k !== last.key),
        scores: s.scores.map((v, i) => v - (last.deltas[i] || 0)),
        turn: last.turnBefore,
      };
    }
    default:
      return s;
  }
}

// what is written to localStorage so a refresh does not lose the game
export const persistable = ({ phase, rules, names, chosen, scores, turn, done, log, bonusKey, swaps, fifty, finalDone }) => ({
  phase, rules, names, chosen, scores, turn, done, log, bonusKey, swaps, fifty, finalDone,
});
