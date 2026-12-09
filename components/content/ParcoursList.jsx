"use client";
import React from "react";

/*
  Parcours en liste sobre : les postes récents ligne par ligne (dates, entreprise,
  statut, rôle, une phrase, lien vers l'étude de cas), puis une seule ligne « Avant »
  qui regroupe les expériences plus anciennes.
*/

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const ym = (v) => {
  const m = /^(\d{4})-(\d{2})$/.exec(v || "");
  return m ? `${MOIS[Number(m[2]) - 1]} ${m[1]}` : "";
};
const datesLabel = (x) => `${ym(x.start)} – ${x.end ? ym(x.end) : "aujourd'hui"}`;
const yearsSpan = (list) => {
  const ys = list.flatMap((x) => [x.start, x.end || x.start]).filter(Boolean).map((v) => v.slice(0, 4)).sort();
  if (!ys.length) return "";
  return ys[0] === ys[ys.length - 1] ? ys[0] : `${ys[0]} – ${ys[ys.length - 1]}`;
};

export default function ParcoursList({ recent, earlier, projects, onProject }) {
  return (
    <ol className="xpl rv" aria-label="Parcours, du plus récent au plus ancien">
      {recent.map((x) => {
        const proj = x.project && projects.find((p) => p.id === x.project);
        return (
          <li className="xpl-row" key={x.id}>
            <p className="xpl-when">
              <span>{datesLabel(x)}</span>
              {x.status && <span className="xp-status xpl-status">{x.status}</span>}
            </p>
            <div className="xpl-body">
              <h3 className="xpl-title"><span className="xpl-org">{x.org}</span> <span className="xpl-role">{x.role}</span></h3>
              {x.takeaway && <p className="xpl-take">{x.takeaway}</p>}
              {proj && (
                <button type="button" className="proof-link xpl-link" onClick={() => onProject(x.project)}>
                  Voir l'étude de cas<span className="sr-only"> {proj.title}</span><span aria-hidden="true"> →</span>
                </button>
              )}
            </div>
          </li>
        );
      })}
      {earlier.length > 0 && (
        <li className="xpl-row xpl-earlier">
          <p className="xpl-when"><span>{yearsSpan(earlier)}</span></p>
          <div className="xpl-body">
            <h3 className="xpl-title"><span className="xpl-org">Avant</span></h3>
            <p className="xpl-take">
              {earlier.map((x, i) => (
                <React.Fragment key={x.id}>
                  {i > 0 && <span aria-hidden="true"> · </span>}
                  <span className="xpl-early">{x.org}, {x.role.charAt(0).toLowerCase() + x.role.slice(1)}{x.status ? ` (${x.status.toLowerCase()})` : ""}</span>
                </React.Fragment>
              ))}
            </p>
          </div>
        </li>
      )}
    </ol>
  );
}
