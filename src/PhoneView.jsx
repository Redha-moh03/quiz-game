import { useEffect, useState } from "react";
import { api } from "./api.js";

// #/b/<code> = player buzzer, #/h/<code>.<hostKey> = private question + answer for the host
export default function PhoneView({ code, hostKey }) {
  const [room, setRoom] = useState(null);
  const [team, setTeam] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const load = () => api.room(code, hostKey).then((r) => (setRoom(r), setError("")), (e) => setError(e.message));
    load();
    const t = setInterval(load, 1000);
    return () => clearInterval(t);
  }, [code, hostKey]);

  if (!room) return <div className="wrap center">{error || "…"}</div>;
  return (
    <div className="wrap center">
      {error && <div className="err">{error}</div>}
      {hostKey ? (
        <>
          <h2>{room.q || "بانتظار السؤال…"}</h2>
          <div className="ans">{room.a}</div>
        </>
      ) : team === null || !room.teams[team] ? (
        <>
          <h2>اختر فريقك</h2>
          {room.teams.map((n, i) => (
            <button key={i} className="btn big-btn" onClick={() => setTeam(i)}>
              {n}
            </button>
          ))}
        </>
      ) : (
        <>
          <h2>{room.teams[team]}</h2>
          <button
            className="btn buzzer"
            disabled={!room.round || room.buzzed !== null || room.locked.includes(team)}
            onClick={() => api.buzz(code, team).then((r) => setRoom({ ...room, ...r }), (e) => setError(e.message))}
          >
            🔔
          </button>
          {room.buzzed !== null && <p className="big">⚡ {room.teams[room.buzzed]}</p>}
        </>
      )}
    </div>
  );
}
