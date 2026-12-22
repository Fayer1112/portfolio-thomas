"use client";
/*
  Vol de la planète du hero vers l'anneau de « Qui suis-je ».
  Progression liée au scroll (réversible) : 0 tout en haut, 1 quand la planète
  de la section Présentation est centrée à l'écran. Lue à chaque image par les
  deux PlanetGL (hero et Présentation) : aucune mise à jour React pendant le scroll.
  Mouvement réduit : jamais activé, chaque planète reste à sa place.
*/
import { reducedMotion } from "./PlanetGL";

export const flight = { on: false, compositor: false, raw: 0, e: 0, target: null };

const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;   // sinus : départ et arrivée doux
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// planète de la section Présentation : sa boîte donne le point d'arrivée
const findTarget = () => document.querySelector(".abs-planet .planet-gl");

// Boîte dans le document, sans les transformations (parallaxe, révélation .rv, vol) : offsetTop/Left seulement
const docBox = (el) => { let x = 0, y = 0, n = el; while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };

// Vol joué par le compositeur (ScrollTimeline) quand le navigateur sait le faire : la position suit
// le défilement image par image, même au doigt sur téléphone, sans attendre le JavaScript.
const canComposite = () => typeof window !== "undefined" && "ScrollTimeline" in window;

/* ── Courbes du vol (partagées par les deux modes) ── */
export const curves = (e) => ({ ex: Math.pow(e, 1.5), ey: e, es: 1 - Math.pow(1 - e, 1.6) });
// en vol, la planète passe derrière des textes : elle entre dans la nuit, puis se rallume à l'arrivée
const night = (e) => 1 - 0.76 * smooth(0.06, 0.24, e) * (1 - smooth(0.86, 0.98, e));
const FADE_A = 0.993;   // relais final : la planète de la section prend le dessus

