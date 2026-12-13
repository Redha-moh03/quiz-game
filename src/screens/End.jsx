import FinalRound from "./FinalRound.jsx";

export default function End({ game, dispatch, used, catMap, busy, onNew, onRematch, onUndo }) {
  const { names, scores, log } = game;
  const max = Math.max(...scores);
  const winners = names.filter((_, i) => scores[i] === max);
  const title = winners.length > 1 ? "تعادل!" : `الفائز: ${winners[0]}`;
  const ranking = names.map((n, i) => ({ n, s: scores[i] })).sort((a, b) => b.s - a.s);
  // the category where a team earned the most points
  const best = (team) => {
    const sum = {};
    for (const e of log) if (e.cat && e.deltas[team] > 0) sum[e.cat] = (sum[e.cat] || 0) + e.deltas[team];
    const top = Object.keys(sum).sort((a, b) => sum[b] - sum[a])[0];
    return top ? catMap.get(top)?.name : null;
  };
  return (
    <div className="wrap center">
      <div className="confetti" aria-hidden>
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 8) * 0.25}s` }}>
            🎉
          </i>
        ))}
      </div>
      <h1>🏆 {title}</h1>
      {ranking.map((r, i) => (
        <p key={i} className="big">
          {r.n}: {r.s}
        </p>
      ))}
      {names.map((n, i) => best(i) && <p key={i} className="hint">⭐ أفضل فئة لـ {n}: {best(i)}</p>)}
      <FinalRound game={game} dispatch={dispatch} used={used} />
      <div className="row">
        <button className="btn" disabled={busy} onClick={onRematch}>
          🔁 إعادة بنفس الفرق والفئات
        </button>
        <button className="btn alt" onClick={onNew}>
          لعبة جديدة
        </button>
        {log.length > 0 && (
          <button className="btn alt" onClick={onUndo}>
            ↩ تراجع عن آخر خطوة
          </button>
        )}
      </div>
    </div>
  );
}
