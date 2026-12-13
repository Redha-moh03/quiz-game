import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../api.js";

const saved = () => {
  try {
    return JSON.parse(sessionStorage.getItem("qg_room"));
  } catch {
    return null;
  }
};

// keeps the phones in step with the open question and shows who buzzed first
export default function Phones({ cur, names, root }) {
  const [room, setRoom] = useState(saved);
  const [show, setShow] = useState(""); // "" | "b" | "h"
  const [buzzed, setBuzzed] = useState(null);

  const create = async () => {
    const r = await api.createRoom().catch(() => null);
    if (!r) return;
    sessionStorage.setItem("qg_room", JSON.stringify(r));
    setRoom(r);
  };

  const open = cur && (cur.phase === "running" || cur.phase === "answer") && !cur.secret && !cur.bonus;
  const body = JSON.stringify({
    teams: names,
    round: open ? `${cur.id}:${cur.missed.length}` : "",
    locked: cur?.missed || [],
    q: cur?.q || "",
    a: cur?.a || "",
  });
  useEffect(() => {
    if (!room) return;
    setBuzzed(null);
    const sync = () =>
      api.syncRoom(room.code, room.hostKey, JSON.parse(body)).then(
        (r) => setBuzzed(r.buzzed),
        (e) => e.status === 404 && (sessionStorage.removeItem("qg_room"), setRoom(null)),
      );
    sync();
    const t = setInterval(sync, 1000);
    return () => clearInterval(t);
  }, [room, body]);

  const toggle = (v) => setShow(show === v ? "" : v);
  return (
    <>
      {cur && buzzed !== null && <div className="buzzed">⚡ {names[buzzed]} أولاً</div>}
      <div className="row">
        {!room ? (
          <button className="btn alt sm" onClick={create}>📱 ربط الجوالات</button>
        ) : (
          <>
            <button className="btn alt sm" onClick={() => toggle("b")}>🔔 رمز اللاعبين</button>
            <button className="btn alt sm" onClick={() => toggle("h")}>🕵️ رمز المقدّم (لا تعرضه للاعبين)</button>
          </>
        )}
      </div>
      {room && show && (
        <div className="center">
          <div className="qrbox">
            <QRCodeSVG value={`${root}#/${show}/${room.code}${show === "h" ? "." + room.hostKey : ""}`} size={200} marginSize={4} />
          </div>
        </div>
      )}
    </>
  );
}
