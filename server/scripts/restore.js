// Loads a backup file back into the database  ->  npm run restore -- backups/<file>.json
// Records with the same id are replaced; nothing else is deleted.
import "dotenv/config";
import fs from "node:fs/promises";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Group from "../models/Group.js";
import Question from "../models/Question.js";
import Flag from "../models/Flag.js";
import Media from "../models/Media.js";
import Report from "../models/Report.js";

const file = process.argv[2];
if (!file || !process.env.MONGODB_URI) {
  console.error("Usage: npm run restore -- <backup.json>  (MONGODB_URI must be set)");
  process.exit(1);
}
const data = mongoose.mongo.BSON.EJSON.parse(await fs.readFile(file, "utf8"));
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
const models = { categories: Category, groups: Group, questions: Question, flags: Flag, media: Media, reports: Report };
for (const [name, Model] of Object.entries(models)) {
  const docs = data[name] || [];
  if (docs.length)
    await Model.collection.bulkWrite(
      docs.map((d) => ({ replaceOne: { filter: { _id: d._id }, replacement: d, upsert: true } })),
    );
  console.log(`✅ ${name}: ${docs.length}`);
}
await mongoose.disconnect();
