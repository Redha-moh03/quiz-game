import { useMemo, useState } from "react";

// a category can be played only if all three levels have at least one question
export const isReady = (c) => c.counts[200] > 0 && c.counts[400] > 0 && c.counts[600] > 0;

function CatButton({ c, on, toggle }) {
  const ready = isReady(c);
  return (
    <button
      type="button"
      className={"cat" + (on ? " on" : "") + (ready ? "" : " off")}
      disabled={!ready && !on}
      onClick={() => toggle(c.id)}
      title={ready ? "" : "ناقصة: لا توجد أسئلة في أحد المستويات"}
    >
      <span>{c.icon}</span>
      {c.name}
      <small>{ready ? `${c.counts[200]} · ${c.counts[400]} · ${c.counts[600]}` : "⚠️ ناقصة"}</small>
    </button>
  );
}

export default function CategoryPicker({ categories, groups, chosen, toggle }) {
  const [opened, setOpened] = useState([]);
  const [search, setSearch] = useState("");

  const sections = useMemo(() => {
    const known = new Set(groups.map((g) => g.id));
    const list = groups.map((g) => ({
      id: g.id,
      name: g.name,
      icon: g.icon,
      items: categories.filter((c) => c.groupKey === g.id),
    }));
    // categories without a (valid) group go under "أخرى"
    const rest = categories.filter((c) => !c.groupKey || !known.has(c.groupKey));
    if (rest.length) list.push({ id: "_other", name: "أخرى", icon: "📦", items: rest });
    return list.filter((s) => s.items.length);
  }, [categories, groups]);

  const flip = (id) => setOpened((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));

  const term = search.trim().toLowerCase();
  const found = term ? categories.filter((c) => c.name.toLowerCase().includes(term)) : null;

  return (
    <div className="groups">
      <input
        className="search"
        type="search"
        placeholder="🔎 ابحث عن فئة…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {found ? (
        found.length ? (
          <div className="cats">
            {found.map((c) => (
              <CatButton key={c.id} c={c} on={chosen.includes(c.id)} toggle={toggle} />
            ))}
          </div>
        ) : (
          <p className="hint">لا توجد نتائج</p>
        )
      ) : (
        sections.map((s) => {
          const isOpen = opened.includes(s.id);
          const count = s.items.filter((c) => chosen.includes(c.id)).length;
          return (
            <div key={s.id}>
              <button
                type="button"
                className={"group" + (count ? " has" : "")}
                aria-expanded={isOpen}
                onClick={() => flip(s.id)}
              >
                <span>
                  {s.icon} {s.name}
                </span>
                <span>
                  {count > 0 && <b>{count} مختارة </b>}
                  {isOpen ? "▲" : "▼"}
                </span>
              </button>
              {isOpen && (
                <div className="cats">
                  {s.items.map((c) => (
                    <CatButton key={c.id} c={c} on={chosen.includes(c.id)} toggle={toggle} />
                  ))}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
