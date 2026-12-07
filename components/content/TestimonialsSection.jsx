"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";

/*
  « Ce qu'on dit de moi », prévu pour grandir :
  - une ligne de synthèse (nombre d'avis, entreprises) ;
  - un filtre par entreprise dès qu'il y en a au moins 3 ;
  - 4 avis visibles (2 sur mobile), puis « Afficher les N autres » ;
  - les avis longs sont repliés à 6 lignes, avec « Lire la suite ».
  Pas d'étoiles : une recommandation se lit, elle ne se note pas.
*/
const LONG = 320;

function useVisibleCount() {
  const [n, setN] = useState(4);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const fn = () => setN(mq.matches ? 2 : 4);
    fn(); mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return n;
}

function Card({ t }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState((t.text || "").length > LONG);
  const pRef = useRef(null);
  const id = `tq-${t.id}`;
  // « Lire la suite » seulement si le texte dépasse vraiment les 6 lignes à cette largeur
  useEffect(() => {
    const el = pRef.current; if (!el || open) return;
    const check = () => setLong(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check); ro.observe(el);
    return () => ro.disconnect();
  }, [open, t.text]);
  return (
    <li className="tq rv">
      <blockquote className={`tq-quote${!open ? " is-clamped" : ""}`} id={id}>
        <p ref={pRef}>{t.text}</p>
      </blockquote>
      {(long || open) && (
        <button type="button" className="tq-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          {open ? "Replier" : "Lire la suite"}
        </button>
      )}
      <footer className="tq-author">
        <span className="tq-avt" aria-hidden="true">{t.init}</span>
        <span className="tq-who">
          <span className="tq-name">{t.name}</span>
          <span className="tq-role">{t.role}{t.role && t.company ? ", " : ""}{t.company}</span>
        </span>
        {t.companyLogo && (
          <span className="tq-logos">
            {t.companyLogo.split(",").filter(Boolean).map((u, i) => <img key={i} src={u} alt="" className="tcard-co-img"/>)}
          </span>
        )}
      </footer>
    </li>
  );
}

export default function TestimonialsSection({ testimonials }) {
  const perPage = useVisibleCount();
  const [company, setCompany] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(() => [...testimonials].sort((a, b) => (a.order || 99) - (b.order || 99)), [testimonials]);
  const companies = useMemo(() => {
    const c = {};
    // « Air France / Monsieur Guiz » compte pour les deux entreprises ; espaces et doublons ignorés
    sorted.forEach((t) => {
      new Set(String(t.company || "").split("/").map((x) => x.trim()).filter(Boolean))
        .forEach((name) => { c[name] = (c[name] || 0) + 1; });
    });
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [sorted]);

  const list = company ? sorted.filter((t) => String(t.company || "").split("/").map((x) => x.trim()).includes(company)) : sorted;
  const shown = expanded ? list : list.slice(0, perPage);
  const hidden = list.length - shown.length;

  if (sorted.length === 0) return null;

  return (
    <>
      <p className="tq-summary rv">
        <b>{sorted.length} recommandation{sorted.length > 1 ? "s" : ""}</b>
        {companies.length > 0 && <><span aria-hidden="true"> · </span><span className="sr-only">, </span>{companies.slice(0, 4).join(", ")}{companies.length > 4 ? "…" : ""}</>}
      </p>

      {companies.length >= 3 && (
        <div className="pf-tags tq-filter" role="group" aria-label="Filtrer par entreprise">
          <button type="button" className={`pf-chip${!company ? " on" : ""}`} aria-pressed={!company} onClick={() => { setCompany(null); setExpanded(false); }}>Toutes</button>
          {companies.map((c) => (
            <button key={c} type="button" className={`pf-chip${company === c ? " on" : ""}`} aria-pressed={company === c}
              onClick={() => { setCompany(company === c ? null : c); setExpanded(false); }}>{c}</button>
          ))}
        </div>
      )}

      <ul className="tq-list" id="tq-list">
        {shown.map((t) => <Card key={t.id} t={t}/>)}
      </ul>

      {(hidden > 0 || expanded) && list.length > perPage && (
        <button type="button" className="btn-ds btn-ds-ghost tq-toggle" aria-controls="tq-list" aria-expanded={expanded}
          onClick={() => setExpanded((e) => !e)}>
          {expanded ? "Afficher moins" : `Afficher ${hidden > 1 ? `les ${hidden} autres recommandations` : "l'autre recommandation"}`}
        </button>
      )}
    </>
  );
}
