import mongoose from "mongoose";

const groupSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    icon: { type: String, default: "📦", trim: true, maxlength: 32 },
    order: { type: Number, default: () => Date.now() },
  },
  { timestamps: true },
);

export default mongoose.model("Group", groupSchema);
