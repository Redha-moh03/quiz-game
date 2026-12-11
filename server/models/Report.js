import mongoose from "mongoose";

export const REASONS = ["wrong_answer", "unclear", "duplicate", "inappropriate", "other"];

// A "report this question" flag sent from the game. Reports for the same question + reason are merged (count++).
const reportSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    reason: { type: String, enum: REASONS, required: true },
    note: { type: String, trim: true, maxlength: 300, default: "" },
    count: { type: Number, default: 1 },
    status: { type: String, enum: ["open", "resolved"], default: "open", index: true },
    // copy of the question at report time, so the report still makes sense if the question is edited or deleted
    snapshot: { categoryKey: String, points: Number, q: String, a: String },
  },
  { timestamps: true },
);

export default mongoose.model("Report", reportSchema);
