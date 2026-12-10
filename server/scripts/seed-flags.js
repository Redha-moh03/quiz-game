// Copies public/flags/*.svg into MongoDB so flags are served by the API.
//
//   npm run seed:flags            -> adds flags that are missing (never overwrites)
//   npm run seed:flags -- --force -> overwrites existing ones with the files
//
// After it finishes you can delete the public/flags folder.
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import Flag, { FLAG_CODE } from "../models/Flag.js";

const FORCE = process.argv.includes("--force");
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public/flags");

if (!process.env.MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing. Copy server/.env.example to server/.env first.");
  process.exit(1);
}

let files;
try {
  files = (await fs.readdir(dir)).filter((f) => f.toLowerCase().endsWith(".svg"));
} catch {
  console.error(`❌ Can't read ${dir} — nothing to import.`);
  process.exit(1);
}

const rows = [];
for (const f of files) {
  const code = f.slice(0, -4).toLowerCase();
  const svg = (await fs.readFile(path.join(dir, f), "utf8")).trim();
  if (!FLAG_CODE.test(code) || !svg || svg.length > 1_000_000) {
    console.warn(`⚠️  skipped ${f}`);
    continue;
  }
  rows.push({ code, svg });
}

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
await Flag.init();

const existing = new Set((await Flag.find({}, { code: 1, _id: 0 }).lean()).map((f) => f.code));
const fresh = rows.filter((r) => !existing.has(r.code));
for (let i = 0; i < fresh.length; i += 20) await Flag.insertMany(fresh.slice(i, i + 20)); // small batches: ~1 MB total

let replaced = 0;
if (FORCE) {
  for (const r of rows.filter((r) => existing.has(r.code))) {
    await Flag.updateOne({ code: r.code }, { $set: { svg: r.svg } });
    replaced++;
  }
}

console.log(`✅ Flags: ${fresh.length} added, ${rows.length - fresh.length - replaced} already existed${FORCE ? `, ${replaced} overwritten` : ""}`);
console.log(`📊 Database now has ${await Flag.countDocuments()} flags`);
await mongoose.disconnect();
