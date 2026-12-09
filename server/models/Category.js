import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    // "key" is the id the frontend uses (e.g. "messi", "flags", "custom_ab12cd34")
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: "❓", trim: true, maxlength: 32 },
    // seeded categories keep their original order (0..N); new ones go after them
    order: { type: Number, default: () => Date.now() },
    source: { type: String, enum: ["seed", "user"], default: "user" },
  },
  { timestamps: true },
);

export default mongoose.model("Category", categorySchema);
