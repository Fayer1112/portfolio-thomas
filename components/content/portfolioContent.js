/*
  Contenu éditorial versionné dans le code (plan de mise à jour, décembre 2026).

  Les études de cas vivent en base (back-office). Ce module applique par-dessus
  les corrections de crédibilité et ajoute ce que la base ne sait pas stocker
  (apprentissages, méthode de mesure, conduite du changement, page Crewline).
  Les corrections sont des fonctions : une modification faite plus tard dans
  le back-office reste visible tant qu'elle ne touche pas un champ surchargé ici.
*/

import { PLUGIN_FIGMA } from "./pluginFigma";

// Méthode de mesure : une seule formulation, affichée sous chaque chiffre concerné
export const MEASURE_NOTE =
  "Mesuré lors de tests chronométrés auprès de 35 testeurs et personnels métier, avec des retours recueillis à chaud après les ateliers de test, puis en continu via le support utilisateur après chaque livraison par lot.";

const AF_ROLE =
  "Product Designer en alternance, puis responsable design de l'application (Cabin, Crewline, Skylib) après le départ du lead externe";

// Études de cas mises en avant sur l'accueil, dans cet ordre
export const FEATURED_IDS = ["cabin", "ds-bluebird", "skylib"];
// Tout le reste passe dans « Autres projets », dans cet ordre
export const OTHER_IDS = ["recours-sinistres", "plugin-figma", "crewline", "portfolio", "sncf-connect", "kara"];
export const ACADEMIC_IDS = ["sncf-connect", "kara"];

const replaceIn = (s, from, to) => (typeof s === "string" ? s.split(from).join(to) : s);

