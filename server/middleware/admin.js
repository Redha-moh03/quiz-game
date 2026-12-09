import crypto from "node:crypto";

// If ADMIN_KEY is set in server/.env, write requests must send it in the
// "x-admin-key" header. If it is empty, writes are open (fine for local use).
export function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_KEY;
  if (!expected) return next();

  const given = String(req.get("x-admin-key") || "");
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return next();

  res.status(401).json({ error: "مفتاح الإدارة غير صحيح" });
}
