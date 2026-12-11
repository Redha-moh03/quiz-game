import { useState } from "react";
import { api, mediaUrl } from "../api.js";

const MAX_BYTES = 3 * 1024 * 1024;

// picture of a question: thumbnail + upload / replace / remove. `value` is the id of the uploaded picture ("" = none).
export default function MediaField({ value, onChange, say }) {
  const [busy, setBusy] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_BYTES) return say("الصورة أكبر من 3MB", true);
    setBusy(true);
    try {
      onChange((await api.uploadMedia(file)).id);
    } catch (err) {
      say(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="media">
      {value && <img className="thumb" src={mediaUrl(value)} alt="" />}
      <label className="btn alt sm">
        {busy ? "…" : value ? "🖼️ تغيير" : "🖼️ صورة"}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={pick} />
      </label>
      {value && (
        <button type="button" className="link" onClick={() => onChange("")}>
          إزالة
        </button>
      )}
    </span>
  );
}