const OVERRIDES = {
  cabin: (p) => ({
    role: AF_ROLE,
    context: replaceIn(
      p.context,
      "J'ai porté cette refonte comme lead designer, du cadrage à la livraison, en binôme constant avec les développeurs iOS.",
      "J'ai conçu cette refonte en alternance, en binôme constant avec les développeurs iOS, puis j'ai repris la responsabilité design de l'application après le départ du lead externe."
    ),
    measureNote: MEASURE_NOTE,
    resultNote:
      "La refonte technologique (migration vers SwiftUI) a aussi permis d'alimenter nos jalons opérationnels avec des informations venues d'autres systèmes d'information et d'équipements embarqués. Les détails de mise en œuvre restent confidentiels.",
    changeManagement:
      "Chaque livraison se faisait par lot, avec une information préalable des utilisateurs grâce à des ateliers de test. Avant le déploiement, des forums dans le hall du bâtiment présentaient les évolutions : des membres de l'équipe tenaient un stand avec du personnel navigant key user, ce qui facilitait les explications et l'acceptation des changements. Après la mise en production, un service de support, proche d'un service après-vente, permettait de remonter vite ce qui allait ou non, en plus des retours à chaud après les tests.",
    learnings:
      "Travailler sous contrainte de sécurité oblige à justifier chaque décision de design. J'y ai appris à organiser un design sprint, à faire du macro-chiffrage avec les développeurs et à accompagner un changement auprès d'utilisateurs qui n'y sont pas favorables.",
    order: 1,
  }),

  "ds-bluebird": (p) => ({
    role: "Product Designer, responsable du design system",
    // le tag « UX Research » n'était pas documenté dans l'étude de cas
    tags: (p.tags || []).filter((t) => t !== "ux-research"),
    plusValues: (p.plusValues || []).map((v) =>
      replaceIn(v, "Un système qui a survécu à mon départ — le vrai test d'un design system", "Un système qui a survécu à mon départ")
    ),
    measureNote: MEASURE_NOTE,
    learnings:
      "Un design system se construit avec les développeurs. En proximité avec le lead dev, j'ai lancé ce système de ma propre initiative. Le vrai test est qu'il continue à vivre après mon départ.",
    order: 2,
  }),

  skylib: () => ({
    role: AF_ROLE,
    measureNote: MEASURE_NOTE,
    // Fiche projet, bloc « Les décisions » : uniquement des faits établis
    decisions: [
      {
        title: "Pas d'onglets",
        challenge: "Les navigants ont jugé les onglets trop « desktop » pendant les tests.",
        decision: "J'ai abandonné les onglets après ces tests.",
      },
    ],
    learnings:
      "Ce sont les usages réels des navigants qui ont tranché. Skylib a été mené en fast thinking and delivery : avec le temps et le budget accordés, le résultat est solide, et avec davantage de temps je l'aurais poussé plus loin (recherche utilisateur plus approfondie, davantage d'itérations sur les tests).",
    order: 3,
  }),

  // Fiche « Portfolio 2.5 » : le texte vient d'ici, les images restent celles de la base
  // (premiers écrans du premier portfolio, à garder).
  portfolio: () => ({
    category: "Projet personnel",
    subtitle: "Mon portfolio, que je conçois et code moi-même : design system, scènes rendues dans Blender et contrastes AAA.",
    role: "Product Designer, conception et développement (projet personnel)",
    client: "Projet personnel",
    platform: "Site web (Next.js), ordinateur et mobile",
    year: "2026",
    duration: "En ligne depuis juillet 2026, refonte de fin novembre à décembre 2026",
    context:
      "Mon premier portfolio a accompagné ma recherche d'emploi de novembre 2024 à octobre 2025. La version 2.5, publiée en juillet 2026, l'a remplacé par un site que je code moi-même, avec un back-office pour mettre à jour les projets sans toucher au code. Avec la fin de ma mission chez la MAIF le 23 décembre 2026, ce site devait convaincre un recruteur rapidement.",
    problematique:
      "Le site accumulait les effets (soleil, comètes, trois trous noirs, glitchs) sans qu'aucun ait un rôle dans le parcours, et chaque étude de cas comptait jusqu'à 12 sections. Un recruteur devait chercher mon rôle, mes dates et mes résultats.",
    objectifs: [
      "Qu'un recruteur trouve mon rôle, mes dates et un résultat par projet sans chercher.",
      "Garder l'univers spatial, avec un seul récit : préparer un lancement.",
      "Un site lisible par tous, avec des contrastes AAA mesurés.",
      "Savoir ce que les visiteurs consultent, pour décider de la suite.",
    ],
    designed: [
      "Un design system : tokens de couleur, de typographie, d'espacement et de durée, et 17 composants documentés.",
      "Un écran de chargement « Allumage » piloté par le vrai chargement de la page.",
      "Un trou noir, une planète et un pas de tir rendus dans Blender, joués au scroll.",
      "Une mission fusée : parcourir le site, ouvrir un projet et le CV lancent le compte à rebours. Un message envoyé ajoute un second étage.",
      "Un back-office avec un tableau de bord des visites, des projets consultés et des prises de contact.",
    ],
    processSteps: [
      { num: "01", title: "Diagnostic", desc: "J'ai listé chaque effet et son rôle dans le parcours. Ceux qui n'en avaient pas sont partis. Il reste trois moments forts : l'arrivée, le trou noir et le décollage.", tools: ["Audit", "Parcours"] },
      { num: "02", title: "Design system", desc: "Tokens d'abord, écrans ensuite. Un seul système de boutons, un seul traitement du focus, une grille de 12, 8 et 4 colonnes selon l'écran, puis la documentation des 17 composants.", tools: ["Figma", "Tokens", "Grille"] },
      { num: "03", title: "Rendus dans Blender", desc: "Le trou noir est une séquence de 120 images sur ordinateur et de 60 en cadrage vertical sur mobile. Après compression, les animations pèsent 8 Mo au lieu de 19 sur ordinateur, et 1,5 Mo sur mobile, chargés à l'approche de chaque scène.", tools: ["Blender", "Canvas"] },
      { num: "04", title: "Relecture comme un recruteur", desc: "J'ai relu chaque version avec un seul critère : est-ce que ça m'aide à être recruté ? J'ai retiré les arguments qui me desservaient, puis j'ai restructuré l'accueil et les études de cas d'après la hiérarchie d'un portfolio de référence.", tools: ["Review", "Contenu"] },
      { num: "05", title: "Mesure", desc: "Un script mesure le contraste de chaque texte sur son vrai fond, au repos et au survol. Le tableau de bord du back-office suit les projets ouverts, le CV et les clics vers LinkedIn.", tools: ["Playwright", "Analytics"] },
    ],
    decisions: [
      {
        title: "Des images rendues plutôt que de la 3D en temps réel",
        goal: "Un trou noir avec un halo, des traînées lumineuses et un tunnel de sortie.",
        challenge: "En 3D temps réel, ces effets rendent mal et demandent une librairie lourde, ce qui pénalise les téléphones.",
        decision: "Je rends les scènes dans Blender. Au scroll, le site affiche simplement l'image correspondante sur un canvas.",
      },
      {
        title: "Le trou noir une seule fois par visite",
        goal: "Garder l'effet de surprise de la première descente.",
        challenge: "Rejoué à chaque passage, il retenait le visiteur qui remontait vers une section.",
        decision: "L'animation se joue une fois par visite. Ensuite, la section affiche une image fixe, comme pour les visiteurs qui réduisent les animations.",
      },
      {
        title: "Des études de cas en six blocs",
        goal: "Qu'une étude de cas se lise en quelques minutes.",
        challenge: "Jusqu'à 12 sections numérotées, de Contexte à Outils, avec des informations répétées.",
        decision: "Six blocs : le problème, la démarche, les décisions, les résultats, ce que j'en retiens et le projet suivant.",
      },
    ],
    metrics: [
      { value: "AAA", label: "Contrastes sur 1 087 textes mesurés, hors décor (499 en échec avant)" },
      { value: "8 Mo", label: "Animations sur ordinateur, 19 Mo avant compression" },
      { value: "6", label: "Blocs par étude de cas, contre 12 sections avant" },
    ],
    measureNote:
      "Contrastes mesurés par script sur le rendu réel : couleur et fond effectifs de chaque texte, au repos et au survol, sur l'accueil, deux études de cas, les mentions légales, la page 404 et le back-office. Seuils : 7:1 pour le texte courant, 4,5:1 pour le grand texte.",
    resultNote:
      "Les boutons violets passent de 5,7:1 à 8,3:1 en gardant la couleur de marque, et plus aucun texte ne descend sous 12 px (197 avant). Une vidéo de 48 secondes tirée du site a été préparée pour l'annoncer sur LinkedIn.",
    learnings:
      "Ce portfolio est mon terrain d'essai : j'y applique ce que je défends en mission, un design system avant les écrans et une accessibilité mesurée plutôt que supposée. Les plus gros gains sont venus des retraits : moins d'effets, moins de sections, des fiches plus courtes. Je l'ai codé et rendu dans Blender en travaillant avec l'IA, ce qui m'a appris à cadrer précisément une demande et à relire chaque livraison.",
    order: 5,
  }),

  "sncf-connect": (p) => ({
    category: "Projet académique",
    subtitle: "Projet de compétition académique (Digital Campus × SNCF) : 2e prix du jury",
    academic: true,
    order: 6,
  }),

  kara: (p) => ({
    category: "Projet académique",
    academic: true,
    processSteps: (p.processSteps || []).map((s) => ({
      ...s,
      desc: replaceIn(s.desc, "tests A/B", "tests comparatifs"),
      tools: (s.tools || []).map((t) => (t === "A/B testing" ? "Tests comparatifs" : t)),
    })),
    metrics: (p.metrics || []).map((m) => ({ ...m, label: replaceIn(m.label, "tests A/B", "tests comparatifs") })),
    order: 7,
  }),
};

