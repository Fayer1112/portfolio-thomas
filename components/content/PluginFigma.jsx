"use client";
import React, { useEffect, useId, useRef, useState } from "react";
import { getLenis } from "../space/smoothScroll";

/*
  Figures de l'étude de cas du plugin Figma. Tout est fictif et l'interface le dit :
  écrans, tickets, prénoms, dates et dessin du panneau. Seules les informations portées
  par l'étiquette (statut, commentaire, ticket, designer, date) sont celles du vrai plugin.
*/

const STATUS = {
  progress: { label: "In progress", icon: "bx-loader-circle" },
  ready: { label: "Ready to dev", icon: "bx-check-circle" },
};

const SCREENS = [
  { id: "liste", name: "Liste des demandes", ticket: "DEMO-101", status: "ready", on: true, note: "", who: "Alex", date: "12 oct." },
  { id: "detail", name: "Détail d'une demande", ticket: "DEMO-102", status: "progress", on: true, note: "Le message d'erreur reste à valider avec la BA.", who: "Alex", date: "14 oct." },
  { id: "envoi", name: "Confirmation d'envoi", ticket: "DEMO-103", status: "progress", on: true, note: "", who: "Sam", date: "14 oct." },
];

// Écran fil de fer : des blocs, aucun texte, pour ne rien laisser croire
function Wire({ kind }) {
  return (
    <svg className="fp-wire" viewBox="0 0 160 100" aria-hidden="true">
      <rect width="160" height="100" className="w0"/>
      <rect width="160" height="12" className="w1"/>
      <rect x="8" y="4" width="22" height="4" rx="2" className="w3"/>
      {kind === "liste" && (<>
        <rect x="8" y="20" width="52" height="6" rx="2" className="w3"/>
        {[34, 49, 64, 79].map((y) => (
          <g key={y}><rect x="8" y={y} width="144" height="11" rx="2" className="w1"/><rect x="13" y={y + 4} width="44" height="3" rx="1.5" className="w2"/><rect x="122" y={y + 3} width="24" height="5" rx="2.5" className="w2"/></g>
        ))}
      </>)}
      {kind === "detail" && (<>
        <rect x="8" y="20" width="68" height="6" rx="2" className="w3"/>
        <rect x="8" y="34" width="92" height="58" rx="3" className="w1"/>
        {[42, 52, 62, 72].map((y, i) => <rect key={y} x="15" y={y} width={70 - i * 11} height="3" rx="1.5" className="w2"/>)}
        <rect x="108" y="34" width="44" height="34" rx="3" className="w1"/>
        <rect x="108" y="78" width="44" height="14" rx="3" className="w3"/>
      </>)}
      {kind === "envoi" && (<>
        <rect x="38" y="24" width="84" height="62" rx="4" className="w1"/>
        <circle cx="80" cy="41" r="8" className="w3"/>
        <rect x="55" y="56" width="50" height="4" rx="2" className="w2"/>
        <rect x="62" y="68" width="36" height="10" rx="3" className="w3"/>
      </>)}
    </svg>
  );
}

function StatusTag({ status }) {
  const s = STATUS[status];
  return <span className={`fp-tag fp-${status}`}><i className={`bx ${s.icon}`} aria-hidden="true"/>{s.label}</span>;
}

const Fictif = () => <span className="fp-fake">Écrans fictifs</span>;

