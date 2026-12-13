import { useEffect, useMemo, useReducer, useState } from "react";
import { api } from "./api.js";
import { Toast, useToast } from "./components/Toast.jsx";
import { DEFAULT_NAMES, RULES_KEY, SAVE_KEY } from "./constants.js";
import { pickBonusKey } from "./game/categories.js";
import { gameReducer, initialGame, persistable } from "./game/reducer.js";
import { useBootstrap } from "./hooks/useBootstrap.js";
import { useQuestion } from "./hooks/useQuestion.js";
import { useUsedQuestions } from "./hooks/useUsedQuestions.js";
import { useWakeLock } from "./hooks/useWakeLock.js";
import Board from "./screens/Board.jsx";
import End from "./screens/End.jsx";
import Setup from "./screens/Setup.jsx";
import { sound } from "./sound.js";
import { store } from "./storage.js";

function Splash({ children }) {
  return (
    <div className="wrap center">
      <h1>🏆 تحدي الفرق</h1>
      {children}
    </div>
  );
}

export default function App() {
  const [game, dispatch] = useReducer(gameReducer, null, initialGame);
  const boot = useBootstrap(dispatch);
  const used = useUsedQuestions();
  const [toast, say] = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(sound.isMuted());

  const catMap = useMemo(() => new Map(boot.categories.map((c) => [c.id, c])), [boot.categories]);

  // the running game survives a page refresh; the chosen rules are remembered for the next game
  useEffect(() => {
    if (game.phase !== "setup") store.set(SAVE_KEY, persistable(game));
  }, [game]);
  useEffect(() => {
    if (game.phase === "setup") store.set(RULES_KEY, game.rules);
  }, [game.phase, game.rules]);
  useWakeLock(game.phase === "board");

  // every closed question: update the game, and tell the server how it went (for the difficulty stats)
  const onFinish = (entry) => {
    dispatch({ type: "FINISH", entry });
    if (entry.qid) api.logResult(entry.qid, entry.outcome).catch(() => {});
  };
  const q = useQuestion({
    game,
    dispatch,
    questions: boot.questions,
    used,
    onFinish,
    onRecycle: (catId) => say(`كل أسئلة «${catMap.get(catId)?.name ?? ""}» في هذا المستوى سبق استخدامها، تمت إعادتها`),
  });

  // ---------- starting / restarting ----------
  const names = () => game.names.map((n, i) => n.trim() || DEFAULT_NAMES[i]);
  const bonusKey = () => {
    if (game.rules.bonus === "off") return null;
    if (!game.rules.ownBoards) return pickBonusKey(game.chosen);
    return game.names.map((_, team) => `${team}:${pickBonusKey(game.chosen)}`);
  };

  const begin = async (type) => {
    setBusy(true);
    setError("");
    try {
      boot.setQuestions(await api.questions(game.chosen)); // fresh questions every round
      used.clearSeen();
      dispatch(type === "START" ? { type, names: names(), bonusKey: bonusKey() } : { type, bonusKey: bonusKey() });
    } catch (e) {
      setError(e.message);
      say(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  // finished games, for the leaderboard on the setup screen
  const remember = () => {
    if (!game.log.length) return;
    const max = Math.max(...game.scores);
    const winners = game.names.filter((_, i) => game.scores[i] === max);
    store.set("qg_history", [...store.get("qg_history", []), { at: Date.now(), winners }].slice(-100));
  };

  const newGame = () => {
    remember();
    store.del(SAVE_KEY);
    dispatch({ type: "NEW_GAME" });
    api.categories().then(boot.setCategories).catch(() => {}); // pick up edits made in the admin page
  };

  const resetUsed = () => {
    used.reset();
    setError("");
  };

  const undo = () => {
    const last = game.log[game.log.length - 1];
    if (!last) return;
    dispatch({ type: "UNDO" });
    if (last.qid) api.logResult(last.qid, last.outcome, true).catch(() => {});
    // the end screen has no questions in memory when it was restored after a refresh
    if (!Object.keys(boot.questions).length) api.questions(game.chosen).then(boot.setQuestions).catch(() => {});
  };

  const endGame = () => {
    if (!window.confirm("إنهاء اللعبة الآن؟")) return;
    q.close();
    dispatch({ type: "END" });
  };

  const toggleMute = () => {
    sound.setMuted(!muted);
    setMuted(!muted);
  };

  // ---------- screens ----------
  if (boot.state === "loading")
    return (
      <Splash>
        <p className="hint">جاري التحميل…</p>
      </Splash>
    );
  if (boot.state === "error")
    return (
      <Splash>
        <div className="err">{boot.error}</div>
        <p className="hint">تأكد أن الخادم يعمل (npm run dev داخل مجلد server)</p>
        <button className="btn" onClick={boot.retry}>
          إعادة المحاولة
        </button>
      </Splash>
    );

  return (
    <>
      {game.phase === "setup" && (
        <Setup
          game={game}
          dispatch={dispatch}
          categories={boot.categories}
          groups={boot.groups}
          busy={busy}
          error={error}
          onStart={() => begin("START")}
          onResetUsed={resetUsed}
        />
      )}
      {game.phase === "board" && (
        <Board game={game} dispatch={dispatch} catMap={catMap} q={q} config={boot.config} muted={muted} onUndo={undo} onMute={toggleMute} onEnd={endGame} />
      )}
      {game.phase === "end" && <End game={game} dispatch={dispatch} used={used} catMap={catMap} busy={busy} onNew={newGame} onRematch={() => {
        remember();
        begin("REMATCH");
      }} onUndo={undo} />}
      <Toast toast={toast} />
    </>
  );
}