// Page courte et confidentielle : pas de capture, pas d'indicateur chiffré
export const CREWLINE = {
  id: "crewline",
  title: "Crewline",
  subtitle: "Boîte à outils iOS et Android du personnel navigant commercial d'Air France",
  category: "Product Design",
  year: "2024",
  role: "Responsable design de l'application, en alternance, après le départ du lead externe",
  duration: "",
  platform: "iOS / Android",
  client: "Air France",
  coverType: "cabin",
  context:
    "Crewline est une application métier iOS et Android destinée au personnel navigant commercial d'Air France. À l'origine, c'était une messagerie entre PNC pour obtenir des réponses sur leur métier. Les besoins ont ensuite grandi et l'application est devenue une boîte à outils.",
  designed: [
    "Une série de petits modules de simulation, avec des graphiques qui transforment une donnée écrite en visuel plus lisible.",
    "Un simulateur d'indemnisation sur les périodes de vol.",
    "Un calculateur de temps de repos à bord pour les long-courriers.",
    "Des relevés pour les moyen-courriers selon la taille de l'équipage.",
  ],
  resultNote: "Aucun indicateur chiffré n'a été mesuré sur ce projet. Projet confidentiel : pas de capture disponible.",
  objectifs: [],
  processSteps: [],
  metrics: [],
  tools: ["Figma", "Jira"],
  plusValues: [],
  tags: ["b2e", "ios", "mobile", "transport"],
  images: [],
  coverImage: null,
  featured: false,
  confidential: true,
  order: 4.5,
};

