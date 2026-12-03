"use client";
import React from "react";
import { useMission, coreDone, isReady, CORE_STEPS, STEP_META } from "./store";

/*
  Bande Mission du hero — les trois étapes sont visibles dès l'arrivée.
  Lecture seule : les actions restent dans le panneau flottant et au pas de tir.
*/
export default function MissionStrip() {
  const m = useMission();
  const done = coreDone(m);
  const ready = isReady(m);
  return (
    <div className={`mstrip afu d5${ready ? " is-ready" : ""}`} role="group" aria-label="Mission : trois étapes pour lancer la fusée">
      <div className="mstrip-head">
        <span className="mstrip-eye">Mission</span>
        <span className="mstrip-count">{m.launched ? "Accomplie" : ready ? "Prêt au décollage" : `${done} / 3`}</span>
      </div>
      <ol className="mstrip-list">
        {CORE_STEPS.map((k) => (
          <li key={k} className={`mstrip-step${m[k] ? " is-done" : ""}`}>
            <span className="ms-dot" aria-hidden="true">
              {m[k]
                ? <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
                : STEP_META[k].n}
            </span>
            <span>{STEP_META[k].label}<span className="sr-only">{m[k] ? " : validée" : " : à faire"}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}
