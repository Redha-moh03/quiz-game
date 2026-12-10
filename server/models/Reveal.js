import mongoose from "mongoose";

// One short-lived record per opened "secret" question.
// The host shows a QR code containing `token`; the player's phone uses it to read the word.
const revealSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  viewedAt: { type: Date, default: null },
  // MongoDB deletes the document automatically 6 hours after creation (TTL index)
  createdAt: { type: Date, default: Date.now, expires: 6 * 60 * 60 },
});

export default mongoose.model("Reveal", revealSchema);
