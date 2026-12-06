"use client";
import React from "react";

/*
  Section « Comment j'utilise l'IA » : un bloc sous Projets.
  Le plugin n'est pas nommé publiquement tant qu'Exalt n'a pas donné son accord.
*/
const STEPS = ["Contexte cadré", "Plan d'action", "Test", "Mesure du retour", "Décision"];

export default function AISection() {
  return (
    <section className="sec ai" id="ia" aria-labelledby="ia-title" style={{ paddingTop: 0 }}>
      <div className="seye rv">Comment j'utilise l'IA</div>
      <h2 className="stit rv" id="ia-title">L'IA dans mon process : un cadre, pas du générateur.</h2>
      <p className="ai-lead rv">
        J'utilise l'IA pour optimiser le workflow du designer et le passage d'information entre designers, équipe produit (PO, BA) et développeurs.
        Chaque usage a un contexte bien cadré, un plan d'action, des tests, une mesure des retours et une décision documentée.
      </p>

      <div className="ai-grid">
        <div className="ai-block rv">
          <h3>Mon cadre, en cinq étapes</h3>
          <ol className="ai-steps">
            {STEPS.map((s, i) => (
              <li key={s}><span className="ai-step-n" aria-hidden="true">{i + 1}</span>{s}</li>
            ))}
          </ol>
        </div>

        <div className="ai-block rv">
          <h3>Ce que je délègue, ce que je garde</h3>
          <p>
            Je m'en sers sur le delivery et le design ops (design system, tokens), pour chercher jusqu'où elle peut aider.
            Je ne lui délègue pas les arbitrages de design, les décisions produit, ni rien de ce qui est confidentiel.
            Chaque proposition de l'IA est validée par des tests avant d'être retenue.
          </p>
        </div>
      </div>

      <article className="ai-case rv" aria-labelledby="ia-case-title">
        <div className="ai-case-eyebrow">Étude de cas</div>
        <h3 id="ia-case-title">Un plugin Figma pour suivre l'état des maquettes</h3>
        <dl className="ai-case-facts">
          <div>
            <dt>Problème</dt>
            <dd>Sur ma mission chez un assureur, l'état des maquettes et le lien avec les tickets Jira circulaient mal entre designers, produit et développeurs.</dd>
          </div>
          <div>
            <dt>Solution</dt>
            <dd>Un plugin qui s'utilise directement dans Figma : il affiche l'état de chaque maquette et son lien Jira. Je l'ai lancé de ma propre initiative, sur mon temps personnel. J'ai travaillé avec Claude sur l'étude du besoin, le plan d'action et les pistes d'amélioration.</dd>
          </div>
          <div>
            <dt>Adoption</dt>
            <dd>Utilisé par mon équipe projet et testé par 5 à 6 designers. Un déploiement plus large est prévu.</dd>
          </div>
        </dl>
      </article>

      <div className="ai-grid">
        <div className="ai-block rv">
          <h3>Mes limites</h3>
          <p>
            Je continue d'expérimenter pour mesurer jusqu'où l'IA peut aider. Ce qui touche à un arbitrage, à une décision produit ou à une donnée confidentielle reste de mon côté.
          </p>
        </div>
        <div className="ai-block rv">
          <h3>Preuve sous vos yeux</h3>
          <p>
            Ce portfolio (v2.5) a été développé avec Claude. Ses statistiques de visite n'utilisent aucun cookie tiers et sont conformes au RGPD.
          </p>
        </div>
      </div>
    </section>
  );
}
