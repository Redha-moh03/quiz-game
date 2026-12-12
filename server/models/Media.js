import mongoose from "mongoose";

// An uploaded picture. It lives in the database (like flags), so nothing has to be stored on the server's disk.
// Served by GET /api/media/<id>. `kind` is there so audio can be added later.
const mediaSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["image", "audio"], default: "image" },
    mime: { type: String, required: true },
    data: { type: Buffer, required: true },
    size: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export default mongoose.model("Media", mediaSchema);
