"use client";
import { useEffect, useState } from "react";

// Droit d'opposition à la mesure d'audience, modifiable à tout moment
export default function AnalyticsOptOut() {
  const [state, setState] = useState(null);
  useEffect(() => { try { setState(localStorage.getItem("tl_cookie_consent") === "declined" ? "off" : "on"); } catch { setState("on"); } }, []);
  if (!state) return null;
  const toggle = () => {
    const next = state === "on" ? "off" : "on";
    try {
      if (next === "off") { localStorage.setItem("tl_cookie_consent", "declined"); localStorage.removeItem("tl_an_session"); localStorage.removeItem("tl_an_seen"); }
      else localStorage.setItem("tl_cookie_consent", "accepted");
    } catch {}
    setState(next);
  };
  return (
    <p>
      Mesure de vos visites : <strong style={{ color: "#F0EDFF" }}>{state === "on" ? "active" : "désactivée"}</strong>.{" "}
      <button type="button" onClick={toggle} style={{ background: "none", border: "1px solid #3a3660", color: "#C4B5FD", borderRadius: 6, padding: "4px 10px", cursor: "pointer", font: "inherit", fontSize: 14 }}>
        {state === "on" ? "Ne plus mesurer mes visites" : "Réactiver la mesure"}
      </button>
    </p>
  );
}
