import React, { useId } from "react";

/*
  Couverture par défaut d'un projet : l'horizon d'une planète, éclairé par une seule lumière.
  Le cadrage dépend de l'identifiant du projet (toujours le même pour un même projet).
  Utilisée quand le projet n'a pas d'image, par exemple parce qu'il est confidentiel :
  elle ne montre volontairement aucun écran, pour ne rien laisser croire.
*/
const FRAMES = [
  { cx: 560, cy: 520, r: 400, a: 215 },
  { cx: 180, cy: 470, r: 340, a: 300 },
  { cx: 640, cy: 20,  r: 300, a: 130 },
  { cx: 400, cy: 640, r: 480, a: 270 },
  { cx: 90,  cy: 90,  r: 330, a: 45 },
  { cx: 760, cy: 380, r: 380, a: 190 },
];

function frameOf(id) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return FRAMES[h % FRAMES.length];
}

export default function HorizonCover({ id = "", frame }) {
  const uid = useId().replace(/:/g, "");
  const f = FRAMES[frame % FRAMES.length] || frameOf(id);
  // direction de la lumière, en unités de la boîte du disque
  const rad = (f.a * Math.PI) / 180, lx = Math.cos(rad) / 2, ly = Math.sin(rad) / 2;
  return (
    <svg className="hz" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id={`rim${uid}`}>
          <stop offset=".55" stopColor="var(--brand-500)" stopOpacity="0"/>
          <stop offset=".9" stopColor="var(--brand-500)" stopOpacity=".55"/>
          <stop offset=".985" stopColor="var(--brand-300)"/>
          <stop offset="1" stopColor="var(--ink-1)"/>
        </radialGradient>
        <linearGradient id={`lit${uid}`} x1={.5 + lx} y1={.5 + ly} x2={.5 - lx} y2={.5 - ly}>
          <stop offset="0" stopColor="#fff"/>
          <stop offset=".45" stopColor="#fff" stopOpacity=".12"/>
          <stop offset=".7" stopColor="#fff" stopOpacity="0"/>
        </linearGradient>
        <mask id={`m${uid}`}><circle cx={f.cx} cy={f.cy} r={f.r} fill={`url(#lit${uid})`}/></mask>
      </defs>
      <rect width="800" height="450" fill="var(--space-1)"/>
      <circle cx={f.cx} cy={f.cy} r={f.r} fill="var(--space-0)"/>
      <circle cx={f.cx} cy={f.cy} r={f.r} fill={`url(#rim${uid})`} mask={`url(#m${uid})`}/>
    </svg>
  );
}
