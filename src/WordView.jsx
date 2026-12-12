import { useEffect, useRef, useState } from "react";
import { api } from "./api.js";

// The page a player sees after scanning the QR code (#/w/<token>).
// The word is only requested when the player taps the button, so the host's timer starts at that moment
// (and link-preview bots / QR scanners that pre-fetch the URL can't trigger it).
export default function WordView({ token }) {
  const [st, setSt] = useState({ phase: "ready", word: "", msg: "" }); // ready | loading | shown | hidden | error
  const lock = useRef(null);

  const show = async () => {
    if (st.word) return setSt((s) => ({ ...s, phase: "shown" }));
    setSt((s) => ({ ...s, phase: "loading" }));
    try {
      const { word } = await api.revealWord(token);
      setSt({ phase: "shown", word, msg: "" });
    } catch (e) {
      setSt({ phase: "error", word: "", msg: e.message });
    }
  };

  // keep the phone screen on while the word is visible
  useEffect(() => {
    if (st.phase !== "shown") return;
    navigator.wakeLock
      ?.request("screen")
      .then((l) => (lock.current = l))
      .catch(() => {});
    return () => {
      lock.current?.release?.().catch?.(() => {});
      lock.current = null;
    };
  }, [st.phase]);

  return (
    <div className="wrap center wordview">
      <h1>🙈 الكلمة السرّية</h1>

      {(st.phase === "ready" || st.phase === "hidden" || st.phase === "loading") && (
        <>
          <p className="hint">
            تأكد إن ما أحد يشوف شاشتك، وبعدين اضغط.
            <br />
            <b>الوقت يبدأ لحظة الضغط.</b>
          </p>
          <button className="btn big-btn" disabled={st.phase === "loading"} onClick={show}>
            {st.phase === "loading" ? "…" : "👁️ أظهر الكلمة"}
          </button>
        </>
      )}

      {st.phase === "shown" && (
        <>
          <div className="word">{st.word}</div>
          <p className="hint">لا تقولها بصوت عالي!</p>
          <button className="btn alt" onClick={() => setSt((s) => ({ ...s, phase: "hidden" }))}>
            إخفاء الكلمة
          </button>
        </>
      )}
      {st.phase === "error" && (
        <>
          <div className="err">{st.msg}</div>
          <button className="btn" onClick={show}>
            حاول مرة ثانية
          </button>
        </>
      )}

      {st.phase === "error" && <div className="err">{st.msg}</div>}
    </div>
  );
}
