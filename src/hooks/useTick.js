import { useEffect, useState } from "react";

// re-renders the component a few times per second while `active` (used to redraw the countdown)
export function useTick(active, every = 250) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => set((n) => n + 1), every);
    return () => clearInterval(t);
  }, [active, every]);
}
