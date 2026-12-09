"use client";
import React, { useEffect, useRef } from "react";
import FrameSequence from "./FrameSequence";

/*
  Soleil actif — 48 images rendues dans Blender (granulation 4D qui bouge, couronne qui ondule).
  Lecture en aller-retour, mais la tête de lecture suit un cosinus : elle ralentit avant chaque
  demi-tour au lieu de repartir sèchement en arrière, et les images voisines sont fondues entre
  elles (blend) pour un mouvement continu au lieu de 12 sauts par seconde.
  Dessin limité à 30 i/s, et rien n'est dessiné quand le soleil est hors champ ou l'onglet caché.
  Mouvement réduit : une seule image fixe.
*/
const COUNT = 48;
const PERIOD = 14000; // aller-retour complet, en ms (8 s avant : surface trop nerveuse)
const STEP = 1000 / 30;

export default function SunActive() {
  const seq = useRef(null);
  const host = useRef(null);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { seq.current?.setProgress(0.5); return; }
    let raf = 0, last = -Infinity;
    const disc = host.current?.closest(".sun-disc");
    // le disque est hors champ pendant les trois quarts du cycle : on lit son opacité animée
    const visible = () => {
      if (!disc) return true;
      return parseFloat(getComputedStyle(disc).opacity) > 0.01;
    };
    let check = 0, shown = true;
    const tick = (t) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || t - last < STEP) return;
      last = t;
      if (++check >= 15) { check = 0; shown = visible(); } // une lecture de style toutes les ~0,5 s
      if (!shown) return;
      const p = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / PERIOD);
      seq.current?.setProgress(p);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <div ref={host} style={{ display: "contents" }}><FrameSequence ref={seq} className="sun-seq" dir="/3d/sun" count={COUNT} fit="contain" lazyMargin="0px" blend/></div>;
}
