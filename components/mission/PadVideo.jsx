"use client";
import React, { useEffect, useRef, useState } from "react";

/*
  Pas de tir rendu dans Blender (plan fixe, 60 i/s).
  1. La section approche : les vidéos se chargent (35 Ko + 0,7 Mo).
  2. Elle est à l'écran : les bras de la tour s'arriment à la fusée (arrimage.mp4, 2,5 s).
  3. Le compte à rebours démarre : decollage.mp4 part de l'image où l'arrimage s'arrête
     (allumage à T-0, puis ascension, 11 s en tout).
  Les vidéos ne sont jamais fondues entre elles : la première image du décollage est
  la dernière de l'arrimage, le passage de l'une à l'autre est invisible.
*/
const BASE = "/3d/rocket";
export const LIFT_VIDEO_MS = 11000;

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function PadVideo({ seq, onDocked, children }) {
  const wrapRef = useRef(null);
  const dockRef = useRef(null);
  const liftRef = useRef(null);
  const [near, setNear] = useState(false);
  const [dock, setDock] = useState("open"); // open | docking | docked
  const docked = dock === "docked";

  // Chargement seulement quand la section approche
  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Déjà arrimé si la mission est finie ou si le mouvement est réduit
  useEffect(() => {
    if (dock === "open" && (seq !== "idle" || reduced())) setDock("docked");
  }, [seq, dock]);

  // Arrimage quand le pas de tir est bien visible
  useEffect(() => {
    const el = wrapRef.current; const v = dockRef.current;
    if (!el || !v || !near || dock !== "open") return;
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio < 0.5) return;
      io.disconnect();
      setDock("docking");
      v.currentTime = 0;
      v.play().catch(() => setDock("docked"));
    }, { threshold: [0, 0.5, 0.8] });
    io.observe(el);
    return () => io.disconnect();
  }, [near, dock]);

  useEffect(() => { if (docked) onDocked?.(); }, [docked, onDocked]);

  // Décollage synchronisé sur le compte à rebours
  useEffect(() => {
    const v = liftRef.current; if (!v) return;
    if (seq === "count" && !reduced()) {
      v.currentTime = 0;
      v.play().catch(() => {});
    } else if (seq === "idle") {
      v.pause(); v.currentTime = 0;
    }
  }, [seq]);

  const show = seq === "done" ? "empty" : seq === "count" || seq === "lift" ? "lift" : docked ? "docked" : "dock";
  const preload = near ? "auto" : "none";

  return (
    <div className={`lp-pad is-${show}`} ref={wrapRef}>
      <img className="lp-pad-still lp-pad-open" src={`${BASE}/pad-open.webp`} alt="" width="720" height="1040" decoding="async" loading="lazy"/>
      <video ref={dockRef} className="lp-pad-v lp-pad-dock" src={`${BASE}/arrimage.mp4`} muted playsInline preload={preload}
        onEnded={() => setDock("docked")} aria-hidden="true"/>
      <img className="lp-pad-still lp-pad-docked" src={`${BASE}/pad-docked.webp`} alt="" width="720" height="1040" decoding="async" loading="lazy"/>
      <video ref={liftRef} className="lp-pad-v lp-pad-lift" src={`${BASE}/decollage.mp4`} muted playsInline preload={preload}
        poster={`${BASE}/pad-docked.webp`} aria-hidden="true"/>
      <img className="lp-pad-still lp-pad-empty" src={`${BASE}/pad-empty.webp`} alt="" width="720" height="1040" decoding="async" loading="lazy"/>
      {children}
    </div>
  );
}