/** Démo à manipuler, à la place de la couverture. */
export function PluginDemo() {
  const uid = useId();
  const [screens, setScreens] = useState(SCREENS);
  const [sel, setSel] = useState("detail");
  const [view, setView] = useState("figma");   // "figma" | "jira"
  // Le bouton cliqué disparaît avec sa vue : le focus passe à celui de la vue ouverte
  const goRef = useRef(null);
  const moved = useRef(false);
  const go = (v) => { moved.current = true; setView(v); };
  const winRef = useRef(null);
  useEffect(() => {
    if (!moved.current) return;
    goRef.current?.focus({ preventScroll: true });
    // Sur téléphone, les deux vues n'ont pas la même hauteur : la démo revient sous la barre de navigation
    const win = winRef.current;
    if (!win || win.getBoundingClientRect().top >= 130) return;
    const lenis = getLenis();   // un défilement amorti en cours annulerait un scrollIntoView
    if (lenis) lenis.scrollTo(win, { immediate: true, force: true });
    else win.scrollIntoView({ block: "start" });
  }, [view]);
  const cur = screens.find((s) => s.id === sel);
  const patch = (o) => setScreens((l) => l.map((s) => (s.id === sel ? { ...s, ...o } : s)));

  return (
    <figure className="fp-demo" aria-labelledby={`${uid}-c`}>
      <div className="fp-win" ref={winRef}>
        <div className="fp-bar">
          <span className="fp-bar-t">{view === "figma" ? "Maquette" : "Ticket"}</span>
          <Fictif/>
        </div>
        {view === "figma" ? (
          <div className="fp-body">
            <ul className="fp-canvas" aria-label="Écrans de la maquette">
              {screens.map((s) => (
                <li key={s.id}>
                  <button type="button" className="fp-frame" aria-pressed={s.id === sel} onClick={() => setSel(s.id)}>
                    <span className="fp-frame-tag">
                      {s.on ? (<>
                        <StatusTag status={s.status}/>
                        {s.note.trim() && <span className="fp-note-i"><i className="bx bx-comment-detail" aria-hidden="true"/><span className="sr-only">Avec commentaire</span></span>}
                      </>) : <span className="sr-only">Sans bandeau</span>}
                    </span>
                    <Wire kind={s.id}/>
                    <span className="fp-frame-n">{s.name}</span>
                    <span className="fp-frame-m">{s.who}, {s.date}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="fp-panel" role="group" aria-label={`Informations de l'écran ${cur.name}`}>
              <p className="fp-panel-t">{cur.name}</p>
              <label className="fp-check">
                <input type="checkbox" checked={cur.on} onChange={(e) => patch({ on: e.target.checked })}/>
                Afficher le bandeau
              </label>
              {cur.on && (<>
              <fieldset className="fp-field">
                <legend>Statut</legend>
                {Object.entries(STATUS).map(([k, s]) => (
                  <label key={k} className="fp-radio">
                    <input type="radio" name={`${uid}-st`} checked={cur.status === k} onChange={() => patch({ status: k })}/>
                    {s.label}
                  </label>
                ))}
              </fieldset>
              <div className="fp-field">
                <label htmlFor={`${uid}-n`}>Commentaire</label>
                <textarea id={`${uid}-n`} rows={3} maxLength={120} value={cur.note} onChange={(e) => patch({ note: e.target.value })}/>
              </div>
              <button type="button" className="btn-ds btn-ds-ghost fp-go" ref={goRef} onClick={() => go("jira")}>
                <i className="bx bx-link-external" aria-hidden="true"/>Ouvrir le ticket {cur.ticket}
              </button>
              </>)}
            </div>
          </div>
        ) : (
          <div className="fp-ticket">
            <p className="fp-ticket-k">{cur.ticket}</p>
            <p className="fp-ticket-t">{cur.name}</p>
            <p className="fp-ticket-x">Le ticket garde son lien vers la maquette, comme avant le plugin.</p>
            <button type="button" className="btn-ds btn-ds-ghost fp-go" ref={goRef} onClick={() => go("figma")}>
              <i className="bx bx-link-external" aria-hidden="true"/>Ouvrir la maquette
            </button>
          </div>
        )}
      </div>
      <figcaption id={`${uid}-c`}>
        <strong>Démonstration à manipuler.</strong> Choisissez un écran, changez son statut, retirez son bandeau, ouvrez son ticket. L'interface, les écrans et les données sont fictifs : la démo montre le principe du plugin, pas son apparence réelle. Les catégories masquables n'y figurent pas.
      </figcaption>
    </figure>
  );
}

/** Avant / avec le plugin, sous « Le problème ». */
export function PluginBeforeAfter() {
  return (
    <figure className="fp-ba rv">
      <div className="fp-ba-grid">
        <div className="fp-ba-col">
          <h3 className="pd-h3">Avant</h3>
          <div className="fp-side">
            <p className="fp-side-s">In progress</p>
            <ul><li>Détail d'une demande</li><li>Confirmation d'envoi</li></ul>
            <p className="fp-side-s">Ready to dev</p>
            <ul><li>Liste des demandes</li></ul>
          </div>
          <p className="fp-way"><span>Ticket</span><i className="bx bx-right-arrow-alt" aria-hidden="true"/><span className="sr-only"> vers </span><span>Maquette</span></p>
          <p className="fp-ba-x">Le statut est une section dans la liste des pages.</p>
        </div>
        <div className="fp-ba-col">
          <h3 className="pd-h3">Avec le plugin</h3>
          <div className="fp-side fp-side-on">
            <StatusTag status="ready"/>
            <Wire kind="liste"/>
          </div>
          <p className="fp-way"><span>Ticket</span><i className="bx bx-transfer-alt" aria-hidden="true"/><span className="sr-only"> vers et depuis </span><span>Maquette</span></p>
          <p className="fp-ba-x">Le statut est posé sur l'écran, avec le lien vers son ticket.</p>
        </div>
      </div>
      <figcaption>Schémas reconstitués, avec des noms d'écrans fictifs.</figcaption>
    </figure>
  );
}

/** Couverture de la carte projet : le même principe, sans interaction. */
export function PluginCover() {
  return (
    <div className="fp-cover">
      {["detail", "liste"].map((k) => (
        <div key={k} className="fp-cover-f"><StatusTag status={k === "liste" ? "ready" : "progress"}/><Wire kind={k}/></div>
      ))}
      <Fictif/>
    </div>
  );
}
