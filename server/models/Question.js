import mongoose from "mongoose";

export const LEVELS = [200, 400, 600];

const questionSchema = new mongoose.Schema(
  {
    categoryKey: { type: String, required: true, index: true },
    points: { type: Number, required: true, enum: LEVELS },
    q: { type: String, required: true, trim: true, maxlength: 600 },
    a: { type: String, required: true, trim: true, maxlength: 300 },
    // optional flag code (public/flags/<img>.svg) — only used by the "flags" category
    img: { type: String, trim: true, maxlength: 20 },
    source: { type: String, enum: ["seed", "user"], default: "user" },
  },
  { timestamps: true },
);

// Same question + answer in the same category/level can only exist once.
// This also makes the seed script safe to run more than once.
questionSchema.index({ categoryKey: 1, points: 1, q: 1, a: 1 }, { unique: true });

export default mongoose.model("Question", questionSchema);
