import { useCallback, useEffect, useRef, useState } from "react";

// const [toast, say] = useToast();   say("تم الحفظ")   say("خطأ", true)   <Toast toast={toast} />
export function useToast(ms = 3500) {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const say = useCallback(
    (text, bad = false) => {
      setToast({ text, bad });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), ms);
    },
    [ms],
  );
  useEffect(() => () => clearTimeout(timer.current), []);
  return [toast, say];
}

export function Toast({ toast }) {
  return toast ? <div className={"toast" + (toast.bad ? " bad" : "")}>{toast.text}</div> : null;
}
