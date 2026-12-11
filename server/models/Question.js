import mongoose from "mongoose";
import { LEVELS } from "../lib/levels.js";

export { LEVELS };

const questionSchema = new mongoose.Schema(
  {
    categoryKey: { type: String, required: true, index: true },
    points: { type: Number, required: true, enum: LEVELS },
    q: { type: String, required: true, trim: true, maxlength: 600 },
    a: { type: String, required: true, trim: true, maxlength: 300 },
    // optional flag code (served from /api/flags/<img>.svg)
    img: { type: String, trim: true, maxlength: 20 },
    // optional uploaded picture (models/Media.js, served from /api/media/<media>)
    media: { type: String, trim: true, match: /^[a-f0-9]{24}$/ },
    // how the question performed in real games (routes/stats.js)
    asked: { type: Number, default: 0, min: 0 },
    correct: { type: Number, default: 0, min: 0 },
    source: { type: String, enum: ["seed", "user"], default: "user" },
  },
  { timestamps: true },
);

// Same question + answer in the same category/level can only exist once.
// This also makes the seed script safe to run more than once.
questionSchema.index({ categoryKey: 1, points: 1, q: 1, a: 1 }, { unique: true });

export default mongoose.model("Question", questionSchema);