// Mission Exalt chez la MAIF (accord d'Exalt confirmé). Le nom du plugin reste hors du site
// tant que l'accord ne le couvre pas. Les champs non confirmés sont laissés vides.
export const RECOURS = {
  id: "recours-sinistres",
  title: "MAIF - Recours (sinistre)",
  subtitle: "Des parcours de recours conçus en agile avec les gestionnaires de sinistres.",
  category: "Assurance",
  year: "2026",
  role: "Product Designer chez Exalt (CDI)",
  duration: "4 mois (25 août – 23 décembre 2026)",
  platform: "Application web métier",
  client: "MAIF (mission Exalt)",
  coverType: "ds",
  context:
    "Le projet Sinistres, volet Recours : les gestionnaires récupèrent auprès d'un tiers ou de son assureur les sommes déjà versées à l'assuré. L'application métier était livrée par lots. J'étais designer au sein de l'équipe projet, avec le PO, la BA et les développeurs. La mission s'est arrêtée le 23 décembre 2026, suite à une restructuration chez le client.",
  problematique: "",
  objectifs: [
    "Améliorer l'existant en tenant compte de l'évolution du métier et de la charge de travail des gestionnaires.",
    "Répondre aux nouvelles réglementations.",
    "Construire une application capable d'évoluer dans le temps.",
    "Rendre l'application la plus accessible possible, notamment aux personnes en situation de handicap.",
    "Étudier les parcours des gestionnaires pour répondre au mieux à leurs attentes, et proposer des solutions qui les soulagent et améliorent le suivi et la qualité des dossiers.",
  ],
  processSteps: [
    { num: "01", title: "Entretiens, ateliers et équipe cœur", desc: "Entretiens et ateliers avec les gestionnaires de sinistres. Une équipe cœur de 5 à 6 personnes, des représentants métier et un responsable de centre de gestion, donnait les retours métier tout au long du projet.", tools: ["Entretiens", "Ateliers"] },
    { num: "02", title: "Conception en agile", desc: "Conception et itération de plusieurs parcours avec l'équipe projet, livrés par lots.", tools: ["Figma", "Agile", "Jira"] },
    { num: "03", title: "Suivi des écrans", desc: "Un plugin Figma que j'ai créé de ma propre initiative (version 0, octobre 2026), développé par l'IA de Figma à partir de mon besoin : statut de chaque écran, catégories masquables, lien Jira cliquable, commentaire, designer et date.", tools: ["Plugin Figma", "IA de Figma", "Claude", "Jira"] },
    { num: "04", title: "Plan DesignOps proposé", desc: "J'ai proposé un plan DesignOps : un tableau de bord Figma Make à 3 paliers, 4 ateliers et une comparaison avant/après, avec Plume, le design system de la DSI, comme référence.", tools: ["Figma Make", "Ateliers", "Plume"] },
  ],
  metrics: [
    { label: "Mois de mission", value: "4" },
    { label: "Personnes dans l'équipe cœur métier", value: "5 à 6" },
    { label: "Designers testeurs du plugin", value: "8 à 9" },
  ],
  resultNote:
    "Pas encore de chiffre : le suivi des actions et des données vient d'être branché sur notre outil de data, et la période est trop courte pour avoir des volumes exploitables. Côté qualitatif, les référents métier et les personnes interviewées disent se sentir compris et entendus. Ils voient une vraie évolution et une conduite du changement qui se met en place, plutôt qu'une information qui arrive d'en haut. Le réseau s'alimente de lui-même.",
  tools: ["Figma", "Figma Make", "Jira"],
  plusValues: [
    "Mieux gérer les recours, pour que l'entreprise ne perde pas d'argent et que le sociétaire soit pris en charge plus vite et dans de meilleures conditions.",
    "J'ai identifié un problème de suivi des écrans et j'ai conçu un plugin pour y répondre, sur mon temps libre, développé par l'IA de Figma.",
    "De ma propre initiative, j'ai mis en place de petites optimisations dans mon workflow de designer, pour livrer plus vite et garder du temps pour étudier les besoins des utilisateurs.",
    "J'ai enrichi Plume, le design system de la DSI.",
  ],
  tags: ["b2e", "web", "ux-research", "agile"],
  images: [],
  coverImage: null,
  featured: false,
  confidential: true,
  order: 4,
};

// Projets définis dans le code, absents de la base
export const CODE_PROJECTS = [RECOURS, PLUGIN_FIGMA, CREWLINE];

export function applyContent(projects = []) {
  const list = projects.map((p) => {
    const fn = OVERRIDES[p.id];
    return fn ? { ...p, ...fn(p) } : p;
  });
  for (const cp of CODE_PROJECTS) if (!list.some((p) => p.id === cp.id)) list.push(cp);
  return list.sort((a, b) => (a.order || 99) - (b.order || 99));
}

// ── Parcours ─────────────────────────────────────────────────────────────────
// Le CV donne le détail daté ; ici, une trajectoire courte et ce que chaque étape m'a apporté.
export const EDUCATION = [
  { year: "2022 – 2024", title: "Mastère Expert en stratégie digitale, spécialité Lead Designer UX", school: "Digital Campus Paris", main: true },
  { year: "2021 – 2022", title: "Bachelor Designer UX/UI", school: "Digital Campus Paris" },
  { year: "2019 – 2021", title: "BTS SIO", school: "Lycée St-Vincent, Senlis : développement full stack React et Node.js" },
  { year: "2016 – 2019", title: "Bac STI2D", school: "Lycée Jean Monnet : Arduino et électronique" },
];

