import { useEffect } from "react";

// keeps the screen on while `active` (a TV / laptop must not sleep in the middle of a game)
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let lock = null;
    let dead = false;
    const get = () =>
      navigator.wakeLock
        .request("screen")
        .then((l) => (dead ? l.release() : (lock = l)))
        .catch(() => {});
    const onVisible = () => document.visibilityState === "visible" && get();
    get();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      dead = true;
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
