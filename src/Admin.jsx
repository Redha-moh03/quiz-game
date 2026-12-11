import { useCallback, useEffect, useState } from "react";
import { api, getAdminKey, setAdminKey } from "./api.js";
import { Toast, useToast } from "./components/Toast.jsx";
import CategoriesTab from "./admin/CategoriesTab.jsx";
import FlagsTab from "./admin/FlagsTab.jsx";
import GroupsTab from "./admin/GroupsTab.jsx";
import ImportTab from "./admin/ImportTab.jsx";
import QuestionsTab from "./admin/QuestionsTab.jsx";
import ReportsTab from "./admin/ReportsTab.jsx";
import StatsTab from "./admin/StatsTab.jsx";

const EXPORTS = [
  ["js", "questions.js (نفس صيغة الملف القديم)"],
  ["txt", "ملف نصي مقروء (.txt)"],
  ["json", "JSON (نسخة كاملة)"],
];

// The admin shell: key check, tab bar, shared data. Every tab lives in src/admin/.
export default function Admin() {
  const [auth, setAuth] = useState("checking"); // checking | need-key | ok | error
  const [keyInput, setKeyInput] = useState("");
  const [tab, setTab] = useState("questions");
  const [focus, setFocus] = useState(null); // { search } -> open the questions tab already filtered (from a report)
  const [cats, setCats] = useState([]);
  const [groups, setGroups] = useState([]);
  const [flags, setFlags] = useState([]);
  const [openReports, setOpenReports] = useState(0);
  const [toast, say] = useToast();

  const reload = useCallback(async () => {
    const [c, g, f, r] = await Promise.all([api.categories(), api.groups(), api.flags(), api.reportsCount()]);
    setCats(c);
    setGroups(g);
    setFlags(f);
    setOpenReports(r.open);
  }, []);

  const check = useCallback(async () => {
    try {
      await api.adminCheck();
      await reload();
      setAuth("ok");
    } catch (e) {
      if (e.status === 401) {
        setAuth("need-key");
        if (getAdminKey()) say("المفتاح غير صحيح", true);
      } else {
        setAuth("error");
        say(e.message, true);
      }
    }
  }, [reload, say]);

  useEffect(() => {
    check();
  }, [check]);

  const submitKey = (e) => {
    e.preventDefault();
    setAdminKey(keyInput.trim());
    setAuth("checking");
    check();
  };

  const header = (
    <>
      <h1>⚙️ إدارة اللعبة</h1>
      <p className="hint">
        <a href="#/">← العودة للعبة</a>
      </p>
    </>
  );

  if (auth === "checking")
    return (
      <div className="wrap center admin">
        {header}
        <p className="hint">جاري التحقق…</p>
      </div>
    );

  if (auth === "need-key" || auth === "error")
    return (
      <div className="wrap center admin">
        {header}
        {auth === "need-key" ? (
          <form className="row" onSubmit={submitKey}>
            <input type="password" placeholder="مفتاح الإدارة (ADMIN_KEY)" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} autoFocus />
            <button className="btn" type="submit">
              دخول
            </button>
          </form>
        ) : (
          <button
            className="btn"
            onClick={() => {
              setAuth("checking");
              check();
            }}
          >
            إعادة المحاولة
          </button>
        )}
        <Toast toast={toast} />
      </div>
    );

  const download = async (format) => {
    try {
      const blob = await api.exportFile(format);
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement("a"), { href: url, download: `questions-${new Date().toISOString().slice(0, 10)}.${format}` });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say("تم تنزيل الملف ✓");
    } catch (e) {
      say(e.message, true);
    }
  };

  const editQuestion = (search) => {
    setFocus({ search: (search || "").slice(0, 60), n: Date.now() });
    setTab("questions");
  };

  const tabs = [
    ["questions", "الأسئلة"],
    ["import", "استيراد"],
    ["stats", "الإحصائيات"],
    ["reports", "البلاغات"],
    ["categories", "الفئات"],
    ["groups", "المجموعات"],
    ["flags", "الأعلام"],
  ];

  return (
    <div className="wrap admin">
      {header}
      <div className="tabs">
        {tabs.map(([id, label]) => (
          <button key={id} className={"btn" + (tab === id ? "" : " alt")} onClick={() => setTab(id)}>
            {label}
            {id === "reports" && openReports > 0 && <b className="count">{openReports}</b>}
          </button>
        ))}
        {getAdminKey() && (
          <button
            className="btn alt"
            onClick={() => {
              setAdminKey("");
              setAuth("need-key");
            }}
          >
            خروج
          </button>
        )}
      </div>

      <div className="row export">
        <span>⬇️ تصدير كل الأسئلة:</span>
        {EXPORTS.map(([f, label]) => (
          <button key={f} className="btn alt sm" onClick={() => download(f)}>
            {label}
          </button>
        ))}
      </div>

      <datalist id="flag-codes">
        {flags.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>

      {tab === "questions" && <QuestionsTab key={focus?.n} cats={cats} say={say} onChanged={reload} focus={focus} />}
      {tab === "import" && <ImportTab say={say} onChanged={reload} />}
      {tab === "stats" && <StatsTab cats={cats} say={say} onChanged={reload} />}
      {tab === "reports" && <ReportsTab cats={cats} say={say} onChanged={reload} onEdit={editQuestion} />}
      {tab === "categories" && <CategoriesTab cats={cats} groups={groups} say={say} reload={reload} />}
      {tab === "groups" && <GroupsTab cats={cats} groups={groups} say={say} reload={reload} />}
      {tab === "flags" && <FlagsTab flags={flags} say={say} reload={reload} />}

      <Toast toast={toast} />
    </div>
  );
}
