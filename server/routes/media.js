import { Router } from "express";
import express from "express";
import Media from "../models/Media.js";
import { requireAdmin } from "../middleware/admin.js";
import { limit } from "../middleware/rateLimit.js";
import { MEDIA_ID } from "../lib/util.js";

const router = Router();
const MAX_BYTES = 3 * 1024 * 1024;

// the real image type, read from the first bytes (the Content-Type header can lie)
function sniff(b) {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b.toString("latin1", 1, 4) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.toString("latin1", 0, 4) === "GIF8") return "image/gif";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WAVE") return "audio/wav";
  if (b.toString("latin1", 0, 4) === "OggS") return "audio/ogg";
  if (b.toString("latin1", 4, 8) === "ftyp") return "audio/mp4";
  if (b.toString("latin1", 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return null;
}

// POST /api/media   (raw image bytes as the body, max 3 MB)  ->  { id }
router.post("/", requireAdmin, limit(60), express.raw({ type: () => true, limit: MAX_BYTES }), async (req, res, next) => {
  try {
    const buf = Buffer.isBuffer(req.body) ? req.body : null;
    const mime = buf && sniff(buf);
    if (!mime) return res.status(400).json({ error: "الملف غير مدعوم (PNG / JPG / WEBP / GIF / MP3 / WAV / OGG / M4A)" });
    const doc = await Media.create({ kind: mime.split("/")[0], mime, data: buf, size: buf.length });
    res.status(201).json({ id: String(doc._id) });
  } catch (e) {
    next(e);
  }
});

// GET /api/media/<id>  -> the picture (used as <img src="/api/media/<id>">)
router.get("/:id", async (req, res, next) => {
  try {
    if (!MEDIA_ID.test(req.params.id)) return res.status(404).type("text/plain").send("not found");
    const m = await Media.findById(req.params.id);
    if (!m) return res.status(404).type("text/plain").send("not found");
    res.set({
      "Content-Type": m.mime,
      "Cache-Control": "public, max-age=31536000, immutable", // ids never change their content
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    // iPhone / Safari only play sound if the server answers byte ranges
    res.set("Accept-Ranges", "bytes");
    const range = req.range(m.data.length);
    if (Array.isArray(range) && range.type === "bytes") {
      const { start, end } = range[0];
      res.status(206).set("Content-Range", `bytes ${start}-${end}/${m.data.length}`);
      return res.send(m.data.subarray(start, end + 1));
    }
    res.send(m.data);
  } catch (e) {
    next(e);
  }
});

export default router;
