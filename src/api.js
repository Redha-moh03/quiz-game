// Everything the frontend knows about the server lives here.
// In dev, Vite proxies /api -> http://localhost:5000 (see vite.config.js).
// If the API is on another domain, build with VITE_API_URL=https://your-api.example.com
const BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "") + "/api";
const KEY = "qg_admin_key";

export const getAdminKey = () => {
  try {
    return sessionStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};
export const setAdminKey = (k) => {
  try {
    if (k) sessionStorage.setItem(KEY, k);
    else sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
};

// low level: adds the admin key, a timeout (flaky Wi-Fi must not freeze the game) and readable errors
async function request(path, { method = "GET", body, rawBody, headers = {}, admin = false, timeout = 15000 } = {}) {
  const h = { ...headers };
  if (body !== undefined) h["Content-Type"] = "application/json";
  if (admin) {
    const k = getAdminKey();
    if (k) h["x-admin-key"] = k;
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: h,
      body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
      signal: ctl.signal,
    });
  } catch (e) {
    throw new Error(e?.name === "AbortError" ? "انتهت مهلة الاتصال بالخادم" : "تعذّر الاتصال بالخادم");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* not json */
    }
    const e = new Error(data?.error || `خطأ في الخادم (${res.status})`);
    e.status = res.status;
    e.data = data;
    throw e;
  }
  return res;
}

async function call(path, opts) {
  const res = await request(path, opts);
  try {
    return await res.json();
  } catch {
    return null; // empty body
  }
}

const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== "" && v != null) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const flagUrl = (code) => `${BASE}/flags/${encodeURIComponent(code)}.svg`;
export const mediaUrl = (id) => `${BASE}/media/${encodeURIComponent(id)}`;

export const api = {
  // ---- game ----
  config: () => call("/config"),
  categories: () => call("/categories"),
  groups: () => call("/groups"),
  questions: (ids) => call(`/questions?cats=${ids.map(encodeURIComponent).join(",")}`),
  // ---- secret word (yes/no) ----
  createReveal: (questionId) => call("/reveal", { method: "POST", body: { questionId } }),
  revealStatus: (token) => call(`/reveal/${token}/status`),
  revealWord: (token) => call(`/reveal/${token}`),
  revealAnswer: (token) => call(`/reveal/${token}/answer`),
  // ---- phones (buzzers / host view) ----
  createRoom: () => call("/room", { method: "POST" }),
  room: (code, key = "") => call(`/room/${code}`, { headers: { "x-host-key": key } }),
  syncRoom: (code, key, body) => call(`/room/${code}`, { method: "PUT", body, headers: { "x-host-key": key } }),
  buzz: (code, team) => call(`/room/${code}/buzz`, { method: "POST", body: { team } }),
  draft: (topic) => call("/draft", { method: "POST", body: { topic }, admin: true, timeout: 100000 }),
  // ---- admin ----
  adminCheck: () => call("/admin/check", { admin: true }),
  adminQuestions: (filters) => call(`/questions/admin${qs(filters)}`, { admin: true }),
  addQuestion: (b) => call("/questions", { method: "POST", body: b, admin: true }),
  updateQuestion: (id, b) => call(`/questions/${id}`, { method: "PUT", body: b, admin: true }),
  deleteQuestion: (id) => call(`/questions/${id}`, { method: "DELETE", admin: true }),
  addCategory: (b) => call("/categories", { method: "POST", body: b, admin: true }),
  updateCategory: (id, b) => call(`/categories/${id}`, { method: "PUT", body: b, admin: true }),
  deleteCategory: (id, force = false) =>
    call(`/categories/${id}${force ? "?force=true" : ""}`, { method: "DELETE", admin: true }),
  addGroup: (b) => call("/groups", { method: "POST", body: b, admin: true }),
  updateGroup: (id, b) => call(`/groups/${id}`, { method: "PUT", body: b, admin: true }),
  deleteGroup: (id) => call(`/groups/${id}`, { method: "DELETE", admin: true }),
  // download everything as a file: format = "js" | "txt" | "json"  -> Blob
  exportFile: async (format) =>
    (await request(`/export?format=${encodeURIComponent(format)}`, { admin: true, timeout: 60000 })).blob(),
  // bulk actions / import / media
  bulkQuestions: (b) => call("/questions/bulk", { method: "POST", body: b, admin: true }),
  importQuestions: (b) => call("/import", { method: "POST", body: b, admin: true, timeout: 120000 }),
  uploadMedia: async (file) =>
    (await request("/media", { method: "POST", rawBody: file, headers: { "Content-Type": file.type || "application/octet-stream" }, admin: true, timeout: 60000 })).json(),
  // ---- results, reports, stats ----
  logResult: (id, outcome, undo = false) => call("/stats/result", { method: "POST", body: { id, outcome, undo } }),
  report: (b) => call("/reports", { method: "POST", body: b }),
  statsOverview: (minAsked) => call(`/stats/overview${qs({ minAsked })}`, { admin: true }),
  resetStats: () => call("/stats/reset", { method: "POST", body: {}, admin: true }),
  reports: (status) => call(`/reports${qs({ status })}`, { admin: true }),
  reportsCount: () => call("/reports/count", { admin: true }),
  updateReport: (id, b) => call(`/reports/${id}`, { method: "PUT", body: b, admin: true }),
  deleteReport: (id) => call(`/reports/${id}`, { method: "DELETE", admin: true }),
  flags: () => call("/flags"),
  putFlag: (code, svg) => call(`/flags/${encodeURIComponent(code)}`, { method: "PUT", body: { svg }, admin: true }),
  deleteFlag: (code) => call(`/flags/${encodeURIComponent(code)}`, { method: "DELETE", admin: true }),
};
