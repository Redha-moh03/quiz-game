// State of the question that is open right now (timer, bonus, who answered wrong).
// Pure functions only: the clock is passed in as `now` so everything can be tested.
//
// phase: "wager"   the team is choosing its bet (bonus tile "wager")
//        "waiting" secret word: waiting for the player's phone to open it
//        "running" the timer is on (or paused)
//        "answer"  the answer is on the screen, the host marks who got it

export const timeLeftMs = (cur, now) => (!cur ? 0 : cur.endsAt != null ? Math.max(0, cur.endsAt - now) : cur.remaining);
export const secondsLeft = (cur, now) => Math.ceil(timeLeftMs(cur, now) / 1000);
export const isTicking = (cur) => !!cur && cur.phase === "running" && !cur.paused;

export function openQuestion({ cat, level, seconds, item, bonus, turn, now }) {
  const secret = Boolean(item.secret);
  const phase = bonus === "wager" ? "wager" : secret ? "waiting" : "running";
  const remaining = seconds * 1000;
  return {
    cat, level, bonus, turn, secret, phase, remaining,
    id: item.id ?? null,
    q: item.q ?? "",
    a: item.a, // undefined for a secret word until the answer is revealed
    img: item.img,
    media: item.media,
    value: bonus === "wager" ? null : bonus === "double" ? level.points * 2 : level.points,
    endsAt: phase === "running" ? now + remaining : null,
    paused: false,
    missed: [],
    token: null,
    error: "",
  };
}

export function questionReducer(cur, a) {
  if (a.type === "OPEN") return a.cur;
  if (a.type === "CLOSE") return null;
  if (!cur) return cur;
  switch (a.type) {
    case "TOKEN":
      return { ...cur, token: a.token, error: "" };
    case "ERROR":
      return { ...cur, error: a.error };
    case "STARTED": // the player's phone opened the word (or the host started the timer by hand)
      return cur.phase === "waiting" ? { ...cur, phase: "running", error: "", endsAt: a.now + cur.remaining } : cur;
    case "WAGER":
      if (cur.phase !== "wager") return cur;
      return { ...cur, value: a.amount, ...(cur.secret ? { phase: "waiting" } : { phase: "running", endsAt: a.now + cur.remaining }) };
    case "PAUSE":
      if (cur.phase !== "running") return cur;
      return cur.paused
        ? { ...cur, paused: false, endsAt: a.now + cur.remaining }
        : { ...cur, paused: true, remaining: Math.max(0, cur.endsAt - a.now), endsAt: null };
    case "ADD_TIME":
      if (cur.phase !== "running") return cur;
      return cur.endsAt != null ? { ...cur, endsAt: cur.endsAt + 10000 } : { ...cur, remaining: cur.remaining + 10000 };
    case "ANSWER":
      if (cur.phase === "answer" || cur.phase === "wager") return cur;
      return { ...cur, ...(a.data || {}), phase: "answer", remaining: timeLeftMs(cur, a.now), endsAt: null, paused: false };
    case "CHOICES":
      return { ...cur, choices: a.choices };
    case "DOUBLE":
      return { ...cur, doubled: true };
    case "MISS":
      return cur.missed.includes(a.team) ? cur : { ...cur, missed: [...cur.missed, a.team] };
    default:
      return cur;
  }
}
