// Moves everything from src/data/categories.js + src/data/questions.js into MongoDB.
//
//   npm run seed          -> safe to run many times (skips what already exists)
//   npm run seed:dry      -> only prints what WOULD be imported (no DB needed)
//   npm run seed:reset    -> DELETES all categories + questions first, then imports
import "dotenv/config";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Question from "../models/Question.js";
import { CATEGORIES } from "../../src/data/categories.js";
import { QUESTIONS } from "../../src/data/questions.js";

const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry");
const RESET = args.has("--reset");

// ---- build the documents ------------------------------------------------
const knownKeys = new Set(CATEGORIES.map((c) => c.id));
const catDocs = CATEGORIES.map((c, i) => ({ key: c.id, name: c.name, icon: c.icon, order: i }));

// questions.js has a category that isn't in categories.js? keep it instead of losing it
for (const key of Object.keys(QUESTIONS)) {
  if (!knownKeys.has(key)) {
    console.warn(`⚠️  "${key}" is in questions.js but not in categories.js — importing it with name = "${key}"`);
    catDocs.push({ key, name: key, icon: "❓", order: catDocs.length });
  }
}

const seen = new Set();
const qDocs = [];
let duplicates = 0;
for (const [categoryKey, levels] of Object.entries(QUESTIONS)) {
  for (const [pts, list] of Object.entries(levels)) {
    for (const [q, a, img] of list) {
      const id = `${categoryKey}|${pts}|${q}|${a}`;
      if (seen.has(id)) { duplicates++; continue; }
      seen.add(id);
      qDocs.push({ categoryKey, points: Number(pts), q, a, ...(img && { img }) });
    }
  }
}

console.log(`📦 Found ${catDocs.length} categories and ${qDocs.length} unique questions` +
  (duplicates ? ` (${duplicates} exact duplicates ignored)` : ""));
if (DRY) {
  console.log("Dry run — nothing was written.");
  process.exit(0);
}

// ---- write to MongoDB ---------------------------------------------------
if (!process.env.MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing. Copy server/.env.example to server/.env first.");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
await Promise.all([Category.init(), Question.init()]);

if (RESET) {
  const [c, q] = await Promise.all([Category.deleteMany({}), Question.deleteMany({})]);
  console.log(`🗑️  Reset: removed ${c.deletedCount} categories and ${q.deletedCount} questions`);
}

// $setOnInsert => existing documents are never overwritten
const catRes = await Category.bulkWrite(
  catDocs.map((d) => ({
    updateOne: {
      filter: { key: d.key },
      update: { $setOnInsert: { name: d.name, icon: d.icon, order: d.order, source: "seed" } },
      upsert: true,
    },
  })),
);

let inserted = 0;
const CHUNK = 1000;
for (let i = 0; i < qDocs.length; i += CHUNK) {
  const res = await Question.bulkWrite(
    qDocs.slice(i, i + CHUNK).map((d) => ({
      updateOne: {
        filter: { categoryKey: d.categoryKey, points: d.points, q: d.q, a: d.a },
        update: { $setOnInsert: { ...(d.img && { img: d.img }), source: "seed" } },
        upsert: true,
      },
    })),
  );
  inserted += res.upsertedCount;
  process.stdout.write(`\r⏳ ${Math.min(i + CHUNK, qDocs.length)} / ${qDocs.length}`);
}

console.log(`\n✅ Categories: ${catRes.upsertedCount} new, ${catDocs.length - catRes.upsertedCount} already existed`);
console.log(`✅ Questions:  ${inserted} new, ${qDocs.length - inserted} already existed`);
console.log(`📊 Database now has ${await Category.countDocuments()} categories and ${await Question.countDocuments()} questions`);

await mongoose.disconnect();
