/*
  Parcours de contact : questions, réponses et phrases de liaison.
  Règle d'écriture : chaque réponse fait apparaître un fait utile sur la question suivante.
  C'est ce qui donne envie de continuer, sans fausse urgence ni promesse.
*/

export const SUBJECTS = [
  { id: "poste", label: "Un poste à pourvoir", mail: "CDI",
    reply: "Je suis disponible sans préavis, dès le 24 décembre 2026." },
  { id: "mission", label: "Une mission freelance", mail: "Freelance",
    reply: "Je prends aussi des missions en freelance." },
  { id: "avis", label: "Un avis sur un produit", mail: "Conseil",
    reply: "Auditer des sites et des applications, c'était mon métier chez Urbilog." },
  { id: "autre", label: "Autre chose", mail: "Autre",
    reply: "Vous piquez ma curiosité." },
];

export const NEEDS = [
  { id: "outil", label: "Un outil métier", project: "cabin",
    reply: "Chez Air France, j'ai conçu Cabin, l'application du personnel navigant." },
  { id: "ds", label: "Un design system", project: "ds-bluebird",
    reply: "J'ai créé Blue Bird, le design system de trois applications d'Air France." },
  { id: "a11y", label: "L'accessibilité", project: "portfolio",
    reply: "J'ai audité selon le RGAA et les WCAG. Ce site vise un contraste AAA." },
  { id: "flou", label: "Je ne sais pas encore", project: "cabin",
    reply: "Pas besoin d'avoir tout cadré. On le précisera ensemble." },
];

export const DELAYS = [
  { id: "vite", label: "Dès que possible" },
  { id: "trimestre", label: "D'ici trois mois" },
  { id: "plustard", label: "Plus tard" },
  { id: "libre", label: "Rien n'est fixé" },
];

const find = (list, id) => list.find((o) => o.id === id);

export const STEPS = {
  subject: { name: "Sujet", title: "Qu'est-ce qui vous amène ?", left: "Un clic pour commencer", options: SUBJECTS,
    intro: () => "Trois clics, votre adresse, et votre message est chez moi." },
  need: { name: "Besoin", title: "Sur quoi puis-je vous aider ?", left: "Encore 2 clics", options: NEEDS,
    intro: (a) => find(SUBJECTS, a.subject)?.reply },
  delay: { name: "Délai", title: "Pour quand ?", left: "Dernier clic", options: DELAYS,
    intro: (a) => find(NEEDS, a.need)?.reply },
  detail: { name: "Détail", title: "Un détail à ajouter ?", left: "Facultatif",
    intro: () => "Les choix sont faits. Une phrase de contexte m'aide à mieux vous répondre." },
  // « Autre chose » : pas de choix à faire, on demande directement de quoi il s'agit
  detailOnly: { name: "Message", title: "De quoi s'agit-il ?", left: "Une phrase suffit",
    intro: (a) => find(SUBJECTS, a.subject)?.reply },
  who: { name: "Vous", title: "Où puis-je vous répondre ?", left: "Dernière étape",
    intro: () => "Votre message m'arrive par e-mail. Il n'est pas conservé sur le site." },
};

export const stepsFor = (a) => a.subject === "autre"
  ? ["subject", "detailOnly", "who"]
  : ["subject", "need", "delay", "detail", "who"];

// Réponses déjà données, dans l'ordre, pour le récapitulatif
export const recapOf = (a) => [
  find(SUBJECTS, a.subject)?.label,
  find(NEEDS, a.need)?.label,
  find(DELAYS, a.delay)?.label,
].filter(Boolean);

export const projectFor = (a) => a.subject !== "autre" ? find(NEEDS, a.need)?.project : null;

// Le message reçu par e-mail : un bloc lisible, sans champ vide
export function toMail(a) {
  const detail = a.detail.trim();
  const lines = [`Demande : ${find(SUBJECTS, a.subject).label}`];
  if (a.subject !== "autre") lines.push(`Besoin : ${find(NEEDS, a.need).label}`, `Délai : ${find(DELAYS, a.delay).label}`);
  if (detail) lines.push("", detail);
  return { subject: find(SUBJECTS, a.subject).mail, message: lines.join("\n") };
}
