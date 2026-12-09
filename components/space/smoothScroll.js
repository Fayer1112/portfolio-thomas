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

let users = 0, mo = null;
const create = () => {
  // lerp 0,15 : la page rattrape la molette en ~0,45 s (0,1 donnait ~0,75 s, jugé un peu lourd)
  lenis = new Lenis({ lerp: 0.15, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, allowNestedScroll: true, autoRaf: true });
};
const destroy = () => { lenis?.destroy(); lenis = null; };

/*
  Quand la page est bloquée (back-office ouvert, trou noir, fenêtre modale), Lenis est DÉTRUIT,
  pas mis en pause : un Lenis en pause annule chaque coup de molette (preventDefault), ce qui
  bloquait tout défilement dans le back-office. Détruit, il rend la main au défilement natif.
*/
export function startSmoothScroll() {
  if (typeof window === "undefined" || reducedMotion()) return () => {};
  users++;
  if (!mo) {
    const html = document.documentElement, body = document.body;
    const sync = () => {
      const blocked = html.classList.contains("bh-lock") || body.style.overflow === "hidden" || body.classList.contains("adm-open");
      if (blocked) { if (lenis) destroy(); } else if (!lenis) create();
    };
    mo = new MutationObserver(sync);
    mo.observe(html, { attributes: true, attributeFilter: ["class"] });
    mo.observe(body, { attributes: true, attributeFilter: ["class", "style"] });
    sync();
  }
  return () => {
    if (--users > 0) return;
    mo?.disconnect(); mo = null; destroy();
  };
}
