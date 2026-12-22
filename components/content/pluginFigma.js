/*
  Étude de cas du plugin Figma, définie dans le code comme Recours et Crewline.
  Règles de contenu :
  - Le nom du plugin reste hors du site tant qu'Exalt n'a pas donné son accord.
  - Thomas renseigne les informations ; les développeurs, la BA et le PO les lisent.
    Ne pas écrire que l'équipe « utilise » le plugin.
  - Aucun gain chiffré : rien n'a été mesuré.
  - Les écrans sont fictifs (voir PluginFigma.jsx) et signalés comme tels.
*/
export const PLUGIN_FIGMA = {
  id: "plugin-figma",
  title: "Plugin Figma",
  subtitle: "Le statut, le commentaire et le ticket Jira, directement sur la maquette.",
  category: "Outil métier",
  year: "2026",
  role: "Product Designer, à l'origine du plugin",
  duration: "Première version en octobre 2026",
  platform: "Figma et Jira",
  client: "Initiative personnelle, mission MAIF (Exalt)",
  problematique: "Le ticket Jira menait à la maquette. Depuis la maquette, rien ne ramenait au ticket.",
  context:
    "Pendant ma mission à la MAIF, les liens Figma étaient dans les tickets, mais pas l'inverse. Pour dire où en était un écran, nous rangions les pages par sections dans le bandeau gauche de Figma : « In progress », « Ready to dev ». Il fallait passer par cette liste pour connaître le statut d'une maquette.",
  objectifs: [
    "Que les développeurs, la BA et le PO lisent l'état d'une maquette sur la maquette elle-même.",
    "Pouvoir aller du ticket à la maquette, et de la maquette au ticket.",
  ],
  designed: [
    "Un statut par écran, avec un code couleur et une étiquette.",
    "Un lien cliquable vers le ticket Jira.",
    "Un commentaire, le nom du designer et la date.",
    "Des catégories que l'on peut masquer.",
  ],
  processSteps: [
    { num: "01", title: "Partir d'un manque vécu", desc: "J'ai repéré ce problème de suivi en mission, sur les écrans que je livrais. J'ai lancé le plugin de ma propre initiative, sur mon temps libre." },
    { num: "02", title: "Cadrer avec l'IA", desc: "J'ai travaillé avec Claude sur l'étude du besoin, le plan d'action et les pistes d'amélioration. Je n'ai pas délégué les arbitrages de design." },
    { num: "03", title: "Sortir une première version", desc: "En octobre 2026, elle réunissait le statut de chaque écran, les catégories masquables, le lien Jira, le commentaire, le designer et la date." },
    { num: "04", title: "La faire tester", desc: "8 à 9 designers ont testé le plugin. De mon côté, je m'en suis servi sur les maquettes de ma mission." },
  ],
  decisions: [
    {
      title: "Le statut se lit sur l'écran, plus dans la liste des pages",
      goal: "Savoir où en est une maquette au moment où on la regarde.",
      challenge: "Le statut dépendait de la section où la page était rangée. Il était séparé de l'écran.",
      decision: "Chaque écran porte son étiquette : une couleur, un statut écrit et une icône si un commentaire l'accompagne.",
    },
    {
      title: "Le lien Jira fonctionne dans les deux sens",
      goal: "Retrouver la demande d'origine depuis l'écran.",
      challenge: "Seul le ticket contenait un lien. En partant de Figma, il fallait chercher le ticket dans Jira.",
      decision: "Le ticket s'ouvre en un clic depuis la maquette. Le lien du ticket vers Figma reste en place.",
    },
  ],
  metrics: [{ value: "8 à 9", label: "Designers ont testé le plugin" }],
  resultNote:
    "Je renseigne les informations. Les développeurs, la BA et le PO les lisent dans la maquette. Les développeurs et les BA savent maintenant que les maquettes qu'ils utilisent sont les dernières versions. La passation entre designers est aussi plus simple, surtout quand on gère plusieurs projets en même temps. Ce sont mes constats en mission : je n'ai pas mesuré de gain de temps.",
  tools: ["Figma", "Jira", "Claude"],
  plusValues: [],
  tags: ["figma", "b2e", "ai"],
  images: [],
  coverImage: null,
  featured: false,
  confidential: false,
  order: 4.2,
};
