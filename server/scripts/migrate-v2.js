// One-time migration for an already-seeded database:
//   1) creates the Groups from src/data/groups.js and links every category to its group
//   2) turns the "yesno" category into "secret" mode (word shown on the player's phone)
// Safe to run again: it never overwrites a group/mode you changed later in the admin page.
//
//   npm run migrate:v2
import "dotenv/config";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Group from "../models/Group.js";
import { GROUPS } from "../../src/data/groups.js";

if (!process.env.MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing. Copy server/.env.example to server/.env first.");
  process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
await Promise.all([Category.init(), Group.init()]);

for (const [i, g] of GROUPS.entries()) {
  const key = `g${i + 1}`;
  await Group.updateOne({ key }, { $setOnInsert: { name: g.name, icon: g.icon, order: i } }, { upsert: true });
  // groupKey: null matches "missing" too, so categories you already moved are left alone
  const r = await Category.updateMany({ key: { $in: g.ids }, groupKey: null }, { $set: { groupKey: key } });
  console.log(`${g.icon} ${g.name}: ${r.modifiedCount} categories linked`);
}

const m = await Category.updateOne({ key: "yesno", mode: { $exists: false } }, { $set: { mode: "secret" } });
console.log(m.modifiedCount ? "🙈 yesno -> secret mode" : "ℹ️  yesno mode unchanged");

const loose = await Category.countDocuments({ groupKey: null });
if (loose) console.log(`ℹ️  ${loose} categories have no group (they show under "أخرى")`);

await mongoose.disconnect();
console.log("✅ Done");
