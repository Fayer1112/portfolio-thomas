/*
  Contenu éditorial versionné dans le code (plan de mise à jour, décembre 2026).

  Les études de cas vivent en base (back-office). Ce module applique par-dessus
  les corrections de crédibilité et ajoute ce que la base ne sait pas stocker
  (apprentissages, méthode de mesure, conduite du changement, page Crewline).
  Les corrections sont des fonctions : une modification faite plus tard dans
  le back-office reste visible tant qu'elle ne touche pas un champ surchargé ici.
*/

// Méthode de mesure : une seule formulation, affichée sous chaque chiffre concerné
export const MEASURE_NOTE =
  "Mesuré lors de tests chronométrés auprès de 35 testeurs et personnels métier, avec des retours recueillis à chaud après les ateliers de test, puis en continu via le support utilisateur après chaque livraison par lot.";

const AF_ROLE =
  "Product Designer en alternance, puis responsable design de l'application (Cabin, Crewline, Skylib) après le départ du lead externe";

// Études de cas mises en avant sur l'accueil, dans cet ordre
export const FEATURED_IDS = ["cabin", "ds-bluebird", "skylib"];
// Tout le reste passe dans « Autres projets », dans cet ordre
export const OTHER_IDS = ["recours-sinistres", "crewline", "portfolio", "sncf-connect", "kara"];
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
    learnings:
      "Les onglets, jugés trop « desktop » par les navigants, ont été abandonnés après les tests : ce sont les usages réels qui tranchent, pas les habitudes de l'équipe. Skylib a été mené en fast thinking and delivery : avec le temps et le budget accordés, le résultat est solide, et avec davantage de temps je l'aurais poussé plus loin (recherche utilisateur plus approfondie, davantage d'itérations sur les tests).",
    order: 3,
  }),

  portfolio: () => ({ order: 5 }),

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
    { num: "03", title: "Suivi des écrans", desc: "Un plugin Figma que j'ai créé de ma propre initiative (version 0, octobre 2026) : statut de chaque écran, catégories masquables, lien Jira cliquable, commentaire, designer et date.", tools: ["Plugin Figma", "API Figma", "Jira"] },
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
    "J'ai identifié un problème de suivi des écrans et j'ai construit l'outil moi-même, sur mon temps libre.",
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
export const CODE_PROJECTS = [RECOURS, CREWLINE];

export function applyContent(projects = []) {
  const list = projects.map((p) => {
    const fn = OVERRIDES[p.id];
    return fn ? { ...p, ...fn(p) } : p;
  });
  for (const cp of CODE_PROJECTS) if (!list.some((p) => p.id === cp.id)) list.push(cp);
  return list.sort((a, b) => (a.order || 99) - (b.order || 99));
}

// ── Parcours ─────────────────────────────────────────────────────────────────
export const EXPERIENCES = [
  {
    period: "août 2026 – déc. 2026",
    org: "Exalt",
    title: "Product Designer",
    status: "CDI",
    desc: "Mission de conseil en Product Design à la MAIF, sur une application métier destinée aux gestionnaires de sinistres, notamment le recours : recherche et compréhension des besoins, conception des interfaces, parcours avant et après recours.",
  },
  {
    period: "févr. 2026 – août 2026",
    org: "Jauno",
    title: "Associé, avec un développeur",
    status: "Freelance",
    desc: "Agence digitale 360, en parallèle de ma recherche d'emploi : construction de l'agence (identité visuelle, positionnement) et un premier client. L'agence reste active ; je n'y travaille plus depuis mon arrivée chez Exalt.",
  },
  {
    period: "oct. 2025 – févr. 2026",
    org: "Urbilog",
    title: "Consultant en accessibilité numérique",
    status: "CDD",
    desc: "3 audits d'accessibilité RGAA et WCAG : un site de musée, un site e-commerce et une application mobile retail. Livrables : rapports avec captures d'écran, scoring de conformité et recommandations.",
  },
  {
    period: "nov. 2024 – oct. 2025",
    org: "Recherche d'emploi",
    title: "Portfolio v1",
    status: null,
    desc: "Recherche d'emploi et conception de la première version de ce portfolio. La version 2.5 a été publiée en juillet 2026.",
  },
  {
    period: "août 2023 – nov. 2024",
    org: "Air France",
    title: "Product Designer",
    status: "Alternance",
    desc: "Conception de Cabin et Skylib, création du design system Blue Bird, puis responsabilité design de trois applications (Cabin, Crewline, Skylib) après le départ du lead externe.",
    learned:
      "J'y ai appris à travailler dans un environnement très exigeant et sécuritaire, à la hiérarchie très structurée. Comme je maîtrisais mon environnement, on m'a confié la responsabilité design de trois applications. J'ai créé une relation de confiance entre l'équipe produit (PO, BA) et les développeurs, et une grande proximité avec le lead dev, ce qui m'a permis de lancer un design system commun de ma propre initiative. J'ai aussi organisé un design sprint, fait du macro-chiffrage et accompagné la conduite du changement auprès d'une population sensible au changement.",
  },
  {
    period: "sept. 2022 – août 2023",
    org: "Formapriv",
    title: "Designer web et print",
    status: "Alternance",
    desc: "22 sites vitrines conçus.",
  },
  {
    period: "sept. 2021 – sept. 2022",
    org: "Cegedim",
    title: "Designer UX/UI",
    status: "Alternance",
    desc: "Maquettes de web apps B2B, design system, suivi sur Jira.",
  },
  {
    period: "févr. 2021 – avr. 2021",
    org: "MozArtsduWeb",
    title: "Développeur full stack",
    status: "Stage",
    desc: null,
  },
];

export const EDUCATION = [
  { year: "2022 – 2024", title: "Mastère Lead Designer UX/UI", school: "Digital Campus Paris, spécialisation Design Ops", main: true },
  { year: "2021 – 2022", title: "Bachelor Designer UX/UI", school: "Digital Campus Paris" },
  { year: "2019 – 2021", title: "BTS SIO", school: "Lycée St-Vincent, Senlis : développement full stack React et Node.js" },
  { year: "2016 – 2019", title: "Bac STI2D", school: "Lycée Jean Monnet : Arduino et électronique" },
];

// Preuves qui remplacent les barres de compétences en pourcentage
export const PROOFS = [
  { skill: "Design system", proof: "Blue Bird, chez Air France : plus de 120 composants documentés, -30 % de temps d'intégration côté développement (tests chronométrés).", project: "ds-bluebird" },
  { skill: "Accessibilité", proof: "3 audits RGAA et WCAG chez Urbilog : un site de musée, un site e-commerce, une application mobile retail.", project: null },
  { skill: "Recherche terrain", proof: "Cabin : 18 PNC en entretiens, observations en cabine et shadowing sur vols réels.", project: "cabin" },
  { skill: "Design Ops", proof: "Un plugin Figma qui relie l'état des maquettes à Jira, utilisé par mon équipe projet et testé par 8 à 9 designers.", project: null, anchor: "ia" },
  { skill: "Code", proof: "Kara, développé seul de la recherche au lancement. Ce site, en Next.js, développé avec Claude.", project: "kara" },
];
