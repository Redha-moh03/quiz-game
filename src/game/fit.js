// Font size for a question / answer: long texts get smaller so they always fit the card,
// short ones get big (projector friendly). The size also follows the screen width.
export function fitSize(text = "", scale = 1) {
  const n = [...String(text)].length;
  const k = n <= 40 ? 1 : n <= 90 ? 0.82 : n <= 160 ? 0.68 : n <= 280 ? 0.56 : 0.47;
  const min = Math.max(1.05, 1.5 * k * scale).toFixed(2);
  return `clamp(${min}rem, ${(4.6 * k * scale).toFixed(2)}vw, ${(3.6 * k * scale).toFixed(2)}rem)`;
}
