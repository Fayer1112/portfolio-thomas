"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";

/*
  Contact : un moniteur rétro rendu dans Blender (public/3d/terminal/monitor.webp),
  et un écran en HTML posé dessus en perspective (matrix3d calculée à partir des
  4 coins de la dalle projetés par la caméra Blender). Le texte reste du vrai texte :
  lisible par les lecteurs d'écran, liens cliquables, sélectionnable.
  Sous 768 px : pas d'image, l'écran s'affiche à plat, en pleine largeur.
*/

export const MAIL = "leloupthomas.pro@gmail.com";
export const LINKEDIN = "https://www.linkedin.com/in/thomas--leloup/";

// Coins de la dalle dans l'image (en fraction de 1020 × 1240 px), relevés dans Blender
const CORNERS = [
  [144.4 / 1020, 275.1 / 1240], // haut gauche
  [815.3 / 1020, 283.8 / 1240], // haut droit
  [808.1 / 1020, 807.6 / 1240], // bas droit
  [152.0 / 1020, 765.5 / 1240], // bas gauche
];
// Taille de référence de l'écran HTML avant projection
const SCREEN_W = 480, SCREEN_H = 380;

// Homographie qui envoie le rectangle (0,0)-(w,h) sur 4 points quelconques
function homography(w, h, pts) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = pts;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3, f = y0;
  // ramener l'entrée de [0,1]² à [0,w]×[0,h]
  const m = [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
  return `matrix3d(${m.map((v) => +v.toFixed(8)).join(",")})`;
}

export function ContactBar({ onTrack }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(MAIL); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch {}
    if (onTrack) onTrack("contact_click", { label: "email_copy" });
  };
  return (
    <div className="cbar rv">
      <p className="cbar-status">
        <span className="cbar-k">Fenêtre de lancement</span>
        <span className="cbar-v">24 décembre 2026</span>
        <span className="cbar-sep" aria-hidden="true">·</span>
        <span className="cbar-v2">CDI, freelance ou mission</span>
      </p>
      <div className="cbar-acts">
        <a className="btn-ds btn-ds-primary cbar-li" href={LINKEDIN} target="_blank" rel="noopener"
          onClick={() => { if (onTrack) onTrack("contact_click", { label: "linkedin" }); }}>
          <i className="bx bxl-linkedin-square" aria-hidden="true"/>Me contacter sur LinkedIn<span className="sr-only"> (nouvel onglet)</span>
        </a>
        <button type="button" className="btn-ds btn-ds-ghost" onClick={copy}>
          <i className={`bx ${copied ? "bx-check" : "bx-copy"}`} aria-hidden="true"/>{copied ? "Adresse copiée" : "Copier mon e-mail"}
        </button>
        <span className="sr-only" aria-live="polite">{copied ? "Adresse e-mail copiée" : ""}</span>
      </div>
    </div>
  );
}

const ROWS = [
  { k: "Nom", v: "Thomas Leloup" },
  { k: "Poste", v: "Product Designer B2B" },
  { k: "LinkedIn", v: "in/thomas--leloup", href: LINKEDIN, ext: true, track: "linkedin_terminal" },
  { k: "E-mail", v: MAIL, href: "mailto:" + MAIL, track: "email_terminal" },
  { k: "Base", v: "Niort, région parisienne et mobilité nationale" },
  { k: "Fuseau", v: "UTC+1" },
  { k: "Statut", v: "Prêt au décollage le 24.12.2026", hot: true },
];

export function Terminal({ onTrack }) {
  const wrapRef = useRef(null);
  const [tf, setTf] = useState(null);
  const [run, setRun] = useState(false);

  const fit = useCallback(() => {
    const el = wrapRef.current; if (!el) return;
    if (window.matchMedia("(max-width: 768px)").matches) { setTf(null); return; }
    const { width, height } = el.getBoundingClientRect();
    setTf(homography(SCREEN_W, SCREEN_H, CORNERS.map(([x, y]) => [x * width, y * height])));
  }, []);

  useEffect(() => {
    fit();
    const ro = new ResizeObserver(fit); if (wrapRef.current) ro.observe(wrapRef.current);
    const mq = window.matchMedia("(max-width: 768px)"); mq.addEventListener("change", fit);
    return () => { ro.disconnect(); mq.removeEventListener("change", fit); };
  }, [fit]);

  // La « recherche » se tape une seule fois, quand le moniteur arrive à l'écran
  useEffect(() => {
    const el = wrapRef.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setRun(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className={`term${tf ? " is-3d" : ""}${run ? " is-run" : ""}`} ref={wrapRef}>
      <img className="term-img" src="/3d/terminal/monitor.webp" alt="" aria-hidden="true" width="1020" height="1240" loading="lazy" decoding="async"/>
      <div className="term-screen" style={tf ? { width: SCREEN_W, height: SCREEN_H, transform: tf } : undefined}>
        <div className="term-in">
          <p className="term-l term-cmd" style={{ "--i": 0 }}><span aria-hidden="true">&gt; </span>recherche --profil "product designer"</p>
          <p className="term-l term-dim" style={{ "--i": 1 }}>1 correspondance trouvée</p>
          <dl className="term-dl">
            {ROWS.map((r, i) => (
              <div className={`term-l term-row${r.hot ? " term-hot" : ""}`} key={r.k} style={{ "--i": i + 2 }}>
                <dt>{r.k}</dt>
                <dd>
                  {r.href ? (
                    <a href={r.href} target={r.ext ? "_blank" : undefined} rel={r.ext ? "noopener" : undefined}
                      onClick={() => { if (onTrack) onTrack("contact_click", { label: r.track }); }}>
                      {r.v}{r.ext && <><span aria-hidden="true"> ↗</span><span className="sr-only"> (nouvel onglet)</span></>}
                    </a>
                  ) : r.v}
                </dd>
              </div>
            ))}
          </dl>
          <p className="term-l term-cmd" style={{ "--i": ROWS.length + 2 }} aria-hidden="true">&gt; <span className="term-cursor"/></p>
        </div>
        <div className="term-fx" aria-hidden="true"/>
      </div>
    </div>
  );
}
