// Normalise text for duplicate detection: ignores case, spacing, punctuation,
// Arabic diacritics / tatweel and the different forms of alef and ya.
export const normText = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const FLAG_CODE_RX = /^[a-z0-9_-]{1,20}$/i;
