"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FEATURED_IDS, OTHER_IDS } from "./portfolioContent";

/*
  Section Projets, selon le schéma de Thomas.
  - Recherche pleine largeur, puis une ligne de filtres en pastilles.
  - 6 cartes autour d'une petite planète : 2 au-dessus, 1 à gauche, 1 à droite, 2 en dessous.
  - Avec une recherche ou un tag : les résultats prennent ces places (planète dès 4 résultats),
    au-delà de 6 ils passent dans une grille simple dessous.
  - Tablette : 2 colonnes, mobile : 1 colonne, sans planète.
*/

// Recherche insensible à la casse et aux accents
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const MAX_TAG_FILTERS = 6;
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

function Tags({ ids, getTag, max = 4 }) {
  const list = (ids || []).map(getTag).filter(Boolean).slice(0, max);
  if (!list.length) return null;
  return (
    <ul className="pm-tags" aria-label="Tags">
      {list.map((t) => <li key={t.id} className="ptag">{t.name}</li>)}
    </ul>
  );
}

function ProjectCard({ p, getTag, open, Cover, slot, i = 0 }) {
  const kpi = kpiOf(p);
  return (
    <li className={`pm-item${slot ? ` po-${slot}` : ""}`} style={{ "--i": i }}>
      <a href={`/projets/${p.id}`} className="pcard pm-card" onClick={(e) => { e.preventDefault(); open(p.id); }}>
        <div className="pcard-img pm-img" aria-hidden="true">
          {p.coverImage
            ? <img src={p.coverImage} alt="" loading="lazy"/>
            : <Cover type={p.coverType || "cabin"}/>}
        </div>
        <div className="pm-ov" aria-hidden="true"/>
        <span className="pcard-arr" aria-hidden="true">→</span>
        <div className="pm-body">
          {kpi && <span className="pcard-imp"><i className="bx bx-trending-up" aria-hidden="true"/><b>{kpi.value}</b>{kpi.label}</span>}
          <span className="pm-cat">
            {p.academic ? "Projet académique" : p.category}{p.client && !p.academic ? ` · ${p.client}` : ""}
            {p.confidential && <span className="pm-lock"><i className="bx bx-lock-alt" aria-hidden="true"/> Confidentiel</span>}
          </span>
          <span className="pm-title">{p.title}</span>
          {p.subtitle && <span className="pm-sub">{p.subtitle}</span>}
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
        <svg className="pm-ai-art" viewBox="0 0 320 90" aria-hidden="true">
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

export default function ProjectsSection({ projects, tags, onProject, onTrack, Cover, Planet }) {
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState(null);
  const orbitRef = useRef(null);
  const [anim, setAnim] = useState("");   // "" (sans JS) → "js-anim" → "js-anim is-in"

  // Les cartes sortent de la planète vers leur place quand la mosaïque entre à l'écran
  useEffect(() => {
    const ul = orbitRef.current;
    if (!ul || !("IntersectionObserver" in window)) return;
    setAnim("js-anim");
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { setAnim("js-anim is-in"); io.disconnect(); }
    }, { threshold: 0.2 });
    io.observe(ul);
    return () => io.disconnect();
  }, []);

  const getTag = (id) => tags.find((t) => t.id === id);
  const open = (id) => { onProject(id); if (onTrack) onTrack("project_click", { project: id }); };

  // Tags proposés en filtre : ceux réellement utilisés, du plus fréquent au moins fréquent
  const tagChoices = useMemo(() => {
    const count = {};
    projects.forEach((p) => (p.tags || []).forEach((t) => { count[t] = (count[t] || 0) + 1; }));
    return tags
      .filter((t) => count[t.id] > 0)
      .sort((a, b) => count[b.id] - count[a.id] || a.name.localeCompare(b.name))
      .slice(0, MAX_TAG_FILTERS);
  }, [projects, tags]);

  const q = norm(query.trim());
  const active = Boolean(q || tagFilter);

  const results = useMemo(() => {
    if (!active) return [];
    return projects.filter((p) => {
      if (tagFilter && !(p.tags || []).includes(tagFilter)) return false;
      if (!q) return true;
      const hay = norm([
        p.title, p.subtitle, p.client, p.category, p.role, p.year, p.platform,
        ...(p.tools || []),
        ...(p.tags || []).map((id) => getTag(id)?.name),
      ].join(" "));
      return q.split(/\s+/).every((w) => hay.includes(w));
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, q, tagFilter, projects, tags]);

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
  const items = active ? results : orbitDefault;
  const orbit = items.slice(0, ORBIT_MAX);
  const overflow = items.slice(ORBIT_MAX);
  const others = active ? [] : pool.filter((p) => !orbit.includes(p));
  const slots = SLOTS[orbit.length] || null;
  const reset = () => { setQuery(""); setTagFilter(null); };

  return (
    <>
      <div className="pf-tools rv" role="search">
        <label className="pf-search">
          <span className="sr-only">Rechercher un projet</span>
          <i className="bx bx-search" aria-hidden="true"/>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Projet, client ou tag…" autoComplete="off"/>
        </label>
        <div className="pf-tags" role="group" aria-label="Filtrer par tag">
          <button type="button" className={`pf-chip${!tagFilter ? " on" : ""}`} aria-pressed={!tagFilter} onClick={() => setTagFilter(null)}>Tous</button>
          {tagChoices.map((t) => (
            <button key={t.id} type="button" className={`pf-chip${tagFilter === t.id ? " on" : ""}`} aria-pressed={tagFilter === t.id}
              onClick={() => { setTagFilter(tagFilter === t.id ? null : t.id); if (onTrack) onTrack("filter_click", { tag: t.id }); }}>
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <p className="pf-status" role="status" aria-live="polite">
        {active && (<>
          {results.length === 0 ? "Aucun projet ne correspond." : `${results.length} projet${results.length > 1 ? "s" : ""}`}
          <button type="button" className="pf-reset" onClick={reset}>Tout afficher</button>
        </>)}
      </p>

      {orbit.length > 0 && (
        <ul ref={orbitRef} className={`po${slots ? " po-orbit" : " po-plain"} po-n${orbit.length} ${anim}`} aria-label={active ? "Résultats" : "Études de cas mises en avant"}>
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
            : <ProjectCard key={p.id} i={i} slot={slots?.[i]} p={p} getTag={getTag} open={open} Cover={Cover}/>)}
        </ul>
      )}
      {overflow.length > 0 && (
        <ul className="po po-plain po-more" aria-label="Autres résultats">
          {overflow.map((p) => <ProjectCard key={p.id} p={p} getTag={getTag} open={open} Cover={Cover}/>)}
        </ul>
      )}

      {!active && others.length > 0 && (<>
        <h3 className="others-title rv">Autres projets</h3>
        <ul className="others">
          {others.map((p, i) => {
            const kpi = kpiOf(p);
            return (
              <li key={p.id} className="other rv" style={{ "--span": otherSpan(i, others.length) }}>
                <a href={`/projets/${p.id}`} className="other-btn" onClick={(e) => { e.preventDefault(); open(p.id); }}>
                  <span className="other-meta">
                    {p.academic ? "Projet académique" : p.client}{p.year ? ` · ${p.year}` : ""}
                    {p.confidential && <span className="other-lock"><i className="bx bx-lock-alt" aria-hidden="true"/> Confidentiel</span>}
                  </span>
                  <span className="other-title">{p.title}</span>
                  {p.subtitle && <span className="other-sub">{p.subtitle}</span>}
                  {kpi && <span className="other-kpi"><b>{kpi.value}</b> {kpi.label}</span>}
                  <Tags ids={p.tags} getTag={getTag} max={3}/>
                </a>
              </li>
            );
          })}
        </ul>
      </>)}
    </>
  );
}
