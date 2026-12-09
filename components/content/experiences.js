// Expériences du parcours : modifiables depuis l'admin (onglet Parcours).
// Stockées en JSON dans site_settings, clé "experiences". Ces valeurs servent
// tant que rien n'a été enregistré depuis l'admin.
//
// start / end : "AAAA-MM". end vide = poste en cours.
// Le mois de fin n'est pas compté (août 2023 → nov. 2024 = 15 mois).
// countInTotal : compte dans le total d'années d'expérience.
// visible : apparaît dans le parcours (les 4 plus récentes en détail, les autres regroupées sur une ligne « Avant »).

export const EXPERIENCES_KEY = "experiences";
export const SHOWN_COUNT = 4;

export const DEFAULT_EXPERIENCES = [
  {
    id: "mozartsduweb",
    org: "MozArtsduWeb",
    role: "Développeur full stack",
    status: "Stage",
    start: "2021-02",
    end: "2021-04",
    takeaway: "Le code, vu de l'intérieur : React, Node.js, la réalité d'une mise en production.",
    project: "",
    countInTotal: false,
    visible: true,
  },
  {
    id: "cegedim",
    org: "Cegedim",
    role: "Designer UX/UI",
    status: "Alternance",
    start: "2021-09",
    end: "2022-09",
    takeaway: "Des maquettes de web apps B2B, un premier design system, et le travail au ticket dans Jira.",
    project: "",
    countInTotal: true,
    visible: true,
  },
  {
    id: "formapriv",
    org: "Formapriv",
    role: "Designer web et print",
    status: "Alternance",
    start: "2022-09",
    end: "2023-08",
    takeaway: "22 sites vitrines livrés : le rythme et la rigueur de la production.",
    project: "",
    countInTotal: true,
    visible: true,
  },
  {
    id: "l9",
    org: "L9",
    role: "Product Designer",
    status: "Freelance",
    start: "2022-07",
    end: "",
    takeaway: "",
    project: "",
    // en parallèle des autres postes : ne s'ajoute pas au total d'années
    countInTotal: false,
    visible: true,
  },
  {
    id: "air-france",
    org: "Air France",
    role: "Product Designer",
    status: "Alternance",
    start: "2023-08",
    end: "2024-11",
    takeaway: "Responsable design de trois applications métier, et Blue Bird, le design system qui les relie.",
    project: "cabin",
    countInTotal: true,
    visible: true,
  },
  {
    id: "urbilog",
    org: "Urbilog",
    role: "Consultant en accessibilité",
    status: "CDD",
    start: "2025-10",
    end: "2026-02",
    takeaway: "Des audits RGAA et WCAG : l'accessibilité devient un réflexe dans chaque maquette.",
    project: "",
    countInTotal: true,
    visible: true,
  },
  {
    id: "jauno",
    org: "Jauno",
    role: "Associé, designer",
    status: "Freelance",
    start: "2026-02",
    end: "2026-08",
    takeaway: "Une agence montée avec un développeur : identité, positionnement, premier client.",
    project: "",
    countInTotal: false,
    visible: true,
  },
  {
    id: "exalt",
    org: "Exalt",
    role: "Product Designer",
    status: "CDI",
    start: "2026-08",
    end: "2026-12",
    takeaway: "Mission MAIF : recherche avec les gestionnaires de sinistres, Design Ops et IA au quotidien.",
    project: "recours-sinistres",
    countInTotal: true,
    visible: true,
  },
];

const RE = /^(\d{4})-(\d{2})$/;
const toIdx = (ym) => {
  const m = RE.exec(ym || "");
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : null;
};
const nowIdx = (now = new Date()) => now.getFullYear() * 12 + now.getMonth();

/** Nettoie une liste venue de la base (ou de l'admin). */
export function normalizeExperiences(list) {
  if (!Array.isArray(list)) return null;
  return list
    .filter((x) => x && typeof x === "object" && x.org && toIdx(x.start) !== null)
    .map((x, i) => ({
      id: String(x.id || `xp-${i}`),
      org: String(x.org),
      role: String(x.role || ""),
      status: String(x.status || ""),
      start: x.start,
      end: toIdx(x.end) !== null ? x.end : "",
      takeaway: String(x.takeaway || ""),
      project: String(x.project || ""),
      countInTotal: x.countInTotal !== false,
      visible: x.visible !== false,
    }));
}

/** Lit la valeur stockée dans site_settings (chaîne JSON). */
export function parseStoredExperiences(value) {
  if (!value) return null;
  try {
    const parsed = normalizeExperiences(JSON.parse(value));
    return parsed && parsed.length ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Mois d'expérience cumulés, sans compter deux fois les périodes qui se chevauchent.
 * Un poste en cours (ou dont la fin est à venir) compte jusqu'au mois actuel.
 */
export function experienceMonths(list, now = new Date()) {
  const cap = nowIdx(now);
  const ranges = (list || [])
    .filter((x) => x.countInTotal)
    .map((x) => {
      const s = toIdx(x.start);
      const e = Math.min(toIdx(x.end) ?? cap, cap);
      return [s, e];
    })
    .filter(([s, e]) => s !== null && e > s)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curS = null;
  let curE = null;
  for (const [s, e] of ranges) {
    if (curS === null || s > curE) {
      if (curS !== null) total += curE - curS;
      curS = s;
      curE = e;
    } else if (e > curE) {
      curE = e;
    }
  }
  if (curS !== null) total += curE - curS;
  return total;
}

/** Règle d'affichage : toujours arrondi à l'année supérieure (3,3 ou 3,6 ans → 4 ans). */
export function experienceYears(list, now) {
  const months = experienceMonths(list, now);
  return months > 0 ? Math.ceil(months / 12) : 0;
}

export function formatMonths(months) {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts = [];
  if (y) parts.push(`${y} an${y > 1 ? "s" : ""}`);
  if (m || !y) parts.push(`${m} mois`);
  return parts.join(" ");
}

/** Les N expériences visibles les plus récentes, de la plus ancienne à la plus récente. */
export function latestExperiences(list, n = SHOWN_COUNT) {
  return (list || [])
    .filter((x) => x.visible)
    .sort((a, b) => toIdx(b.start) - toIdx(a.start))
    .slice(0, n)
    .reverse();
}

/** Parcours en liste : les N plus récentes en détail (de la plus récente à la plus ancienne), les autres regroupées. */
export function splitExperiences(list, n = SHOWN_COUNT) {
  const sorted = (list || [])
    .filter((x) => x.visible)
    .sort((a, b) => toIdx(b.start) - toIdx(a.start));
  // Une activité toujours en cours reste détaillée, même si elle a commencé tôt
  const recent = sorted.filter((x, i) => i < n || !x.end);
  return { recent, earlier: sorted.filter((x) => !recent.includes(x)) };
}

/** "2021 – 2022", "2026", ou "2026 – aujourd'hui". */
export function yearsLabel(x) {
  const s = (x.start || "").slice(0, 4);
  if (!x.end) return `${s} – aujourd'hui`;
  const e = x.end.slice(0, 4);
  return s === e ? s : `${s} – ${e}`;
}
