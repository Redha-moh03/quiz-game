import crypto from "node:crypto";

const MAX_FAILS = 10;
const WINDOW_MS = 15 * 60_000;
const fails = new Map(); // ip -> { n, reset }

// If ADMIN_KEY is set in server/.env, write requests must send it in the
// "x-admin-key" header. If it is empty, writes are open (fine for local use).
export function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_KEY;
  if (!expected) return next();

  const now = Date.now();
  let f = fails.get(req.ip);
  if (f && f.reset <= now) f = void fails.delete(req.ip);
  if (f?.n >= MAX_FAILS) return res.status(429).json({ error: "محاولات كثيرة، حاول بعد قليل" });

  const given = String(req.get("x-admin-key") || "");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();

  // a missing key is not a guess
  if (given) fails.set(req.ip, { n: (f?.n || 0) + 1, reset: f?.reset || now + WINDOW_MS });
  res.status(401).json({ error: "مفتاح الإدارة غير صحيح" });
}
