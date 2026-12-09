"use client";
/*
  Défilement amorti à la molette et au pavé tactile (Lenis). Le défilement reste
  natif : barre de défilement, ancres, clavier, lecteurs d'écran ne changent pas.
  Rien au toucher (le mobile garde son inertie native), rien en mouvement réduit.
  Coupé pendant l'aspiration du trou noir et quand une fenêtre bloque la page.
*/
import Lenis from "lenis";
import { reducedMotion } from "./PlanetGL";

let lenis = null;
export const getLenis = () => lenis;

export function startSmoothScroll() {
  if (typeof window === "undefined" || reducedMotion() || lenis) return () => {};
  // lerp 0,15 : la page rattrape la molette en ~0,45 s (0,1 donnait ~0,75 s, jugé un peu lourd)
  lenis = new Lenis({ lerp: 0.15, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, allowNestedScroll: true, autoRaf: true });
  const html = document.documentElement, body = document.body;
  const sync = () => {
    const blocked = html.classList.contains("bh-lock") || body.style.overflow === "hidden" || body.classList.contains("adm-open");
    if (blocked) lenis.stop(); else lenis.start();
  };
  const mo = new MutationObserver(sync);
  mo.observe(html, { attributes: true, attributeFilter: ["class"] });
  mo.observe(body, { attributes: true, attributeFilter: ["class", "style"] });
  sync();
  return () => { mo.disconnect(); lenis?.destroy(); lenis = null; };
}
