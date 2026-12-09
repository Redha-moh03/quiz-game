import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Category from "./models/Category.js";
import Question from "./models/Question.js";
import categoriesRouter from "./routes/categories.js";
import questionsRouter from "./routes/questions.js";

const { MONGODB_URI, PORT = 5000, CLIENT_ORIGIN = "", ADMIN_KEY } = process.env;
if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing. Copy server/.env.example to server/.env and fill it in.");
  process.exit(1);
}

const app = express();
const origins = CLIENT_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins.length ? origins : true }));
app.use(express.json({ limit: "100kb" }));

// lets the UI know whether it must ask for the admin key
app.get("/api/config", (_req, res) => res.json({ adminKeyRequired: Boolean(ADMIN_KEY) }));
app.use("/api/categories", categoriesRouter);
app.use("/api/questions", questionsRouter);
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
  console.error(err);
  res.status(500).json({ error: "خطأ في الخادم" });
});

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([Category.init(), Question.init()]); // make sure indexes exist
  console.log("✅ MongoDB connected");
  app.listen(PORT, () => console.log(`🚀 API running on http://localhost:${PORT}`));
} catch (e) {
  console.error("❌ Could not connect to MongoDB:", e.message);
  process.exit(1);
}
