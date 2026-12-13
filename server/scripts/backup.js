// Dumps everything to server/backups/backup-<date>.json  ->  npm run backup
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import Category from "../models/Category.js";
import Group from "../models/Group.js";
import Question from "../models/Question.js";
import Flag from "../models/Flag.js";
import Media from "../models/Media.js";
import Report from "../models/Report.js";

if (!process.env.MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing.");
  process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
const [categories, groups, questions, flags, media, reports] = await Promise.all([
  Category.find().lean(),
  Group.find().lean(),
  Question.find().lean(),
  Flag.find().lean(),
  Media.find().lean(),
  Report.find().lean(),
]);
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../backups");
await fs.mkdir(dir, { recursive: true });
const file = path.join(dir, `backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`);
await fs.writeFile(file, mongoose.mongo.BSON.EJSON.stringify({ categories, groups, questions, flags, media, reports }));
console.log(`✅ ${categories.length} categories, ${groups.length} groups, ${questions.length} questions, ${flags.length} flags, ${media.length} media, ${reports.length} reports -> ${file}`);
await mongoose.disconnect();
