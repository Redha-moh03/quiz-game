import { store } from "./storage.js";

let ctx = null;
let muted = store.get("qg_muted", false);

function tone(freq, ms, vol = 0.15) {
  if (muted) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + ms / 1000);
  } catch {
    /* sound is optional */
  }
}

export const sound = {
  tick: () => tone(660, 70),
  end: () => tone(440, 600, 0.25),
  isMuted: () => muted,
  setMuted(m) {
    muted = m;
    store.set("qg_muted", m);
  },
};
