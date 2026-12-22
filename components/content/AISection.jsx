"use client";
import React from "react";
import Chapter from "./Chapter";

/*
  Section IA : peu de texte, trois schémas.
  1. Jusqu'où je la pousse (trois paliers)
  2. Ma boucle d'expérimentation + ce que je ne délègue pas
  3. Le plugin Figma, en flux
  Le plugin n'est pas nommé publiquement tant qu'Exalt n'a pas donné son accord.
*/

const LEVELS = [
  { n: "01", title: "Accélérer mon workflow", text: "Delivery, specs, passage d'information vers le PO, la BA et les développeurs." },
  { n: "02", title: "Outiller l'équipe", text: "Un plugin Figma relié à Jira. Des tokens et de la doc de design system." },
  { n: "03", title: "Livrer du code", text: "Ce portfolio, développé en Next.js avec Claude, de la maquette à la mise en ligne." },
];

const LOOP = ["Contexte cadré", "Plan d'action", "Test", "Mesure", "Décision"];
const KEEP = ["La stratégie produit", "La stratégie UX", "Les arbitrages de design", "Les décisions produit", "Les données confidentielles"];

const FLOW = [
  { k: "figma", title: "Maquette Figma", text: "Chaque écran" },
  { k: "plugin", title: "Plugin", text: "Statut, catégorie, lien Jira, commentaire, designer, date" },
  { k: "jira", title: "Ticket Jira", text: "Ouvert en un clic depuis l'écran" },
  { k: "team", title: "Équipe projet", text: "Designers, PO, BA, développeurs" },
];

function Loop() {
  const R = 92, cx = 150, cy = 130;
  const pts = LOOP.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / LOOP.length;
    return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
  });
  return (
    <svg className="ai-loop" viewBox="0 0 300 260" role="img" aria-labelledby="ai-loop-t">
      <title id="ai-loop-t">Boucle en cinq étapes : contexte cadré, plan d'action, test, mesure, décision, puis on recommence.</title>
      <defs>
        <marker id="ai-arr" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0L8 4L0 8z" className="ai-arr"/>
        </marker>
      </defs>
      <circle cx={cx} cy={cy} r={R} className="ai-loop-ring"/>
      {pts.map(([x, y], i) => {
        const [x2, y2] = pts[(i + 1) % pts.length];
        // flèche sur l'arc, entre deux étapes
        const a1 = Math.atan2(y - cy, x - cx), a2 = Math.atan2(y2 - cy, x2 - cx);
        let am = (a1 + a2) / 2; if (a2 < a1) am += Math.PI;
        const mx = cx + R * Math.cos(am), my = cy + R * Math.sin(am);
        return <path key={"a" + i} d={`M${mx - 0.01 * Math.sin(am)} ${my + 0.01 * Math.cos(am)} L${mx - 2 * Math.sin(am)} ${my + 2 * Math.cos(am)}`} className="ai-loop-tick" markerEnd="url(#ai-arr)"/>;
      })}
      {pts.map(([x, y], i) => (
        <g key={LOOP[i]}>
          <circle cx={x} cy={y} r="14" className={`ai-loop-node${i === 2 ? " on" : ""}`}/>
          <text x={x} y={y + 4} textAnchor="middle" className="ai-loop-n">{i + 1}</text>
          <text x={x} y={y + (y < cy - 10 ? -22 : 32)} textAnchor="middle" className="ai-loop-lbl">{LOOP[i]}</text>
        </g>
      ))}
      <text x={cx} y={cy - 4} textAnchor="middle" className="ai-loop-c">On garde</text>
      <text x={cx} y={cy + 14} textAnchor="middle" className="ai-loop-c">ou on jette</text>
    </svg>
  );
}

export default function AISection() {
  return (
    <section className="sec ai" id="ia" aria-labelledby="ia-title" style={{ paddingTop: 0 }}>
      <Chapter part={2} id="ia-title" title="Jusqu'où je pousse l'IA." story="Elle calcule vite. C'est moi qui décide.">
      <p className="ai-lead rv">
        Je la teste sur des cas réels de designer, je mesure, et je ne garde que ce qui fait gagner du temps sans baisser la qualité. Je me forme en continu, en pratiquant.
      </p>
      </Chapter>

      {/* 1. Paliers */}
      <ol className="ai-levels rv" aria-label="Jusqu'où je pousse l'IA">
        {LEVELS.map((l, i) => (
          <li key={l.n} className="ai-level" style={{ "--lvl": i }}>
            <span className="ai-level-bar" aria-hidden="true"/>
            <span className="ai-level-n">{l.n}</span>
            <h3 className="ai-level-t">{l.title}</h3>
            <p className="ai-level-x">{l.text}</p>
          </li>
        ))}
      </ol>

      {/* 2. Boucle + ce que je garde */}
      <div className="ai-row rv">
        <figure className="ai-panel ai-panel-loop">
          <figcaption className="ai-panel-t">Chaque usage passe par la même boucle</figcaption>
          <Loop/>
        </figure>
        <div className="ai-panel ai-panel-keep">
          <h3 className="ai-panel-t">Ce que je ne délègue pas</h3>
          <ul className="ai-keep">
            {KEEP.map((k) => <li key={k}><i className="bx bx-lock-alt" aria-hidden="true"/>{k}</li>)}
          </ul>
          <p className="ai-keep-note">Une proposition de l'IA n'est retenue qu'après avoir été testée.</p>
        </div>
      </div>

      {/* 3. Le plugin, en flux */}
      <figure className="ai-flow-wrap rv" aria-labelledby="ia-flow-t">
        <figcaption>
          <h3 className="ai-panel-t" id="ia-flow-t">Cas concret : un plugin Figma pour suivre l'état des écrans</h3>
          <p className="ai-flow-note">Mission MAIF. Lancé de ma propre initiative, sur mon temps libre. L'IA de Figma l'a développé, et Claude m'a servi à préparer le plan d'action, les tests et les prochaines versions. Créé d'abord pour moi, puis partagé à la communauté design de la MAIF : plusieurs designers l'utilisent et me font des retours. Les développeurs, BA et PO y lisent les informations.</p>
        </figcaption>
        <ol className="ai-flow">
          {FLOW.map((f) => (
            <li key={f.k} className={`ai-flow-step${f.k === "plugin" ? " on" : ""}`}>
              <span className="ai-flow-t">{f.title}</span>
              <span className="ai-flow-x">{f.text}</span>
            </li>
          ))}
        </ol>
        <dl className="ai-ba">
          <div>
            <dt>Avant</dt>
            <dd>Le ticket menait à la maquette, mais pas l'inverse. L'avancement se lisait dans les sections de pages Figma, du type « In progress » ou « Ready to dev ».</dd>
          </div>
          <div>
            <dt>Depuis</dt>
            <dd>Les développeurs et les BA savent qu'ils travaillent sur la dernière version. La passation entre designers est plus simple, surtout avec plusieurs projets en même temps.</dd>
          </div>
        </dl>
        <p className="ai-more"><a href="/projets/plugin-figma">Lire l'étude de cas du plugin</a></p>
      </figure>

      {/* 4. Le site lui-même comme terrain d'essai */}
      <div className="ai-panel ai-site rv">
        <h3 className="ai-panel-t">Autre terrain d'essai : ce portfolio</h3>
        <p className="ai-flow-note">Je m'en sers pour apprendre sur un vrai produit. J'y automatise une partie de la fabrication, les scènes 3D sont calculées dans Blender, et un second agent IA contrôle le travail du premier. Les choix restent les miens.</p>
      </div>
    </section>
  );
}