export function startHeroFlight({ layer, planet, cwrap } = {}) {
  if (typeof window === "undefined" || reducedMotion()) return () => {};
  flight.on = true;
  flight.compositor = !!(layer && planet && canComposite());
  let raf = 0, geo = null, anims = [], lastVh = 0, lastW = 0, lastK = -1;

  const measure = () => {
    const t = flight.target?.isConnected ? flight.target : (flight.target = findTarget());
    if (!t) return null;
    const vh = window.innerHeight;
    const T = docBox(t);
    const g = { tx: T.x + T.w / 2, ty: T.y + T.h / 2, Rt: ABOUT.scale * T.h / 2, vh };
    g.end = Math.max(1, g.ty - vh * 0.5);   // défilement où la planète de la section est centrée
    if (planet && layer) {
      const P = docBox(planet), L = docBox(layer);
      // .hero-planet3 : left 50 %, bas du calque, translate(-50 %, 30 %) → centre de la sphère
      g.hx = P.x; g.hy = P.y + P.h * 0.8; g.R0 = HERO.scale * P.h / 2;
      g.ox = g.hx - L.x; g.oy = g.hy - L.y;
    }
    return g;
  };

  const build = () => {
    anims.forEach((a) => a.cancel()); anims = [];
    geo = measure();
    if (!geo || !flight.compositor) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max <= 0) return;
    const tl = new window.ScrollTimeline({ source: document.documentElement, axis: "block" });
    const endOff = Math.min(1, geo.end / max);
    const dx = geo.tx - geo.hx, dy = geo.ty - geo.hy, sT = geo.Rt / geo.R0;
    const frames = [];
    const N = 48;
    for (let i = 0; i <= N; i++) {
      const raw = i / N, e = ease(raw), c = curves(e);
      const s = 1 + (sT - 1) * c.es;
      frames.push({
        offset: raw * endOff,
        transform: `translate3d(${(dx * c.ex).toFixed(2)}px, ${(dy * c.ey).toFixed(2)}px, 0) scale(${s.toFixed(5)})`,
        opacity: (night(e) * (1 - smooth(FADE_A, 1, e))).toFixed(3),
      });
    }
    if (endOff < 1) frames.push({ ...frames[frames.length - 1], offset: 1 });
    layer.style.transformOrigin = `${geo.ox.toFixed(1)}px ${geo.oy.toFixed(1)}px`;
    anims.push(layer.animate(frames, { timeline: tl, fill: "both", easing: "linear" }));
    if (cwrap) {
      // le contenu du hero s'élève et s'efface un peu plus vite que la page
      const o = Math.min(1, geo.end / 1.8 / max);
      const cf = [{ offset: 0, transform: "translate3d(0,0,0)", opacity: 1 },
                  { offset: o, transform: "translate3d(0,-72px,0)", opacity: 0.1 }];
      if (o < 1) cf.push({ ...cf[1], offset: 1 });
      anims.push(cwrap.animate(cf, { timeline: tl, fill: "both", easing: "linear" }));
    }
  };

  const compute = () => {
    raf = 0;
    if (!geo) { geo = measure(); if (!geo) return; }
    flight.raw = Math.min(1, Math.max(0, window.scrollY / geo.end));
    flight.e = ease(flight.raw);
    if (!flight.compositor && cwrap) {
      const k = Math.round(Math.min(1, flight.raw * 1.8) * 1000) / 1000;
      if (k !== lastK) { lastK = k; cwrap.style.transform = k ? `translate3d(0, ${(-72 * k).toFixed(1)}px, 0)` : ""; cwrap.style.opacity = k ? (1 - k * 0.9).toFixed(3) : ""; }
    }
  };
  const req = () => { if (!raf) raf = requestAnimationFrame(compute); };
  // la page change de hauteur en chargeant (images, polices, projets) : on recale le vol
  let rb = 0;
  const rebuild = () => { clearTimeout(rb); rb = setTimeout(() => { build(); compute(); }, 120); };
  const onResize = () => {
    // barre d'adresse mobile qui apparaît ou disparaît : on ne recale pas tout pour si peu
    const w = window.innerWidth, vh = window.innerHeight;
    if (w === lastW && Math.abs(vh - lastVh) < 140) { req(); return; }
    lastW = w; lastVh = vh; rebuild();
  };
  lastW = window.innerWidth; lastVh = window.innerHeight;
  const ro = new ResizeObserver(rebuild);
  ro.observe(document.body);
  document.fonts?.ready.then(rebuild);
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", onResize);
  build(); compute();
  return () => {
    cancelAnimationFrame(raf); clearTimeout(rb); ro.disconnect();
    anims.forEach((a) => a.cancel()); anims = [];
    if (layer) layer.style.transformOrigin = "";
    if (cwrap) { cwrap.style.transform = ""; cwrap.style.opacity = ""; }
    window.removeEventListener("scroll", req);
    window.removeEventListener("resize", onResize);
    flight.on = false; flight.compositor = false; flight.raw = 0; flight.e = 0; flight.target = null;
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
    if (flight.compositor) { o.y -= o.sy || 0; if (api._fm !== "0.00") { api._fm = "0.00"; w.style.removeProperty("--fm"); api.f1("uShadow", 0); api.f1("uTilt", HERO.tilt); api.f1("uView", HERO.view); setPal(api, 0); } return; }
    if (api.prev.s !== 1 || w.style.opacity) { w.style.opacity = ""; w.style.removeProperty("--fm"); api.f1("uShadow", 0); api.f1("uTilt", HERO.tilt); api.f1("uView", HERO.view); setPal(api, 0); }
    return;
  }
  // mode compositeur : la position, l'échelle et le fondu final sont joués par le navigateur ;
  // ici seulement l'apparence (inclinaison, couleurs, fondu du bas) et l'atténuation de la parallaxe
  if (flight.compositor) {
    o.y -= o.sy || 0; o.x *= 1 - e; o.y *= 1 - e;
    api.f1("uTilt", lerp(HERO.tilt, ABOUT.tilt, e));
    api.f1("uView", lerp(HERO.view, ABOUT.view, e));
    api.f1("uRing", 1); api.f1("uRingVis", 0); api.f1("uShadow", smooth(0.6, 1, e));
    setPal(api, e);
    const fm = smooth(0, 0.45, e).toFixed(2);
    if (fm !== api._fm) { api._fm = fm; w.style.setProperty("--fm", fm); }
    o.skip = flight.raw >= 0.995;
    return;
  }
  const r = o.rect, prev = api.prev;
  const bx = r.left + r.width / 2 - prev.x, by = r.top + r.height / 2 - prev.y;   // centre sans transformation de vol
  const R0 = HERO.scale * (r.height / prev.s) / 2;
  const tr = t.getBoundingClientRect();
  const Rt = ABOUT.scale * tr.height / 2;
  // trajectoire courbe : la planète plonge d'abord, puis glisse vers l'anneau ;
  // elle rétrécit plus tôt qu'elle ne se déplace, pour ne pas écraser le titre de la section
  const { ex, es } = curves(e);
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
  const out = smooth(FADE_A, 1, e);
  w.style.opacity = (night(e) * (1 - out)).toFixed(3);
  o.skip = out >= 1;
}

let palCache = null;
function setPal(api, e) {
  if (!palCache) {
    const a = { deep: "#1A0B45", mid: "#5B2BC2", hi: "#E2B3F2", rim: "#8B5CF6", sun: "#FF9E78" };
    const b = { deep: "#140A33", mid: "#46239A", hi: "#CB8FE0", rim: "#7C3AED", sun: "#FF9468" };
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
  api.f1("uBody", smooth(FADE_A, 1, e));
  api.f1("uHole", smooth(0.72, 0.94, e));
}

export const heroWake = () => flight.on && flight.raw > 0 && flight.raw < 1;
