"use client";
import React, { useEffect, useRef, useState } from "react";
import HorizonCover from "../brand/HorizonCover";
import { CASE_FIGURES } from "./caseFigures";
import { FEATURED_IDS, OTHER_IDS } from "./portfolioContent";

/*
  Section Projets, selon le schéma de Thomas.
  - 6 cartes autour d'une petite planète : 2 au-dessus, 1 à gauche, 1 à droite, 2 en dessous.
  - Chaque carte : année et client, titre, une phrase, un seul résultat, 2 tags au plus.
    Pas de recherche ni de filtres : il y a moins de projets que de filtres possibles.
  - Tablette : 2 colonnes, mobile : 1 colonne, sans planète.
*/

const ORBIT_MAX = 6;
// Places autour de la planète (schéma de Thomas) : 2 au-dessus, 1 à gauche, 1 à droite, 2 en dessous.
// Avec moins de résultats, les places se répartissent sans trou ; sous 4, pas de planète.
const SLOTS = {
  4: ["tl", "tr", "bl", "br"],
  5: ["tl", "tr", "l", "r", "bc"],
  6: ["tl", "tr", "l", "r", "bl", "br"],
};

const kpiOf = (p) => {
  const m = p.metrics?.[0];
  if (!m) return null;
  return { value: m.value, label: String(m.label || "").split(/[,—]/)[0].trim() };
};

function Tags({ ids, getTag, max = 2 }) {
  const list = (ids || []).map(getTag).filter(Boolean).slice(0, max);
  if (!list.length) return null;
  return (
    <ul className="pm-tags" aria-label="Tags">
      {list.map((t) => <li key={t.id} className="ptag">{t.name}</li>)}
    </ul>
  );
}

function ProjectCard({ p, getTag, open, slot, i = 0 }) {
  const kpi = kpiOf(p);
  const Card = CASE_FIGURES[p.id]?.card;
  return (
    <li className={`pm-item${slot ? ` po-${slot}` : ""}`} style={{ "--i": i }}>
      <a href={`/projets/${p.id}`} className="pcard pm-card" onClick={(e) => { e.preventDefault(); open(p.id); }}>
        <div className="pcard-img pm-img" aria-hidden="true">
          {p.coverImage
            ? <img src={p.coverImage} alt="" loading="lazy"/>
            : Card ? <Card/> : <HorizonCover id={p.id} frame={i}/>}
        </div>
        <span className="pcard-arr" aria-hidden="true">→</span>
        <div className="pm-body">
          <span className="pm-cat">
            {[p.year, p.academic ? "Projet académique" : (p.client || p.category)].filter(Boolean).join(" · ")}
            {p.confidential && <span className="pm-lock"><i className="bx bx-lock-alt" aria-hidden="true"/> Confidentiel</span>}
          </span>
          <span className="pm-title">{p.title}</span>
          {p.subtitle && <span className="pm-sub">{p.subtitle}</span>}
          {kpi && <span className="pm-result"><b>{kpi.value}</b> {kpi.label}</span>}
          <Tags ids={p.tags} getTag={getTag}/>
        </div>
      </a>
    </li>
  );
}

function AICard({ onTrack, slot, i = 0 }) {
  return (
    <li className={`pm-item${slot ? ` po-${slot}` : ""}`} style={{ "--i": i }}>
      <a href="#ia" className="pcard pm-card pm-card-ai"
        onClick={(e) => { e.preventDefault(); document.getElementById("ia")?.scrollIntoView({ behavior: "smooth" }); if (onTrack) onTrack("project_click", { project: "ia" }); }}>
        <div className="pm-img" aria-hidden="true">
        <svg className="pm-ai-art" viewBox="0 0 320 90">
          <path d="M28 34H292" className="pm-ai-line"/>
          {["Contexte", "IA", "Test", "Décision"].map((l, i) => {
            const x = 28 + i * 88, on = l === "IA";
            return (
              <g key={l}>
                {on ? <rect x={x - 18} y="16" width="36" height="36" rx="10" className="pm-ai-node pm-ai-node-on"/>
                    : <circle cx={x} cy="34" r="9" className="pm-ai-node"/>}
                <text x={x} y="78" textAnchor="middle" className={`pm-ai-lbl${on ? " pm-ai-lbl-on" : ""}`}>{l}</text>
              </g>
            );
          })}
        </svg>
        </div>
        <span className="pcard-arr" aria-hidden="true">→</span>
        <div className="pm-body">
          <span className="pm-cat">IA · Design Ops</span>
          <span className="pm-title">Mes expérimentations avec l'IA</span>
          <span className="pm-sub">Un plugin Figma relié à Jira, des workflows de designer accélérés, et ce que je garde pour moi.</span>
        </div>
      </a>
    </li>
  );
}

