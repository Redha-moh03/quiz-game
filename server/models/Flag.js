import mongoose from "mongoose";

import { FLAG_CODE_RX as FLAG_CODE } from "../lib/text.js";

export { FLAG_CODE };

// The SVG itself lives in the database, so flags are served by the API
// (GET /api/flags/<code>.svg) instead of from public/flags.
const flagSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, lowercase: true, trim: true, match: FLAG_CODE },
    svg: { type: String, required: true, maxlength: 1_000_000 },
  },
  { timestamps: true },
);

export default mongoose.model("Flag", flagSchema);
