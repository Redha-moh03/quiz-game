export default function End({ game, busy, onNew, onRematch, onUndo }) {
  const { names, scores, log } = game;
  const max = Math.max(...scores);
  const winners = names.filter((_, i) => scores[i] === max);
  const title = winners.length > 1 ? "تعادل!" : `الفائز: ${winners[0]}`;
  const ranking = names.map((n, i) => ({ n, s: scores[i] })).sort((a, b) => b.s - a.s);
  return (
    <div className="wrap center">
      <h1>🏆 {title}</h1>
      {ranking.map((r, i) => (
        <p key={i} className="big">
          {r.n}: {r.s}
        </p>
      ))}
      <div className="row">
        <button className="btn" disabled={busy} onClick={onRematch}>
          🔁 إعادة بنفس الفرق والفئات
        </button>
        <button className="btn alt" onClick={onNew}>
          لعبة جديدة
        </button>
        {log.length > 0 && (
          <button className="btn alt" onClick={onUndo}>
            ↩ تراجع عن آخر سؤال
          </button>
        )}
      </div>
    </div>
  );
}
