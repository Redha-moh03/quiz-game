import { useRef } from "react";
import { USED_KEY } from "../constants.js";
import { store } from "../storage.js";

// Which questions were already asked.
//   used  = played to the end, remembered in this browser across games
//   seen  = shown but the host went back, avoided for the rest of this game only
export function useUsedQuestions() {
  const ref = useRef(null);
  if (!ref.current) {
    const used = new Set(store.get(USED_KEY, []));
    const seen = new Set();
    const save = () => store.set(USED_KEY, [...used].slice(-5000));
    ref.current = {
      exclude: () => new Set([...used, ...seen]),
      peek: (id) => seen.add(id),
      commit(id) {
        used.add(id);
        seen.delete(id);
        save();
      },
      recycle(ids) {
        ids.forEach((id) => (used.delete(id), seen.delete(id)));
        save();
      },
      clearSeen: () => seen.clear(),
      reset() {
        used.clear();
        seen.clear();
        store.del(USED_KEY);
      },
    };
  }
  return ref.current;
}
