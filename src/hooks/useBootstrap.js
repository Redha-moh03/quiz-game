import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { SAVE_KEY } from "../constants.js";
import { readSavedGame } from "../game/persist.js";
import { store } from "../storage.js";

// Loads config / categories / groups, and resumes a game that was saved before a refresh.
export function useBootstrap(dispatch) {
  const [status, setStatus] = useState({ state: "loading", error: "" });
  const [data, setData] = useState({ config: null, categories: [], groups: [] });
  const [questions, setQuestions] = useState({});
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setStatus({ state: "loading", error: "" });
        const [config, categories, groups] = await Promise.all([api.config(), api.categories(), api.groups()]);
        if (!alive) return;
        setData({ config, categories, groups });
        const saved = readSavedGame(categories);
        if (saved) {
          const qs = saved.phase === "board" ? await api.questions(saved.chosen) : {};
          if (!alive) return;
          setQuestions(qs);
          dispatch({ type: "LOAD", saved });
        } else store.del(SAVE_KEY);
        setStatus({ state: "ready", error: "" });
      } catch (e) {
        if (alive) setStatus({ state: "error", error: e.message });
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt, dispatch]);

  const setCategories = useCallback((categories) => setData((d) => ({ ...d, categories })), []);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...status, ...data, setCategories, questions, setQuestions, retry };
}
