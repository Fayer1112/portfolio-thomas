"use client";
/*
  Vol de la planète du hero vers l'anneau de « Qui suis-je ».
  Progression liée au scroll (réversible) : 0 tout en haut, 1 quand la planète
  de la section Présentation est centrée à l'écran. Lue à chaque image par les
  deux PlanetGL (hero et Présentation) : aucune mise à jour React pendant le scroll.
  Mouvement réduit : jamais activé, chaque planète reste à sa place.
*/
import { reducedMotion } from "./PlanetGL";

export const flight = { on: false, raw: 0, e: 0, target: null };

const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;   // sinus : départ et arrivée doux
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// planète de la section Présentation : sa boîte donne le point d'arrivée
const findTarget = () => document.querySelector(".abs-planet .planet-gl");

export function startHeroFlight(onUpdate) {
  if (typeof window === "undefined" || reducedMotion()) return () => {};
  flight.on = true;
  let raf = 0;
  const compute = () => {
    raf = 0;
    const t = flight.target?.isConnected ? flight.target : (flight.target = findTarget());
    if (!t) return;
    const r = t.getBoundingClientRect(), vh = window.innerHeight;
    // distance à parcourir : du haut de page jusqu'à la planète centrée verticalement
    const end = r.top + r.height / 2 + window.scrollY - vh * 0.5;
    flight.raw = end > 0 ? Math.min(1, Math.max(0, window.scrollY / end)) : 1;
    flight.e = ease(flight.raw);
    onUpdate?.(flight);
  };
  const req = () => { if (!raf) raf = requestAnimationFrame(compute); };
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  compute();
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("scroll", req);
    window.removeEventListener("resize", req);
    flight.on = false; flight.raw = 0; flight.e = 0; flight.target = null;
  };
}

/* ── Réglages des deux planètes (doivent rester identiques aux props passées) ── */
export const HERO = { scale: 1.0, tilt: -0.1, view: 0.3 };
export const ABOUT = { scale: 0.42, tilt: -0.32, view: 0.2 };
const PAL_KEYS = ["cDeep", "cMid", "cHi", "cRim", "cSun"];
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lerp = (a, b, t) => a + (b - a) * t;

// La planète du hero quitte le hero et vient se loger dans l'anneau de « Qui suis-je ».
export function heroDriver(o, api) {
  if (!flight.on || o.init) return;
  const e = flight.e, t = flight.target;
  const w = api.wrap;
  if (!t || e <= 0) {
    if (api.prev.s !== 1 || w.style.opacity) { w.style.opacity = ""; w.style.removeProperty("--fm"); api.f1("uShadow", 0); api.f1("uTilt", HERO.tilt); api.f1("uView", HERO.view); setPal(api, 0); }
    return;
  }
  const r = o.rect, prev = api.prev;
  const bx = r.left + r.width / 2 - prev.x, by = r.top + r.height / 2 - prev.y;   // centre sans transformation de vol
  const R0 = HERO.scale * (r.height / prev.s) / 2;
  const tr = t.getBoundingClientRect();
  const Rt = ABOUT.scale * tr.height / 2;
  // trajectoire courbe : la planète plonge d'abord, puis glisse vers l'anneau ;
  // elle rétrécit plus tôt qu'elle ne se déplace, pour ne pas écraser le titre de la section
  const ex = Math.pow(e, 1.5), es = 1 - Math.pow(1 - e, 1.6);
  o.x = lerp(o.x, tr.left + tr.width / 2 - bx, ex);
  o.y = lerp(o.y, tr.top + tr.height / 2 - by, e);
  o.s = lerp(1, Rt / R0, es);
  // même inclinaison, même caméra, mêmes couleurs que la planète d'arrivée : le raccord ne se voit pas
  api.f1("uTilt", lerp(HERO.tilt, ABOUT.tilt, e));
  api.f1("uView", lerp(HERO.view, ABOUT.view, e));
  api.f1("uRing", 1); api.f1("uRingVis", 0); api.f1("uShadow", smooth(0.6, 1, e));
  setPal(api, e);
  // le fondu du bas (la planète se perd dans le noir du hero) s'ouvre pendant la montée
  w.style.setProperty("--fm", smooth(0, 0.45, e).toFixed(3));
  // relais final : la planète de la section prend le dessus, celle du hero s'efface et cesse de calculer
  const out = smooth(0.993, 1, e);
  w.style.opacity = out > 0 ? (1 - out).toFixed(3) : "";
  o.skip = out >= 1;
}

let palCache = null;
function setPal(api, e) {
  if (!palCache) {
    const a = { deep: "#1A0B45", mid: "#5B2BC2", hi: "#C4B5FD", rim: "#8B5CF6", sun: "#FFD29A" };
    const b = { deep: "#140A33", mid: "#46239A", hi: "#A78BFA", rim: "#7C3AED", sun: "#FFC27A" };
    palCache = ["deep", "mid", "hi", "rim", "sun"].map((k) => [hex(a[k]), hex(b[k])]);
  }
  const q = Math.round(e * 100) / 100;
  if (api._pal === q) return; api._pal = q;
  palCache.forEach(([a, b], i) => api.f3(PAL_KEYS[i], [lerp(a[0], b[0], q), lerp(a[1], b[1], q), lerp(a[2], b[2], q)]));
}

// Planète de « Qui suis-je » : anneau seul tant que la planète du hero n'est pas arrivée.
export function aboutDriver(o, api) {
  if (!flight.on) return;
  const e = flight.e;
  api.f1("uBody", smooth(0.993, 1, e));
  api.f1("uHole", smooth(0.72, 0.94, e));
}

export const heroWake = () => flight.on && flight.raw > 0 && flight.raw < 1;
