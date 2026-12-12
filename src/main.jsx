import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import Admin from "./Admin.jsx";
import WordView from "./WordView.jsx";
import "./styles.css";

// tiny hash router:  #/admin  -> admin page,  #/w/<token>  -> secret word (phone),  anything else -> the game
const parse = () => {
  const h = window.location.hash || "";
  const w = h.match(/^#\/w\/([a-f0-9]{24})$/i);
  if (w) return { page: "word", token: w[1] };
  if (h.startsWith("#/admin")) return { page: "admin" };
  return { page: "game" };
};

function Root() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const f = () => setRoute(parse());
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  if (route.page === "word") return <WordView key={route.token} token={route.token} />;
  if (route.page === "admin") return <Admin />;
  return <App />;
}

createRoot(document.getElementById("root")).render(<Root />);
