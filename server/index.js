import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Category from "./models/Category.js";
import Question from "./models/Question.js";
import Group from "./models/Group.js";
import Flag from "./models/Flag.js";
import Media from "./models/Media.js";
import Report from "./models/Report.js";
import Reveal from "./models/Reveal.js";
import categoriesRouter from "./routes/categories.js";
import groupsRouter from "./routes/groups.js";
import questionsRouter from "./routes/questions.js";
import flagsRouter from "./routes/flags.js";
import revealRouter from "./routes/reveal.js";
import exportRouter from "./routes/export.js";
import importRouter from "./routes/import.js";
import mediaRouter from "./routes/media.js";
import reportsRouter from "./routes/reports.js";
import statsRouter from "./routes/stats.js";
import roomRouter from "./routes/room.js";
import draftRouter from "./routes/draft.js";
import { requireAdmin } from "./middleware/admin.js";

const { MONGODB_URI, PORT = 5000, CLIENT_ORIGIN = "", ADMIN_KEY, PUBLIC_URL = "", TRUST_PROXY } = process.env;
if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing. Copy server/.env.example to server/.env and fill it in.");
  process.exit(1);
}

const app = express();
if (TRUST_PROXY) app.set("trust proxy", Number(TRUST_PROXY) || TRUST_PROXY);
const origins = CLIENT_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true }));

// these have their own body parsers (SVG / bulk JSON / raw image bytes), so they are mounted BEFORE the global one
app.use("/api/flags", flagsRouter);
app.use("/api/import", importRouter);
app.use("/api/media", mediaRouter);
app.use(express.json({ limit: "100kb" }));

// lets the UI know whether it must ask for the admin key, and which address phones should open (QR code)
app.get("/api/config", (_req, res) =>
  res.json({ adminKeyRequired: Boolean(ADMIN_KEY), publicUrl: PUBLIC_URL.replace(/\/+$/, "") }),
);
// the admin page uses this to check the key it was given
app.get("/api/admin/check", requireAdmin, (_req, res) => res.json({ ok: true }));

app.use("/api/categories", categoriesRouter);
app.use("/api/groups", groupsRouter);
app.use("/api/questions", questionsRouter);
app.use("/api/reveal", revealRouter);
app.use("/api/export", exportRouter);
app.use("/api/reports", reportsRouter);
app.use("/api/stats", statsRouter);
app.use("/api/room", roomRouter);
app.use("/api/draft", draftRouter);
app.use("/api", (_req, res) => res.status(404).json({ error: "المسار غير موجود" }));

// Optional: if you ran `npm run build` in the repo root, serve the built game too
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, "../dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "الحجم كبير جداً" });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "JSON غير صالح" });
  console.error(err);
  res.status(500).json({ error: "خطأ في الخادم" });
});

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([Category.init(), Question.init(), Group.init(), Flag.init(), Media.init(), Report.init()]); // indexes
  // the TTL index lets MongoDB delete old QR tokens by itself; the game still works without it
  await Reveal.init().catch((e) => console.warn("⚠️  Could not create the QR token TTL index:", e.message));
  console.log("✅ MongoDB connected");
  if (!ADMIN_KEY) console.warn("⚠️  ADMIN_KEY is empty: anyone who can reach this server can edit/delete questions.");
  app.listen(PORT, () => console.log(`🚀 API running on http://localhost:${PORT}`));
} catch (e) {
  console.error("❌ Could not connect to MongoDB:", e.message);
  process.exit(1);
}
