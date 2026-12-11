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

async function call(path, { method = "GET", body, admin = false } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (admin) {
    const k = getAdminKey();
    if (k) headers["x-admin-key"] = k;
  }
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("تعذّر الاتصال بالخادم");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    const e = new Error(data?.error || `خطأ في الخادم (${res.status})`);
    e.status = res.status;
    e.data = data;
    throw e;
  }
  return data;
}

const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== "" && v != null) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const flagUrl = (code) => `${BASE}/flags/${encodeURIComponent(code)}.svg`;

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
  exportFile: async (format) => {
    const k = getAdminKey();
    let res;
    try {
      res = await fetch(`${BASE}/export?format=${encodeURIComponent(format)}`, { headers: k ? { "x-admin-key": k } : {} });
    } catch {
      throw new Error("تعذّر الاتصال بالخادم");
    }
    if (!res.ok) {
      let d = null;
      try {
        d = await res.json();
      } catch {
        /* not json */
      }
      throw new Error(d?.error || `خطأ في الخادم (${res.status})`);
    }
    return res.blob();
  },
  flags: () => call("/flags"),
  putFlag: (code, svg) => call(`/flags/${encodeURIComponent(code)}`, { method: "PUT", body: { svg }, admin: true }),
  deleteFlag: (code) => call(`/flags/${encodeURIComponent(code)}`, { method: "DELETE", admin: true }),
};
