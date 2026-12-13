import { useEffect, useReducer, useRef } from "react";
import { api } from "../api.js";
import { isTicking, openQuestion, questionReducer, secondsLeft } from "../game/question.js";
import { pickQuestion, tileKey } from "../game/picks.js";
import { computeDeltas } from "../game/scoring.js";
import { sound } from "../sound.js";
import { useTick } from "./useTick.js";

const NO_QUESTION = { id: null, q: "لا توجد أسئلة هنا بعد", a: "—" };

// Everything about the question that is open: picking it, the countdown, the secret-word phone flow,
// the bonus tile and marking who answered right / wrong.
//   onFinish(entry) is called once when the question is closed with a result.
export function useQuestion({ game, dispatch: gameDispatch, questions, used, onFinish, onRecycle }) {
  const { rules, names, scores, turn, bonusKey } = game;
  const [cur, dispatch] = useReducer(questionReducer, null);
  const seq = useRef(0); // ignores answers of requests that belong to a question that is already closed

  const running = isTicking(cur);
  useTick(running);
  const left = cur ? secondsLeft(cur, Date.now()) : 0; // computed from a deadline, so it never drifts

  useEffect(() => {
    if (!running) return;
    if (left === 0) sound.end();
    else if (left <= 5) sound.tick();
  }, [left, running]);

  // secret word: poll until the phone has opened it, then the timer starts
  const token = cur?.token;
  const waiting = Boolean(token) && cur?.phase === "waiting";
  useEffect(() => {
    if (!waiting) return;
    let stop = false;
    const t = setInterval(async () => {
      try {
        const s = await api.revealStatus(token);
        if (!stop && s.viewed) dispatch({ type: "STARTED", now: Date.now() });
      } catch {
        /* keep polling */
      }
    }, 1500);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [waiting, token]);

  const open = async (catId, level) => {
    const pool = questions[catId]?.[level.points] || [];
    const key = tileKey(rules.ownBoards, turn, catId, level.points);
    const kept = pool.find((x) => x.id === used.held(key));
    const { item, recycled } = kept ? { item: kept, recycled: false } : pickQuestion(pool, used.exclude());
    if (recycled) {
      used.recycle(pool.map((x) => x.id));
      onRecycle?.(catId, level);
    }
    const it = item || NO_QUESTION;
    const bonus = rules.bonus !== "off" && [].concat(bonusKey).includes(key) ? rules.bonus : null;
    const mine = ++seq.current;
    dispatch({ type: "OPEN", cur: openQuestion({ cat: catId, level, seconds: rules.seconds[level.points], item: it, bonus, turn, now: Date.now() }) });
    if (it.id) {
      used.peek(it.id);
      used.hold(key, it.id);
    }
    if (!it.secret) return;
    try {
      const { token } = await api.createReveal(it.id);
      if (seq.current === mine) dispatch({ type: "TOKEN", token });
    } catch (e) {
      if (seq.current === mine) dispatch({ type: "ERROR", error: e.message });
    }
  };

  const close = () => {
    seq.current++;
    dispatch({ type: "CLOSE" });
  };

  const reveal = async () => {
    if (!cur || cur.phase === "answer" || cur.phase === "wager") return;
    if (cur.secret && cur.a === undefined) {
      if (!cur.token) return;
      const mine = seq.current;
      try {
        const r = await api.revealAnswer(cur.token);
        if (seq.current === mine) dispatch({ type: "ANSWER", now: Date.now(), data: { q: r.q, a: r.a, img: r.img, media: r.media } });
      } catch (e) {
        if (seq.current === mine) dispatch({ type: "ERROR", error: e.message });
      }
      return;
    }
    dispatch({ type: "ANSWER", now: Date.now() });
  };

  // closes the question: `winner` is a team index or null (nobody)
  const finish = (winner, missed = cur.missed) => {
    if (!cur) return;
    const deltas = computeDeltas({
      teams: names.length, winner, missed, value: cur.value ?? 0, penaltyPct: rules.penalty, wager: cur.bonus === "wager",
    });
    if (rules.halfSteal && cur.bonus !== "wager" && winner != null && winner !== cur.turn)
      deltas[winner] = Math.round(deltas[winner] / 2);
    if (cur.doubled && winner === cur.turn) deltas[winner] *= 2;
    if (cur.id) used.commit(cur.id);
    used.release(tileKey(rules.ownBoards, cur.turn, cur.cat, cur.level.points));
    seq.current++;
    onFinish({ ...(cur.doubled && { doubled: cur.turn }), key: tileKey(rules.ownBoards, cur.turn, cur.cat, cur.level.points), qid: cur.id, cat: cur.cat, pts: cur.level.points, deltas, outcome: winner == null ? "missed" : "correct" });
    dispatch({ type: "CLOSE" });
  };

  // a wrong answer: the team is marked (and loses points if the rules say so); the others may still answer.
  // When nobody is left (or it was a bet) the question closes.
  const wrong = (team) => {
    if (!cur || cur.missed.includes(team)) return;
    const missed = [...cur.missed, team];
    if (cur.bonus === "wager" || missed.length >= names.length) finish(null, missed);
    else dispatch({ type: "MISS", team });
  };

  return {
    cur,
    left,
    scores,
    open,
    retry: () => open(cur.cat, cur.level),
    canDouble: Boolean(cur?.id) && !cur.bonus && !cur.doubled && !game.log.some((e) => e.doubled === cur.turn),
    double: () => dispatch({ type: "DOUBLE" }),
    canSwap: !cur?.doubled && Boolean(cur?.id) && !(game.swaps || []).includes(cur?.turn),
    swap: () => {
      gameDispatch({ type: "SWAP", team: cur.turn });
      used.release(tileKey(rules.ownBoards, cur.turn, cur.cat, cur.level.points));
      open(cur.cat, cur.level);
    },
    // 50/50: the right answer next to a decoy from the same category, once per team
    canFifty: Boolean(cur?.a) && !cur.choices && !(game.fifty || []).includes(cur.turn),
    fifty: () => {
      const others = Object.values(questions[cur.cat] || {}).flat().filter((x) => x.a && x.a !== cur.a);
      if (!others.length) return;
      const decoy = others[Math.floor(Math.random() * others.length)].a;
      gameDispatch({ type: "FIFTY", team: cur.turn });
      dispatch({ type: "CHOICES", choices: Math.random() < 0.5 ? [cur.a, decoy] : [decoy, cur.a] });
    },
    close,
    reveal,
    finish,
    wrong,
    correct: (team) => finish(team),
    nobody: () => finish(null),
    pause: () => dispatch({ type: "PAUSE", now: Date.now() }),
    addTime: () => dispatch({ type: "ADD_TIME" }),
    startNow: () => dispatch({ type: "STARTED", now: Date.now() }),
    setWager: (amount) => dispatch({ type: "WAGER", amount, now: Date.now() }),
  };
}
