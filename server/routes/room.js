// Phones joining a game: buzzers + the host's private answer view. Kept in memory only.
import { Router } from "express";
import crypto from "node:crypto";
import { limit } from "../middleware/rateLimit.js";

const router = Router();
const rooms = new Map();
const text = (v, max) => String(v ?? "").slice(0, max);
const isHost = (req) => req.get("x-host-key") === req.room.hostKey;

router.post("/", limit(20), (_req, res) => {
  for (const [k, r] of rooms) if (r.at + 6 * 3600_000 < Date.now()) rooms.delete(k);
  if (rooms.size >= 500) return res.status(503).json({ error: "الخادم مشغول" });
  const code = crypto.randomBytes(6).toString("hex");
  const hostKey = crypto.randomBytes(12).toString("hex");
  rooms.set(code, { hostKey, at: Date.now(), teams: [], round: "", locked: [], q: "", a: "", buzzed: null });
  res.status(201).json({ code, hostKey });
});

router.use("/:code", (req, res, next) => {
  req.room = rooms.get(req.params.code);
  if (!req.room) return res.status(404).json({ error: "الغرفة منتهية أو غير موجودة" });
  res.set("Cache-Control", "no-store");
  next();
});

// many phones share one Wi-Fi address, hence the high limits
router.get("/:code", limit(3000), (req, res) => {
  const { teams, round, locked, buzzed, q, a } = req.room;
  res.json({ teams, round, locked, buzzed, ...(isHost(req) && { q, a }) });
});

router.put("/:code", limit(600), (req, res) => {
  if (!isHost(req)) return res.status(401).json({ error: "غير مسموح" });
  const b = req.body || {};
  const r = req.room;
  const round = text(b.round, 60);
  if (round !== r.round) r.buzzed = null;
  Object.assign(r, {
    at: Date.now(),
    round,
    teams: (Array.isArray(b.teams) ? b.teams : []).slice(0, 4).map((t) => text(t, 30)),
    locked: Array.isArray(b.locked) ? b.locked.slice(0, 4) : [],
    q: text(b.q, 600),
    a: text(b.a, 300),
  });
  res.json({ buzzed: r.buzzed });
});

router.post("/:code/buzz", limit(600), (req, res) => {
  const r = req.room;
  const team = Number(req.body?.team);
  if (r.round && r.buzzed === null && Number.isInteger(team) && r.teams[team] !== undefined && !r.locked.includes(team))
    r.buzzed = team; // first one wins
  res.json({ buzzed: r.buzzed });
});

export default router;
