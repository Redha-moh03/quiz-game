import { useMemo } from "react";
import QuestionModal from "../QuestionModal.jsx";
import { LEVELS } from "../constants.js";
import { tileKey } from "../game/picks.js";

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

  return (
    <div className="wrap">
      <div className="score">
        {names.map((n, i) => (
          <div key={i} className={"team" + (turn === i ? " turn" : "")}>
            <b>{n}</b>
            <span>{scores[i]}</span>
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
      <p className="hint">الدور على: {names[turn]}{rules.ownBoards && " (أسئلة هذا الفريق)"}</p>

      <div className="board-scroll">
        <div className="board" style={{ "--cols": chosen.length }}>
          {chosen.map((id) => {
            const c = catMap.get(id);
            return (
              <div key={id} className="col">
                <div className="head">
                  {c?.icon} {c?.name}
                </div>
                {LEVELS.map((l) => {
                  const d = doneSet.has(tileKey(rules.ownBoards, turn, id, l.points));
                  return (
                    <button key={l.points} className="tile" disabled={d} onClick={() => q.open(id, l)}>
                      {d ? "" : l.points}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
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
