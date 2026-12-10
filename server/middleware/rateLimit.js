// Tiny in-memory rate limiter (no extra dependency). Good enough for a party game.
// Behind a reverse proxy set TRUST_PROXY=1 so req.ip is the real client address.
export function limit(max, windowMs = 60_000) {
  const hits = new Map(); // ip -> { n, reset }
  setInterval(() => {
    const now = Date.now();
    for (const [ip, h] of hits) if (h.reset <= now) hits.delete(ip);
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    let h = hits.get(req.ip);
    if (!h || h.reset <= now) hits.set(req.ip, (h = { n: 0, reset: now + windowMs }));
    if (++h.n > max) return res.status(429).json({ error: "طلبات كثيرة، حاول بعد قليل" });
    next();
  };
}
