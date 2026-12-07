"use client";
import React, { useEffect, useId, useRef } from "react";
import { yearsLabel } from "./experiences";

/*
  Parcours en arc, selon le schéma de Thomas :
  - les expériences (de la plus ancienne à la plus récente) forment un arc au-dessus d'une planète ;
  - les dates sont sous chaque carte ;
  - une courbe en pointillés relie les cartes de gauche à droite ;
  - la fusée est posée sur la dernière étape, tout à droite.
  Au-dessous de 1025 px : une colonne, la courbe devient une ligne verticale en pointillés.
*/

// Hauteur relative de chaque étape sur l'arc : 0 au sommet, 1 aux extrémités
const arcF = (i, n) => (n < 2 ? 0 : +(1 - Math.sin((Math.PI * i) / (n - 1))).toFixed(3));

// Courbe lisse (Catmull-Rom → Bézier) passant par les centres des cartes
function curve(pts) {
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    seg.push([p1, c1, c2, p2]);
  }
  return seg;
}

export default function ParcoursArc({ items, projects, onProject, Planet }) {
  const listRef = useRef(null);
  const pathRef = useRef(null);
  const trailRef = useRef(null);    // traînée pleine qui s'élargit et s'éclaire vers la fusée
  const clipRef = useRef(null);     // révèle la traînée au passage de la fusée
  const gradRef = useRef(null);
  const uid = useId().replace(/:/g, "");
  const rocketRef = useRef(null);
  const geo = useRef(null);          // longueur de la courbe et place finale de la fusée
  const anim = useRef("idle");       // idle → run → done
  const n = items.length;

  useEffect(() => {
    const ol = listRef.current, wrap = ol;
    if (!ol) return;
    const mq = window.matchMedia("(min-width:1025px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const layout = () => {
      const cards = [...ol.querySelectorAll(".arc-card")];
      cards.forEach((c) => { c.style.minHeight = ""; });
      if (!mq.matches || cards.length < 2) {
        pathRef.current?.setAttribute("d", "");
        trailRef.current?.querySelectorAll("path").forEach((el) => el.setAttribute("d", ""));
        return;
      }
      // cartes de même hauteur pour un arc régulier
      const h = Math.max(...cards.map((c) => c.offsetHeight));
      cards.forEach((c) => { c.style.minHeight = `${h}px`; });
      // offsets (et non getBoundingClientRect) : insensibles aux transformations de l'animation d'entrée
      const list = ol.querySelector(".arc");
      const rect = (c) => ({ left: list.offsetLeft + c.offsetLeft, top: list.offsetTop + c.offsetTop, width: c.offsetWidth, height: c.offsetHeight });
      const pts = cards.map((c) => {
        const r = rect(c);
        return [r.left + r.width / 2, r.top + r.height / 2];
      });
      const seg = curve(pts);
      const f = (v) => v.toFixed(1);
      pathRef.current?.setAttribute("d", `M${f(pts[0][0])} ${f(pts[0][1])}` + seg.map((s) => `C${s[1].map(f)} ${s[2].map(f)} ${s[3].map(f)}`).join(""));
      const path = pathRef.current;
      const len = path.getTotalLength();
      // tirets de plus en plus larges et longs : 1,5 px sur l'expérience la plus ancienne, 9 px à la fusée
      // ruban à largeur variable : 1,5 px sur l'expérience la plus ancienne, 9 px à la fusée
      if (trailRef.current) {
        const L = [], R = [], N = Math.max(24, Math.round(len / 4));
        for (let i = 0; i <= N; i++) {
          const k = i / N, w = (1.5 + 7.5 * k * k) / 2;
          const p = path.getPointAtLength(len * k);
          const q = path.getPointAtLength(Math.min(len, len * k + 0.5)), o = path.getPointAtLength(Math.max(0, len * k - 0.5));
          let nx = -(q.y - o.y), ny = q.x - o.x; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          L.push(`${f(p.x + nx * w)} ${f(p.y + ny * w)}`); R.push(`${f(p.x - nx * w)} ${f(p.y - ny * w)}`);
        }
        const d = `M${L.join("L")}L${R.reverse().join("L")}Z`;
        trailRef.current.querySelectorAll("path").forEach((el) => el.setAttribute("d", d));
        gradRef.current?.setAttribute("x1", f(pts[0][0])); gradRef.current?.setAttribute("x2", f(pts[pts.length - 1][0]));
      }
      const lr = rect(cards[cards.length - 1]);
      const rh = rocketRef.current?.offsetHeight || 100, rw = rocketRef.current?.offsetWidth || 44;
      // fusée posée sur le bord haut de la dernière carte, côté droit
      geo.current = { len, rest: [lr.left + lr.width - 24 - rw / 2, lr.top - rh / 2 + 6] };
      if (anim.current !== "run") paint(anim.current === "done" ? 1 : 0, anim.current === "done" ? 1 : 0);
    };

    // t : avancée sur la courbe (0 → 1), k : atterrissage sur la dernière carte (0 → 1)
    const paint = (t, k) => {
      const g = geo.current, rk = rocketRef.current, path = pathRef.current;
      if (!g || !rk || !path) return;
      if (clipRef.current) clipRef.current.setAttribute("width", t >= 1 ? "100000" : String(Math.max(0, path.getPointAtLength(g.len * t).x + 60)));
      if (t <= 0) { rk.style.opacity = "0"; return; }
      const at = (l) => path.getPointAtLength(Math.max(0, Math.min(g.len, l)));
      const a = at(g.len * t), b = at(g.len * t + 1), c = at(g.len * t - 1);
      const ang = (Math.atan2(b.y - c.y, b.x - c.x) * 180) / Math.PI + 90;
      const x = a.x + (g.rest[0] - a.x) * k, y = a.y + (g.rest[1] - a.y) * k, r = ang * (1 - k);
      rk.style.opacity = "1";
      rk.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) rotate(${r.toFixed(1)}deg)`;
    };

    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    let fly = 0;
    const run = () => {
      if (anim.current !== "idle") return;
      wrap.classList.add("is-in");
      if (!mq.matches || reduce) { anim.current = "done"; paint(1, 1); return; }
      anim.current = "run";
      const t0 = performance.now() + 450, D = 1900, L = 450;
      const step = (now) => {
        const e = now - t0;
        if (e < 0) { paint(0, 0); fly = requestAnimationFrame(step); return; }
        if (e < D) { paint(ease(e / D), 0); fly = requestAnimationFrame(step); return; }
        const k = Math.min(1, (e - D) / L);
        paint(1, ease(k));
        if (k < 1) fly = requestAnimationFrame(step); else anim.current = "done";
      };
      fly = requestAnimationFrame(step);
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(layout); };
    schedule();
    wrap.classList.add("js-anim");
    let io = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); run(); } }, { threshold: 0.3 });
      io.observe(wrap);
    } else run();
    const ro = new ResizeObserver(schedule);
    ro.observe(ol);
    mq.addEventListener?.("change", schedule);
    document.fonts?.ready?.then(schedule);
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(fly); io?.disconnect(); if (anim.current === "run") anim.current = "idle"; ro.disconnect(); mq.removeEventListener?.("change", schedule); };
  }, [n, items]);

  return (
    <div ref={listRef} className="arc-wrap rv" style={{ "--arc-n": n }}>
      <svg className="arc-line" aria-hidden="true" focusable="false">
        <path ref={pathRef} className="arc-path"/>
        <defs>
          <linearGradient ref={gradRef} id={`${uid}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
            <stop offset="0" className="arc-trail-s0"/>
            <stop offset=".6" className="arc-trail-s1"/>
            <stop offset="1" className="arc-trail-s2"/>
          </linearGradient>
          <clipPath id={`${uid}c`}><rect ref={clipRef} x="-60" y="-200" width="0" height="4000"/></clipPath>
          <filter id={`${uid}f`} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="5"/></filter>
        </defs>
        <g ref={trailRef} className="arc-trail" clipPath={`url(#${uid}c)`}>
          <path className="arc-trail-glow" fill={`url(#${uid}g)`} filter={`url(#${uid}f)`}/>
          <path className="arc-trail-core" fill={`url(#${uid}g)`}/>
        </g>
      </svg>
      <div ref={rocketRef} className="arc-fly" aria-hidden="true">
        <img src="/3d/rocket.webp" alt="" width="264" height="600" loading="lazy" decoding="async" draggable="false"/>
      </div>
      {Planet && n > 2 && <div className="arc-planet" aria-hidden="true"><Planet/></div>}
      <ol className="arc" aria-label="Parcours, du plus ancien au plus récent">
        {items.map((x, i) => {
          const last = i === n - 1;
          const proj = x.project && projects.find((pp) => pp.id === x.project);
          return (
            <li className={`arc-step${last ? " arc-last" : ""}`} key={x.id} style={{ "--f": arcF(i, n), "--i": i }}>
              <div className="arc-card">
                {last && <img className="arc-rocket" src="/3d/rocket.webp" alt="" width="264" height="600" loading="lazy" decoding="async" draggable="false"/>}
                <h3 className="arc-org">{x.org}</h3>
                <p className="arc-role">{x.role} {x.status && <span className="xp-status">{x.status}</span>}</p>
                {x.takeaway && <p className="arc-take">{x.takeaway}</p>}
                {proj && (
                  <button type="button" className="proof-link arc-link" onClick={() => onProject(x.project)}>
                    Voir le projet<span className="sr-only"> {proj.title}</span>
                  </button>
                )}
              </div>
              <p className="arc-dates">{yearsLabel(x)}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
