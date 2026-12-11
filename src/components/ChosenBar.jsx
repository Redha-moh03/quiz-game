// The categories picked so far as chips (tap one to remove it) + empty slots for the missing ones.
export default function ChosenBar({ chosen, max, catMap, onRemove }) {
  return (
    <div className="chosen" aria-label="الفئات المختارة">
      {Array.from({ length: max }, (_, i) => {
        const c = catMap.get(chosen[i]);
        return c ? (
          <button key={c.id} className="chip on" title="إزالة" onClick={() => onRemove(c.id)}>
            {c.icon} {c.name} <span aria-hidden>✕</span>
          </button>
        ) : (
          <span key={"empty" + i} className="chip empty">
            {i + 1}
          </span>
        );
      })}
    </div>
  );
}
