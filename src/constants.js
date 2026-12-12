// points -> default seconds for that level (the host can change the seconds on the setup screen)
export const LEVELS = [
  { points: 200, seconds: 20 },
  { points: 400, seconds: 50 },
  { points: 600, seconds: 80 },
];
export const MIN_CATS = 4;
export const MAX_CATS = 10;
export const MAX_TEAMS = 4;
export const DEFAULT_NAMES = ["الفريق الأول", "الفريق الثاني", "الفريق الثالث", "الفريق الرابع"];

// [value, label] pairs for the rules panel
export const PENALTY_OPTIONS = [
  [0, "بدون خصم"],
  [50, "خصم نصف النقاط"],
  [100, "خصم كامل النقاط"],
];
export const BONUS_OPTIONS = [
  ["off", "بدون"],
  ["double", "🔥 نقاط مضاعفة"],
  ["wager", "🎲 رهان"],
];
// the keys must match server/models/Report.js
export const REPORT_REASONS = [
  ["wrong_answer", "الإجابة خاطئة"],
  ["unclear", "السؤال غير واضح"],
  ["duplicate", "سؤال مكرر"],
  ["inappropriate", "غير مناسب"],
  ["other", "أخرى"],
];

// localStorage keys
export const SAVE_KEY = "qg_game_v2";
export const USED_KEY = "qg_used_v2";
export const RULES_KEY = "qg_rules_v1";
