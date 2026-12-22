/*
  Étude de cas du plugin Figma, définie dans le code comme Recours et Crewline.
  Règles de contenu :
  - Le nom du plugin reste hors du site tant qu'Exalt n'a pas donné son accord.
  - Des designers utilisent le plugin ; les développeurs, la BA et le PO lisent les informations.
  - Le plugin sera mis à disposition des 80 designers de la MAIF : ne pas écrire qu'ils l'ont adopté.
  - « Premier plugin Figma créé à la MAIF » vient de Thomas, sans autre source : garder « à ma connaissance ».
  - L'IA de Figma a développé le plugin ; Claude a servi au plan d'action, aux tests et aux futures
    mises à jour. Ne pas écrire que Thomas l'a codé.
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
  duration: "Sur mon temps libre, version 0 en octobre 2026",
  platform: "Figma et Jira",
  client: "Initiative personnelle, mission MAIF (Exalt)",
  problematique: "Le ticket Jira menait à la maquette. Depuis la maquette, rien ne ramenait au ticket.",
  context:
    "Pendant ma mission à la MAIF, les liens Figma étaient dans les tickets, mais pas l'inverse. Pour dire où en était un écran, nous rangions les pages par sections dans le bandeau gauche de Figma : « In progress », « Ready to dev ». Le statut se lisait dans cette liste, pas sur l'écran.",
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
    { num: "01", title: "Partir d'un manque vécu", desc: "J'ai repéré ce problème de suivi pendant ma mission. J'ai lancé le plugin de ma propre initiative, sur mon temps libre." },
    { num: "02", title: "Cadrer avec Claude", desc: "J'ai construit avec Claude le plan d'action, les tests et la réflexion sur les futures mises à jour. Je n'ai pas délégué les arbitrages de design." },
    { num: "03", title: "Faire développer par l'IA de Figma", desc: "Je n'ai pas codé le plugin : l'IA de Figma l'a développé. La version 0, en octobre 2026, réunissait le statut de chaque écran, les catégories masquables, le lien Jira, le commentaire, le designer et la date." },
    { num: "04", title: "Partager et recueillir des retours", desc: "J'ai d'abord créé le plugin pour moi, puis je l'ai partagé à la communauté design de la MAIF. Plusieurs designers l'utilisent et me font des retours, avant sa mise à disposition des 80 designers de la MAIF." },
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
      challenge: "Seul le ticket contenait un lien. En partant de Figma, rien ne menait au ticket.",
      decision: "Le ticket s'ouvre en un clic depuis la maquette. Le lien du ticket vers Figma reste en place.",
    },
    {
      title: "Option écartée : un bandeau affiché en permanence",
      goal: "Garder le bandeau d'informations là où il sert.",
      challenge: "Quand une section est imbriquée dans une autre qui a déjà son bandeau, le sien n'est pas toujours utile.",
      decision: "On peut retirer le bandeau quand il n'y a ni commentaire ni ticket Jira à relier.",
    },
  ],
  metrics: [{ value: "8 à 9", label: "Designers testeurs du plugin" }],
  resultNote:
    "Sur ma mission, je renseigne les informations, et les développeurs, la BA et le PO les lisent dans la maquette. Les développeurs et les BA savent maintenant que les maquettes qu'ils utilisent sont les dernières versions. La passation entre designers est aussi plus simple, surtout quand on gère plusieurs projets en même temps. C'est, à ma connaissance, le premier plugin Figma créé à la MAIF, et l'initiative y a été appréciée. Ce sont mes constats en mission : je n'ai pas mesuré de gain de temps.",
  learnings:
    "J'ai appris que mes optimisations pouvaient aussi servir à d'autres. J'avais fait ce plugin pour moi, et d'autres designers s'en servent aujourd'hui.",
  tools: ["Figma", "IA de Figma", "Jira", "Claude"],
  plusValues: [],
  tags: ["figma", "b2e", "ai"],
  images: [],
  coverImage: null,
  featured: false,
  confidential: false,
  order: 4.2,
};
