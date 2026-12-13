import { useMemo } from "react";
import Phones from "../components/Phones.jsx";
import QuestionModal from "../QuestionModal.jsx";
import { LEVELS } from "../constants.js";
import { tileKey } from "../game/picks.js";
import "../board.css";

// same order as the team stripes on the scoreboard
const COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308"];

const isLocalUrl = (u) => {
  try {
    return /^(localhost|127\.|\[::1\])/.test(new URL(u).hostname);
  } catch {
    return false;
  }
};

export default function Board({ game, dispatch, catMap, q, config, muted, onUndo, onMute, onEnd }) {
  const { names, scores, turn, chosen, done, log, rules } = game;
  const doneSet = useMemo(() => new Set(done), [done]);
  const fullscreen = () => (document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.());

  // address the player's phone opens for a secret word
  const qrRoot = (config?.publicUrl || window.location.origin) + import.meta.env.BASE_URL;
  const qrUrl = q.cur?.token ? `${qrRoot}#/w/${q.cur.token}` : null;

  const own = rules.ownBoards;
  const isDone = (team, id, pts) => doneSet.has(tileKey(own, team, id, pts));
  const left = (team) => chosen.reduce((n, id) => n + LEVELS.filter((l) => !isDone(team, id, l.points)).length, 0);
  // teams 1 and 3 sit on one side of the emoji, teams 2 and 4 on the other
  const sides = [0, 1].map((side) => names.map((_, i) => i).filter((i) => i % 2 === side));
  const perRow = Math.min(Math.ceil(chosen.length / 2), names.length > 2 ? 3 : 5);

  const column = (team, id, category) => (
    <div key={team} className={"tiles" + (team === turn || !own ? " live" : "")} style={own ? { "--c": COLORS[team] } : undefined}>
      {LEVELS.map((l) => {
        const d = isDone(team, id, l.points);
        return (
          <button
            key={l.points}
            className="qt"
            disabled={d || (own && team !== turn)}
            aria-label={`${category} ${l.points}${own ? ` — ${names[team]}` : ""}${d ? " (انتهى)" : ""}`}
            onClick={() => q.open(id, l)}
          >
            {d ? "✓" : l.points}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="wrap play" style={{ "--turn": COLORS[turn] }}>
      <div className="score">
        {names.map((n, i) => (
          <div key={i} className={"team" + (turn === i ? " turn" : "")} style={{ "--c": COLORS[i] }}>
            <b>{n}</b>
            <span>{scores[i]}</span>
            {own && <small>باقي {left(i)}</small>}
            <div className="adj">
              <button title="خصم 100" onClick={() => dispatch({ type: "ADJUST", i, delta: -100 })}>
                −
              </button>
              <button title="إضافة 100" onClick={() => dispatch({ type: "ADJUST", i, delta: 100 })}>
                +
              </button>
            </div>
          </div>
        ))}
      </div>
      <p className="turnline">
        الدور على: <b>{names[turn]}</b>
      </p>

      <div className="arena" style={{ "--per": perRow }}>
        {chosen.map((id) => {
          const c = catMap.get(id);
          return (
            <section key={id} className={"qc" + (own ? "" : " shared")}>
              {own && <div className="side">{sides[0].map((t) => column(t, id, c?.name))}</div>}
              <div className="mid">
                <span className="emoji" aria-hidden>{c?.icon}</span>
                <h3>{c?.name}</h3>
              </div>
              {own ? <div className="side">{sides[1].map((t) => column(t, id, c?.name))}</div> : column(turn, id, c?.name)}
            </section>
          );
        })}
      </div>

      <div className="row">
        <button className="btn alt" disabled={!log.length} onClick={onUndo}>
          ↩ تراجع
        </button>
        <button className="btn alt" onClick={onMute} title="الصوت">
          {muted ? "🔇" : "🔊"}
        </button>
        <button className="btn alt" onClick={fullscreen} title="ملء الشاشة">
          ⛶
        </button>
        <button className="btn alt" onClick={onEnd}>
          إنهاء اللعبة
        </button>
      </div>

      <Phones cur={q.cur} names={names} root={qrRoot} />

      {q.cur && (
        <QuestionModal
          q={q}
          cat={catMap.get(q.cur.cat)}
          names={names}
          penaltyPct={rules.penalty}
          qrUrl={qrUrl}
          qrIsLocal={isLocalUrl(qrRoot)}
        />
      )}
    </div>
  );
}
