import { useState } from "react";
import { api } from "../api.js";
import { CSV_TEMPLATE, parseImportText } from "./parseImport.js";

// Bulk import from a CSV / JSON file: first a preview (nothing is saved), then the real import.
export default function ImportTab({ say, onChanged }) {
  const [text, setText] = useState("");
  const [createMissing, setCreateMissing] = useState(false);
  const [parsed, setParsed] = useState(null); // { items, categories }
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setParsed(null);
    setReport(null);
  };
  const readFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      setText(await file.text());
      reset();
    }
  };

  const draft = async () => {
    const topic = window.prompt("عن أي فئة؟")?.trim();
    if (!topic) return;
    setBusy(true);
    try {
      setText(JSON.stringify(await api.draft(topic), null, 2));
      setCreateMissing(true);
      reset();
      say("راجع الأسئلة والإجابات قبل الاستيراد");
    } catch (e) {
      say(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const send = async (dryRun, data = parsed) =>
    api.importQuestions({ items: data.items, categories: data.categories, createMissing, dryRun });

  const preview = async () => {
    setBusy(true);
    try {
      const data = parseImportText(text);
      setParsed(data);
      setReport(await send(true, data));
    } catch (e) {
      reset();
      say(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const run = async () => {
    setBusy(true);
    try {
      const r = await send(false);
      say(`تمت إضافة ${r.added} سؤال ✓${r.duplicates ? ` (تخطي ${r.duplicates} مكرر)` : ""}`);
      setText("");
      reset();
      onChanged();
    } catch (e) {
      say(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "questions-template.csv" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <h3>استيراد أسئلة</h3>
      <p className="hint">
        ملف CSV بالأعمدة: الفئة، المستوى (200/400/600)، السؤال، الإجابة، العلم (اختياري) — أو ملف JSON من زر «تصدير JSON». الفئة يمكن أن تكون اسمها أو
        مفتاحها. الأسئلة الموجودة مسبقاً في نفس الفئة تُتخطّى تلقائياً.{" "}
        <button className="link" onClick={downloadTemplate}>
          تنزيل قالب CSV
        </button>
      </p>
      <div className="row">
        <label className="btn alt">
          📂 اختر ملفاً
          <input type="file" accept=".csv,.json,.txt,text/csv,application/json" hidden onChange={readFile} />
        </label>
        <button className="btn alt" disabled={busy} onClick={draft}>
          ✨ مسودة بالذكاء الاصطناعي
        </button>
        <label className="chk">
          <input type="checkbox" checked={createMissing} onChange={(e) => (setCreateMissing(e.target.checked), reset())} /> إنشاء الفئات غير الموجودة
        </label>
      </div>
      <textarea
        className="imp"
        rows={8}
        dir="auto"
        placeholder="…أو الصق المحتوى هنا (CSV أو JSON)"
        value={text}
        onChange={(e) => (setText(e.target.value), reset())}
      />
      <div className="row">
        <button className="btn" disabled={!text.trim() || busy} onClick={preview}>
          {busy && !report ? "…" : "معاينة"}
        </button>
        {report && report.added > 0 && (
          <button className="btn ok" disabled={busy} onClick={run}>
            استيراد {report.added} سؤال
          </button>
        )}
      </div>

      {report && (
        <div className="impreport">
          <p>
            <b>{report.total}</b> صف — جديد: <b className="okc">{report.added}</b> · مكرر: <b>{report.duplicates}</b> · غير صالح:{" "}
            <b className={report.invalid ? "badc" : ""}>{report.invalid}</b>
          </p>
          {report.createdCategories.length > 0 && <p>فئات جديدة ستُنشأ: {report.createdCategories.join("، ")}</p>}
          {report.invalidSamples.length > 0 && (
            <details open>
              <summary>صفوف غير صالحة</summary>
              <ul>
                {report.invalidSamples.map((x) => (
                  <li key={x.row}>
                    صف {x.row}: {x.error}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {report.duplicateSamples.length > 0 && (
            <details>
              <summary>أسئلة مكررة (ستُتخطّى)</summary>
              <ul>
                {report.duplicateSamples.map((x) => (
                  <li key={x.row}>
                    صف {x.row}: {x.q}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}
