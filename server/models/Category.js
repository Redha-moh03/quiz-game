import mongoose from "mongoose";

export const MODES = ["normal", "secret"];

const categorySchema = new mongoose.Schema(
  {
    // "key" is the id the frontend uses (e.g. "messi", "flags", "custom_ab12cd34")
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: "❓", trim: true, maxlength: 32 },
    // which Group it belongs to (Group.key). null => shown under "أخرى"
    groupKey: { type: String, default: null, index: true },
    // "normal": question is shown on the main screen
    // "secret": the word is only shown on the answering player's phone (QR code)
    mode: { type: String, enum: MODES, default: "normal" },
    // seeded categories keep their original order (0..N); new ones go after them
    order: { type: Number, default: () => Date.now() },
    source: { type: String, enum: ["seed", "user"], default: "user" },
  },
  { timestamps: true },
);

export default mongoose.model("Category", categorySchema);
