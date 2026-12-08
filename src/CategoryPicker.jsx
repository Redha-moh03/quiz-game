import { useState } from "react";
import { CATEGORIES } from "./data/categories.js";
import { GROUPS } from "./data/groups.js";

// أي فئة ما انحطت في مجموعة تطلع تحت "أخرى"
const grouped = new Set(GROUPS.flatMap((g) => g.ids));
const rest = CATEGORIES.filter((c) => !grouped.has(c.id)).map((c) => c.id);
const ALL = rest.length
  ? [...GROUPS, { name: "أخرى", icon: "📦", ids: rest }]
  : GROUPS;

export default function CategoryPicker({ chosen, toggle }) {
  const [opened, setOpened] = useState([]);

  const flip = (name) =>
    setOpened((o) =>
      o.includes(name) ? o.filter((x) => x !== name) : [...o, name],
    );

  return (
    <div className="groups">
      {ALL.map((g) => {
        const items = g.ids
          .map((id) => CATEGORIES.find((c) => c.id === id))
          .filter(Boolean);
        const isOpen = opened.includes(g.name);
        const count = items.filter((c) => chosen.includes(c.id)).length;

        return (
          <div key={g.name}>
            <button
              type="button"
              className={"group" + (count ? " has" : "")}
              aria-expanded={isOpen}
              onClick={() => flip(g.name)}
            >
              <span>
                {g.icon} {g.name}
              </span>
              <span>
                {count > 0 && <b>{count} مختارة </b>}
                {isOpen ? "▲" : "▼"}
              </span>
            </button>

            {isOpen && (
              <div className="cats">
                {items.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    className={"cat" + (chosen.includes(c.id) ? " on" : "")}
                    onClick={() => toggle(c.id)}
                  >
                    <span>{c.icon}</span>
                    {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