// Pas de rangée orpheline sur desktop : la dernière rangée se partage toujours les 12 colonnes
// (4 cartes = 2 × 2, 5 = 3 + 2, 7 = 3 + 2 + 2…)
function otherSpan(i, n) {
  const rest = n % 3;
  if (rest === 0) return 4;
  if (rest === 1) return i >= n - 4 ? 6 : 4;
  return i >= n - 2 ? 6 : 4;
}

export default function ProjectsSection({ projects, tags, onProject, onTrack, Planet }) {
  const orbitRef = useRef(null);
  const [anim, setAnim] = useState("");   // "" (sans JS) → "js-anim" → "js-anim is-in"

  // Les cartes sortent de la planète vers leur place quand la mosaïque entre à l'écran
  useEffect(() => {
    const ul = orbitRef.current;
    if (!ul || !("IntersectionObserver" in window)) return;
    setAnim("js-anim");
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { setAnim("js-anim is-in"); io.disconnect(); }
    }, { rootMargin: "0px 0px -15% 0px" });   // en pixels d'écran : sur téléphone la liste fait plusieurs écrans de haut
    io.observe(ul);
    return () => io.disconnect();
  }, []);

  const getTag = (id) => tags.find((t) => t.id === id);
  const open = (id) => { onProject(id); if (onTrack) onTrack("project_click", { project: id }); };

  const byId = (id) => projects.find((p) => p.id === id);
  const featured = FEATURED_IDS.map(byId).filter(Boolean);
  const pool = [
    ...OTHER_IDS.map(byId).filter(Boolean),
    ...projects.filter((p) => !FEATURED_IDS.includes(p.id) && !OTHER_IDS.includes(p.id)),
  ];

  // Sans filtre : 6 cartes autour de la planète. Les deux études phares en haut,
  // Blue Bird et l'IA de part et d'autre de la planète, puis deux autres projets en bas.
  const orbitDefault = [
    featured[0], featured[2], featured[1], { id: "__ia__", isAI: true }, ...pool.slice(0, 2),
  ].filter(Boolean);
  const orbit = orbitDefault.slice(0, ORBIT_MAX);
  const others = pool.filter((p) => !orbit.includes(p));
  const slots = SLOTS[orbit.length] || null;

  return (
    <>
      {orbit.length > 0 && (
        <ul ref={orbitRef} className={`po${slots ? " po-orbit" : " po-plain"} po-n${orbit.length} ${anim}`} aria-label="Études de cas mises en avant">
          {slots && (
            <li className="po-planet" aria-hidden="true">
              <svg className="po-ring" viewBox="0 0 100 100" preserveAspectRatio="none">
                <ellipse cx="50" cy="50" rx="49" ry="49"/>
              </svg>
              <Planet/>
            </li>
          )}
          {orbit.map((p, i) => p.isAI
            ? <AICard key={p.id} i={i} slot={slots?.[i]} onTrack={onTrack}/>
            : <ProjectCard key={p.id} i={i} slot={slots?.[i]} p={p} getTag={getTag} open={open}/>)}
        </ul>
      )}
      {others.length > 0 && (<>
        <h3 className="others-title rv">Autres projets</h3>
        <ul className="others">
          {others.map((p, i) => {
            const kpi = kpiOf(p);
            return (
              <li key={p.id} className="other rv" style={{ "--span": otherSpan(i, others.length) }}>
                <a href={`/projets/${p.id}`} className="other-btn" onClick={(e) => { e.preventDefault(); open(p.id); }}>
                  <span className="other-meta">
                    {[p.year, p.academic ? "Projet académique" : (p.client || p.category)].filter(Boolean).join(" · ")}
                    {p.confidential && <span className="other-lock"><i className="bx bx-lock-alt" aria-hidden="true"/> Confidentiel</span>}
                  </span>
                  <span className="other-title">{p.title}</span>
                  {p.subtitle && <span className="other-sub">{p.subtitle}</span>}
                  {kpi && <span className="other-kpi"><b>{kpi.value}</b> {kpi.label}</span>}
                  <Tags ids={p.tags} getTag={getTag}/>
                </a>
              </li>
            );
          })}
        </ul>
      </>)}
    </>
  );
}
