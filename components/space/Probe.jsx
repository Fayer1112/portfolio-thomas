"use client";
import React, { useEffect, useRef } from "react";
import { BODY, PARTS, panelsAt } from "./probeModel";
import { reducedMotion } from "./PlanetGL";

/*
  La sonde du fil conducteur, dessinée comme un plan technique (canvas 2D, aucune dépendance).
  part = 0 à 4 : la pièce du chapitre arrive et se monte ; les précédentes sont en place,
  les suivantes restent en filigrane. part = 5 : la sonde est complète et à l'écoute.
  Violet, rosé puis orange : la pièce montée, éclairée d'un côté. Ambre : ce qui circule (lumière, courant, poussée, signal).
  Le défilement et la souris font tourner la sonde. En pause hors écran.
  Mouvement réduit : une seule image, pièce montée.
*/

const FULL = PARTS.length;
const BUILD_MS = 1600;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const clamp = (v) => Math.min(1, Math.max(0, v));
const cssVar = (s, k) => s.getPropertyValue(k).trim();

export default function Probe({ part = 0 }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current, g = cv?.getContext("2d");
    if (!g) return;
    const still = reducedMotion();
    const css = getComputedStyle(document.documentElement);
    const C = {
      ink: cssVar(css, "--ink-1"), line: cssVar(css, "--ink-3"), hi: cssVar(css, "--brand-300"), rose: cssVar(css, "--rose-400"), warm: cssVar(css, "--energy-600"),
      fill: cssVar(css, "--brand-500"), energy: cssVar(css, "--energy-300"), bg: cssVar(css, "--space-0"),
    };
    const cur = PARTS[part] || null;
    const cam = cur ? { look: cur.look, zoom: cur.zoom } : { look: [0, 0.1, 0], zoom: 0.92 };
    let w = 0, h = 0, dpr = 1, raf = 0, visible = false, build = still ? 1 : 0, last = 0;
    const mouse = { x: 0, y: 0 }, sm = { x: 0, y: 0 };
    let P = null;   // projection de l'image en cours

    const project = (yaw, pitch) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const S = Math.min(w / 8.2, h / 4.6) * cam.zoom, [lx, ly, lz] = cam.look, D = 9;
      return (p, o) => {
        const x = p[0] - lx + (o ? o[0] : 0), y = p[1] - ly + (o ? o[1] : 0), z = p[2] - lz + (o ? o[2] : 0);
        const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
        const k = D / (D - z2);
        return [w / 2 + x1 * k * S, h / 2 - y2 * k * S, z2];
      };
    };
    // une seule passe par style ; frac : part du tracé déjà dessinée
    const stroke = (lines, color, alpha, width, o, frac = 1, dash) => {
      g.beginPath();
      const n = lines.length;
      for (let i = 0; i < n; i++) {
        const f = clamp(frac * 1.6 - (i / n) * 0.6);
        if (f <= 0) continue;
        const L = lines[i], m = Math.max(1, Math.ceil((L.length - 1) * f)), part1 = (L.length - 1) * f - (m - 1);
        let a = P(L[0], o); g.moveTo(a[0], a[1]);
        for (let j = 1; j <= m; j++) {
          const b = P(L[j], o);
          if (j === m && part1 < 1) g.lineTo(a[0] + (b[0] - a[0]) * part1, a[1] + (b[1] - a[1]) * part1);
          else g.lineTo(b[0], b[1]);
          a = b;
        }
      }
      g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]);
    };
    const fill = (faces, color, alpha, o) => {
      g.globalAlpha = alpha; g.fillStyle = color;
      for (const f of faces) {
        g.beginPath();
        f.forEach((p, i) => { const q = P(p, o); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
        g.fill();
      }
    };
    const dot = (p, r, alpha, o) => { const q = P(p, o); g.globalAlpha = alpha; g.fillStyle = C.energy; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); };
    const along = (L, t) => {     // point à la fraction t d'une ligne brisée
      const x = t * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i, a = L[i], b = L[i + 1];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };

    // ce qui vit une fois la pièce montée
    const life = (s, k) => {
      if (k <= 0) return;
      if (part === 0) {             // un rayon de lumière entre dans l'optique
        for (let i = 0; i < 3; i++) {
          const f = (s * 0.35 + i / 3) % 1, r = 0.34 * (0.35 + 0.65 * (1 - f)), y = 2.5 - f * 1.02;
          stroke([Array.from({ length: 33 }, (_, j) => [r * Math.cos(j / 32 * 6.2832), y, r * Math.sin(j / 32 * 6.2832)])], C.energy, k * Math.sin(f * Math.PI) * 0.9, 1.2);
        }
      } else if (part === 1) {      // le courant va des panneaux vers le corps
        for (const side of [-1, 1]) for (const z of [-0.275, 0, 0.275]) for (let i = 0; i < 2; i++) {
          const f = (s * 0.22 + i / 2 + (z + 0.3) * 0.7) % 1;
          dot([side * (4.2 - f * 3.5), 0, z * (1 - f * 0.5)], 1.8, k * Math.sin(f * Math.PI));
        }
      } else if (part === 2) {      // des impulsions entrent dans le processeur, une décision en sort
        cur.traces.forEach((T, i) => { const f = (s * 0.45 + i * 0.37) % 1; dot(along(T, i % 2 ? f : 1 - f), 2.4, k * Math.sin(f * Math.PI)); });
      } else if (part === 3) {      // poussée
        const flame = Array.from({ length: 14 }, (_, i) => {
          const a = i * 2.4, r = 0.36 * Math.sqrt((i + 0.5) / 14), len = 0.45 + 0.35 * Math.abs(Math.sin(s * 5 + i * 1.7)) * (1 - r);
          return [[r * Math.cos(a), cur.exit, r * Math.sin(a)], [r * 0.55 * Math.cos(a), cur.exit - len, r * 0.55 * Math.sin(a)]];
        });
        stroke(flame, C.energy, k * 0.85, 1.3);
      } else {                      // le signal : il arrive (chapitre 5), puis la sonde écoute (contact)
        const A = PARTS[4];
        for (let i = 0; i < 3; i++) {
          const raw = (s * 0.28 + i / 3) % 1, f = part === 4 ? 1 - raw : raw, r = 0.1 + f * 0.75, z = A.feed[2] + 0.1 + f * 1.3;
          stroke([Array.from({ length: 33 }, (_, j) => [r * Math.cos(j / 32 * 6.2832), A.feed[1] + r * Math.sin(j / 32 * 6.2832), z])], C.energy, k * Math.sin(raw * Math.PI) * 0.8, 1.2);
        }
        dot(A.feed, 2.6, k);
      }
    };

    // sol quadrillé et cotes, comme sur une planche de dessin
    const GRID = [];
    for (let i = -5; i <= 5; i++) GRID.push([[i * 1.1, -1.75, -5.5], [i * 1.1, -1.75, 5.5]], [[-5.5, -1.75, i * 1.1], [5.5, -1.75, i * 1.1]]);
    const ORBIT = [Array.from({ length: 73 }, (_, i) => [4.9 * Math.cos(i / 72 * 6.2832), 0, 4.9 * Math.sin(i / 72 * 6.2832)])];
    const AXES = [[[0, -3, 0], [0, 3.2, 0]], [[-6, 0, 0], [6, 0, 0]]];

    const draw = (now) => {
      const s = still ? 1.1 : now / 1000;
      const r = cv.getBoundingClientRect(), pos = still ? 0 : (r.top + r.height / 2) / window.innerHeight - 0.5;
      sm.x += (mouse.x - sm.x) * 0.06; sm.y += (mouse.y - sm.y) * 0.06;
      P = project(-0.62 + pos * 0.55 + sm.x * 0.16 + (still ? 0 : Math.sin(s * 0.3) * 0.07), 0.44 - pos * 0.18 + sm.y * 0.08);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      stroke(GRID, C.line, 0.13, 1); stroke(AXES, C.line, 0.28, 1, null, 1, [2, 6]); stroke(ORBIT, C.line, 0.35, 1, null, 1, [1, 5]);

      stroke(BODY.lines, C.ink, cur ? 0.5 : 0.75, 1);
      PARTS.forEach((p, i) => {
        if (i === part) return;
        if (i < part) stroke(p.lines, C.ink, cur ? 0.42 : 0.75, 1);
        else stroke(p.lines, C.line, 0.13, 1);
      });
      if (cur) {
        const e = easeOut(build), o = cur.dir.map((d) => d * (1 - e));
        const m = part === 1 ? panelsAt(0.12 + 0.88 * e) : cur;
        fill(m.faces, C.fill, (part === 1 ? 0.34 : 0.13) * e, o);
        // lumière chaude d'un côté de la pièce, violet de l'autre
        const c = P(cur.anchor, o), R = Math.min(w, h * 1.6) * (part === 1 ? 0.42 : 0.24), mid = part === 1 ? w / 2 : c[0] - R * 0.35;
        const lit = g.createLinearGradient(mid - R, 0, mid + R, h * 0.35);
        lit.addColorStop(0, C.hi); lit.addColorStop(0.5, C.hi); lit.addColorStop(0.75, C.rose); lit.addColorStop(1, C.warm);
        stroke(m.lines, lit, 0.95, 1.3, o, clamp(build * 1.5));
        // légende : trait de rappel et nom de la pièce
        const k = clamp((build - 0.75) * 4);
        if (k > 0) {
          const a = P(cur.anchor), d = cur.side || 1, tw = 13 * 0.6 * cur.name.length;
          const ex = d > 0 ? Math.min(w * 0.86 - tw - 20, a[0] + 46) : Math.max(w * 0.14 + tw + 20, a[0] - 46), ey = Math.max(h * 0.12, a[1] - 38);
          g.globalAlpha = k * 0.9; g.strokeStyle = C.ink; g.lineWidth = 1; g.beginPath();
          g.moveTo(a[0], a[1]); g.lineTo(a[0] + (ex - a[0]) * k, a[1] + (ey - a[1]) * k); if (k === 1) g.lineTo(ex + 14 * d, ey); g.stroke();
          const tx = d > 0 ? ex + 20 : ex - 20 - tw;
          g.globalAlpha = k * 0.85; g.fillStyle = C.bg; g.fillRect(tx - 4, ey - 10, tw + 8, 20); g.globalAlpha = k;
          g.fillStyle = C.ink; g.beginPath(); g.arc(a[0], a[1], 2.5, 0, 7); g.fill();
          g.globalAlpha = k; g.font = "500 13px 'DM Mono', ui-monospace, monospace"; g.textBaseline = "middle"; g.fillText(cur.name, tx, ey);
        }
      }
      life(s, cur ? clamp((build - 0.7) * 3.3) : 1);
      g.globalAlpha = 1;
    };

    const loop = (now) => {
      if (!visible || document.hidden) { raf = 0; return; }
      const dt = Math.min(50, now - (last || now)); last = now;
      if (build < 1) build = Math.min(1, build + dt / BUILD_MS);
      draw(now); raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && visible && !still && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight;
      if (!w || !h) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      if (!raf) draw(performance.now());
    };
    const ro = new ResizeObserver(resize); ro.observe(cv); resize();
    // le montage commence quand la pièce est vraiment à l'écran
    const io = new IntersectionObserver(([e]) => { visible = e.intersectionRatio >= 0.3; start(); }, { threshold: [0, 0.3] });
    io.observe(cv);
    const onMove = (e) => { mouse.x = (e.clientX / window.innerWidth - 0.5) * 2; mouse.y = (e.clientY / window.innerHeight - 0.5) * 2; };
    if (!still) window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("visibilitychange", start);
    if (still) document.fonts?.ready.then(() => draw(0));
    return () => { visible = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", start); };
  }, [part]);

  return (
    <div className="probe" aria-hidden="true">
      <canvas ref={ref}/>
      <ol className="probe-bar">
        {PARTS.map((p, i) => <li key={p.id} className={i === part ? "is-now" : i < part || part === FULL ? "is-done" : ""}><span>{p.name}</span></li>)}
      </ol>
    </div>
  );
}
