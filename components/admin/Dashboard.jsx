import { useState, useEffect, useMemo } from "react";
import { isIgnored, setIgnored } from "../analytics/tracker";
import { generateDemo, DEMO_FEEDBACK } from "../../lib/analytics-demo";

/*
  Dashboard du back-office : mesure d'audience maison (exemptée CNIL).
  Tout est exprimé par VISITE, comparé à la période précédente, et accompagné
  d'une aide à la lecture : ce que mesure l'indicateur, un repère indicatif
  pour un portfolio, et ce qu'on peut en tirer.
*/

// ── Repères indicatifs (ordres de grandeur pour un portfolio, pas des normes) ──
const BENCH = {
  engagedRate:         { good: 60, ok: 40, unit: "%" },
  medianActiveEngaged: { good: 90, ok: 40, unit: "s" },
  projectRate:         { good: 35, ok: 20, unit: "%" },
  readRate:            { good: 50, ok: 30, unit: "%" },
  cvRate:              { good: 10, ok: 5,  unit: "%" },
  contactRate:         { good: 3,  ok: 1,  unit: "%" },
  returningRate:       { good: 15, ok: 8,  unit: "%" },
  qualifiedRate:       { good: 20, ok: 10, unit: "%" },
  readerRate:          { good: 25, ok: 12, unit: "%" },
  resultsReach:        { good: 60, ok: 40, unit: "%" },
};
const LEVEL = {
  good: { label: "Bon",          color: "#06D6A0", bg: "rgba(6,214,160,.12)",  ico: "✓" },
  ok:   { label: "Correct",      color: "#FBBF24", bg: "rgba(251,191,36,.12)", ico: "≈" },
  bad:  { label: "À travailler", color:"var(--danger)", bg: "rgba(248,113,113,.12)", ico: "!" },
};
const levelOf = (key, v) => { const b = BENCH[key]; if (!b) return null; return v >= b.good ? "good" : v >= b.ok ? "ok" : "bad"; };

const PERIOD_CFG = {
  day:   { label: "24h",  sub: "Dernières 24 heures", unit: "heure" },
  week:  { label: "7j",   sub: "7 derniers jours",    unit: "jour" },
  month: { label: "30j",  sub: "30 derniers jours",   unit: "jour" },
  year:  { label: "1 an", sub: "12 derniers mois",    unit: "mois" },
};
const MIN_SAMPLE = 30;

const card = { background: "var(--bg3)", border: "1px solid var(--bdr)", borderRadius: 12, padding: "18px 20px" };
const h3 = { fontSize: 13, fontWeight: 700, fontFamily: "var(--fd)", marginBottom: 4 };
const help = { fontSize:12, color: "var(--tx3)", lineHeight: 1.55, marginBottom: 12 };
const th = { textAlign: "left", fontSize:12, fontWeight: 600, color: "var(--tx3)", padding: "6px 8px", borderBottom: "1px solid var(--bdr)", whiteSpace: "nowrap" };
const td = { fontSize: 12.5, color: "var(--tx2)", padding: "7px 8px", borderBottom: "1px solid rgba(255,255,255,.04)", whiteSpace: "nowrap" };

const fmtDur = (s) => {
  s = Math.round(Number(s) || 0);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} min ${String(r).padStart(2, "0")}` : `${m} min`;
};
const fmtPct = (v) => `${Number.isInteger(v) ? v : Number(v).toFixed(1).replace(".", ",")} %`;
const SECTION_NAMES = {
  hero: "Hero", presentation: "Présentation", expertise: "Expertise", parcours: "Parcours", projets: "Projets",
  ia: "IA", testimonials: "Témoignages", launchpad: "Pas de tir (Mission)", contact: "Contact",
};
const ZONE_NAMES = { nav: "Menu", mission: "Panneau Mission", footer: "Pied de page", autre: "Autre", projet: "Page projet (hors menu)" };
const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

// ── Petits composants ────────────────────────────────────────────────────────
function Delta({ cur, prev, isRate, invert }) {
  if (prev === null || prev === undefined) return null;
  if (!isRate && !prev) return null;
  const d = isRate ? Math.round((cur - prev) * 10) / 10 : Math.round(((cur - prev) / prev) * 100);
  if (!d) return <span style={{ fontSize:12, color: "var(--tx3)", marginLeft: 6 }}>= </span>;
  const good = invert ? d < 0 : d > 0;
  return (
    <span title="vs période précédente" style={{ fontSize:12, fontWeight: 700, color: good ? "#06D6A0" : "#f87171", marginLeft: 6 }}>
      {d > 0 ? "↑" : "↓"}{String(Math.abs(d)).replace(".", ",")}{isRate ? " pt" : " %"}
    </span>
  );
}

function Badge({ level }) {
  if (!level) return null;
  const L = LEVEL[level];
  return <span style={{ fontSize:12, fontWeight: 700, color: L.color, background: L.bg, borderRadius: 20, padding: "2px 8px", whiteSpace: "nowrap" }}>{L.ico} {L.label}</span>;
}

function Kpi({ label, value, sub, delta, bench, info }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ ...card, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize:12, fontWeight: 600, color: "var(--tx3)" }}>{label}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Comment lire : ${label}`}
          style={{ background: "none", border: "1px solid var(--bdr)", borderRadius: "50%", width: 18, height: 18, fontSize:12, color: "var(--tx3)", cursor: "pointer", lineHeight: 1, padding: 0, flexShrink: 0 }}>?</button>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap" }}>
        <span style={{ fontFamily: "var(--fd)", fontSize: 28, fontWeight: 800, color: "var(--tx1, #F0EDFF)", letterSpacing: "-1px", lineHeight: 1 }}>{value}</span>
        {delta}
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        {bench}
        {sub && <span style={{ fontSize:12, color: "var(--tx3)" }}>{sub}</span>}
      </div>
      {open && <div style={{ fontSize:12, color: "var(--tx2)", lineHeight: 1.55, borderTop: "1px solid var(--bdr)", paddingTop: 8, marginTop: 2 }}>{info}</div>}
    </div>
  );
}

function BarList({ rows, valueKey = "n", label = (r) => r.name, fmt = (v) => v, max, extra }) {
  if (!rows?.length) return <div style={{ color: "var(--tx3)", fontSize: 12 }}>Pas encore de données</div>;
  const m = max ?? Math.max(...rows.map((r) => Number(r[valueKey]) || 0), 1);
  return rows.map((r, i) => (
    <div key={i} style={{ marginBottom: 9 }} title={`${label(r)} : ${fmt(r[valueKey])}`}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 3 }}>
        <span style={{ fontSize: 12, color: "var(--tx2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label(r)}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--tx2)", whiteSpace: "nowrap" }}>{fmt(r[valueKey])}{extra ? extra(r) : null}</span>
      </div>
      <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.05)" }}>
        <div style={{ height: "100%", borderRadius: 3, background: "var(--acc)", width: `${Math.max(1.5, ((Number(r[valueKey]) || 0) / m) * 100)}%`, transition: "width .6s ease" }} />
      </div>
    </div>
  ));
}

function AreaChart({ data, h = 130 }) {
  const [hover, setHover] = useState(null);
  if (!data || data.length < 2) return <div style={{ height: h, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--tx3)", fontSize: 12 }}>Pas assez de données</div>;
  const W = 600, pad = 6, base = h - 22;
  const maxV = Math.max(...data.map((d) => d.v), 1);
  const x = (i) => pad + (i / (data.length - 1)) * (W - pad * 2);
  const y = (v) => pad + (1 - v / maxV) * (base - pad);
  const line = (k) => data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d[k])}`).join(" ");
  const area = `${line("v")} L${x(data.length - 1)},${base} L${x(0)},${base} Z`;
  const hp = hover !== null ? data[hover] : null;
  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${h}`} style={{ width: "100%", height: h, overflow: "visible" }} preserveAspectRatio="none"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1)); setHover(Math.max(0, Math.min(data.length - 1, i))); }}>
        <defs><linearGradient id="dash-ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7C3AED" stopOpacity=".28" /><stop offset="100%" stopColor="#7C3AED" stopOpacity=".02" /></linearGradient></defs>
        <line x1={pad} x2={W - pad} y1={base} y2={base} stroke="rgba(255,255,255,.08)" />
        <path d={area} fill="url(#dash-ag)" />
        <path d={line("v")} fill="none" stroke="#8B5CF6" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path d={line("e")} fill="none" stroke="#34D399" strokeWidth="2" strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        {hp && <line x1={x(hover)} x2={x(hover)} y1={pad} y2={base} stroke="rgba(255,255,255,.25)" vectorEffect="non-scaling-stroke" />}
        {[0, Math.floor((data.length - 1) / 2), data.length - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => (
          <text key={i} x={x(i)} y={h - 4} fontSize="10" fill="var(--tx3)" textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}>{data[i].l}</text>
        ))}
      </svg>
      {hp && (
        <div style={{ position: "absolute", top: 0, left: `${(hover / (data.length - 1)) * 100}%`, transform: `translateX(${hover > data.length / 2 ? "-105%" : "5%"})`, background: "var(--bg2)", border: "1px solid var(--bdr)", borderRadius: 8, padding: "6px 10px", fontSize:12, color: "var(--tx2)", pointerEvents: "none", whiteSpace: "nowrap" }}>
          <div style={{ fontWeight: 700, marginBottom: 2 }}>{hp.l}</div>
          <div>Visites : <b>{hp.v}</b></div>
          <div>Qualifiées : <b>{hp.e}</b></div>
        </div>
      )}
      <div style={{ display: "flex", gap: 14, fontSize:12, color: "var(--tx3)", marginTop: 6 }}>
        <span><span style={{ display: "inline-block", width: 14, height: 2, background: "#8B5CF6", verticalAlign: "middle", marginRight: 5 }} />Visites</span>
        <span><span style={{ display: "inline-block", width: 14, height: 0, borderTop: "2px dashed #34D399", verticalAlign: "middle", marginRight: 5 }} />Visites qualifiées</span>
      </div>
    </div>
  );
}

const BLOCK_NAMES = {
  galerie: "Galerie", probleme: "Problème", demarche: "Démarche", decisions: "Décisions",
  resultats: "Résultats", apprentissages: "Ce que j'en retiens", fin: "Fin (CV, contact)",
};
// Lecture bloc par bloc : part des ouvertures où chaque bloc est resté 1,5 s à l'écran
function BlockMatrix({ rows, projName }) {
  if (!rows?.length) return (
    <div style={{ ...help, marginTop: 14, marginBottom: 0 }}>La lecture bloc par bloc s'affichera dès les prochaines ouvertures d'études de cas (mesure ajoutée en décembre 2026).</div>
  );
  const cols = Object.keys(BLOCK_NAMES).filter((b) => rows.some((r) => r.blocks?.[b] !== undefined));
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ ...h3, fontSize: 12 }}>Jusqu'où on lit chaque étude de cas</div>
      <div style={help}>Part des ouvertures où chaque bloc est resté au moins 1,5 s à l'écran. Une chute avant « Résultats » veut dire que l'impact de ton travail n'est pas vu.</div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: 3 }}>
          <thead><tr><th style={{ ...th, borderBottom: "none" }}>Étude de cas</th>{cols.map((c) => <th key={c} style={{ ...th, borderBottom: "none", textAlign: "center" }}>{BLOCK_NAMES[c]}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td style={{ ...td, borderBottom: "none", fontWeight: 600 }}>{projName(r.id)} <span style={{ color: "var(--tx3)", fontWeight: 400 }}>({r.tracked})</span></td>
                {cols.map((c) => {
                  const v = r.blocks?.[c];
                  return (
                    <td key={c} title={v === undefined ? "Bloc absent ou jamais vu" : `${BLOCK_NAMES[c]} : ${v} %`}
                      style={{ ...td, borderBottom: "none", textAlign: "center", borderRadius: 4, fontWeight: 600,
                        color: v === undefined ? "var(--tx3)" : "var(--tx1, #F0EDFF)",
                        background: v === undefined ? "rgba(255,255,255,.03)" : `rgba(124,58,237,${0.12 + 0.6 * (v / 100)})` }}>
                      {v === undefined ? "–" : `${Math.round(v)} %`}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Heatmap({ heat }) {
  const max = Math.max(1, ...heat.flat());
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ display: "grid", gridTemplateColumns: "32px repeat(24, minmax(14px, 1fr))", gap: 2, minWidth: 420 }}>
        <span />
        {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ fontSize:12, color: "var(--tx3)", textAlign: "center" }}>{h % 3 === 0 ? `${h}h` : ""}</span>)}
        {heat.map((row, d) => [
          <span key={`d${d}`} style={{ fontSize:12, color: "var(--tx3)", alignSelf: "center" }}>{DAYS[d]}</span>,
          ...row.map((v, h) => (
            <span key={`${d}-${h}`} title={`${DAYS[d]} ${h}h–${h + 1}h : ${v} visite${v > 1 ? "s" : ""}`}
              style={{ height: 16, borderRadius: 3, background: v ? `rgba(139,92,246,${0.15 + 0.85 * (v / max)})` : "rgba(255,255,255,.035)" }} />
          )),
        ])}
      </div>
    </div>
  );
}

// ── Lecture automatique : ce que disent les données, du point de vue d'un portfolio ──
// Chaque constat est rangé par question (études de cas, candidatures, canaux, site)
// et finit par une action concrète.
const THEMES = {
  cases: "Tes études de cas",
  apps: "Tes candidatures",
  channels: "D'où viennent les recruteurs",
  site: "Le parcours sur le site",
  sample: "Fiabilité",
};
function buildInsights(d, projName) {
  const k = d.kpis, p = d.prevKpis, out = [];
  const n = k.visitors;
  const add = (theme, lvl, t) => out.push({ theme, lvl, t });

  if (n < MIN_SAMPLE) add("sample", "ok", `Seulement ${n} visite${n > 1 ? "s" : ""} sur la période : les pourcentages changent beaucoup d'une visite à l'autre. Lis plutôt les visites qualifiées une par une, ou élargis la période.`);

  // ── Études de cas ──
  const pr = d.projects.filter((x) => x.opens >= 4 && x.id !== "ia");
  if (pr.length >= 2) {
    const conv = [...pr].sort((a, b) => (b.thenCvRate + 2 * b.thenContactRate) - (a.thenCvRate + 2 * a.thenContactRate))[0];
    const most = pr[0];
    if (conv.thenCvRate + conv.thenContactRate > 0) {
      add("cases", "good", `${projName(conv.id)} est l'étude de cas qui déclenche le plus d'actions : ${fmtPct(conv.thenCvRate)} des lecteurs ouvrent ensuite ton CV, ${fmtPct(conv.thenContactRate)} te contactent.${conv.id !== most.id ? ` Elle n'est pourtant que ${pr.indexOf(conv) + 1}e en ouvertures, derrière ${projName(most.id)} : place-la plus haut dans la grille.` : " C'est aussi la plus ouverte : garde-la en tête."}`);
    }
  } else if (pr.length === 1) {
    add("cases", "good", `${projName(pr[0].id)} concentre l'essentiel des ouvertures (${pr[0].opens}). Les autres études de cas ne sont presque pas ouvertes : vérifie leur titre et leur visuel dans la grille.`);
  }
  const lateResults = pr.filter((x) => x.tracked >= 4 && x.blocks.resultats !== undefined && x.blocks.resultats < 45)
    .sort((a, b) => a.blocks.resultats - b.blocks.resultats)[0];
  if (lateResults) {
    add("cases", "bad", `Sur ${projName(lateResults.id)}, seulement ${fmtPct(lateResults.blocks.resultats)} des lecteurs arrivent jusqu'aux résultats. Un recruteur veut voir l'impact vite : annonce le chiffre clé dans le chapeau, avant la démarche.`);
  } else {
    const noRes = pr.find((x) => x.tracked >= 4 && x.blocks.resultats === undefined && x.blocks.probleme !== undefined);
    if (noRes) add("cases", "ok", `Personne n'a atteint un bloc « Résultats » sur ${projName(noRes.id)}. S'il n'en a pas, ajoute ce qui a changé après ta livraison, même sans chiffre.`);
  }
  const skim = pr.filter((x) => x.readRate < 30).sort((a, b) => b.opens - a.opens)[0];
  if (skim && skim.id !== lateResults?.id) add("cases", "bad", `${projName(skim.id)} est ouvert ${skim.opens} fois mais lu dans ${fmtPct(skim.readRate)} des cas (lecture médiane jusqu'à ${skim.medianScroll} % de la page, ${fmtDur(skim.medianActive)}). La carte promet sans doute autre chose que ce que la page montre en premier.`);
  if (k.readers >= 5 && k.multiReadRate >= 30) add("cases", "good", `${fmtPct(k.multiReadRate)} des lecteurs lisent au moins deux études de cas : ceux qui commencent creusent. Le lien « Projet suivant » en bas de page fait son travail.`);
  else if (k.readers >= 8 && k.multiReadRate < 15) add("cases", "ok", `Les lecteurs s'arrêtent presque tous à une seule étude de cas (${fmtPct(k.multiReadRate)} en lisent deux). Ce n'est pas un problème si la première est ta meilleure ; sinon, change l'ordre.`);

  // ── Candidatures (liens tracés) ──
  const apps = d.applications || [];
  const hot = apps.filter((a) => a.cv || a.contact || a.returned);
  if (hot.length) {
    const names = hot.slice(0, 3).map((a) => `${a.name}${a.cv ? " (CV ouvert)" : a.returned ? " (revenu)" : ""}`).join(", ");
    add("apps", "good", `Signal fort sur ${hot.length} candidature${hot.length > 1 ? "s" : ""} : ${names}. Quelqu'un évalue ton profil en ce moment : c'est le bon moment pour une relance courte.`);
  }
  const cold = apps.filter((a) => !a.opened.length && !a.cv);
  if (cold.length) add("apps", "ok", `${cold.map((a) => a.name).slice(0, 3).join(", ")} : le lien a été ouvert mais aucune étude de cas consultée. Dans le message de candidature, mets plutôt un lien direct vers le projet le plus proche de leur besoin.`);
  if (!apps.length && n >= 10) add("apps", "ok", "Aucune visite ne vient d'un lien de candidature tracé. Crée un lien par entreprise (outil plus bas) : tu sauras qui a regardé quoi, et quand relancer.");

  // ── Canaux ──
  const qual = d.sources.filter((x) => x.visitors >= 8 && x.name !== "Direct / inconnu").sort((a, b) => b.qualifiedRate - a.qualifiedRate);
  if (qual.length >= 2 && qual[0].qualifiedRate > 0) {
    const big = [...qual].sort((a, b) => b.visitors - a.visitors)[0];
    add("channels", "good", `${qual[0].name} amène les visites les plus sérieuses : ${fmtPct(qual[0].qualifiedRate)} lisent une étude de cas, ouvrent le CV ou te contactent${big.name !== qual[0].name ? `, contre ${fmtPct(big.qualifiedRate)} pour ${big.name} qui fait plus de volume` : ""}. C'est là que ton temps rapporte le plus.`);
  }
  const weak = d.sources.find((x) => x.visitors >= 10 && x.share >= 20 && x.qualifiedRate < 5);
  if (weak) add("channels", "bad", `${weak.name} représente ${fmtPct(weak.share)} des visites mais presque aucune ne va jusqu'à une étude de cas ou au CV. Le message qui renvoie vers ton site ne vise peut-être pas les bonnes personnes.`);
  const dir = d.sources.find((x) => x.name === "Direct / inconnu");
  if (dir && n >= 10 && dir.share >= 45) add("channels", "ok", `${fmtPct(dir.share)} des visites n'ont pas de provenance connue (appli LinkedIn, PDF, messageries). Mets des liens tracés dans ton CV, ton profil LinkedIn et chaque candidature.`);
  if (k.qualified >= 5 && k.qualifiedOfficeRate >= 55) add("channels", "good", `${fmtPct(k.qualifiedOfficeRate)} des visites qualifiées ont lieu en semaine aux heures de bureau : ce sont surtout des recruteurs et des managers, pas des curieux.`);

  // ── Parcours sur le site ──
  const f = d.funnel;
  const ADVICE = {
    projects: "On part avant d'atteindre la grille des projets : l'intro est peut-être trop longue, ou les projets trop bas.",
    open: "On voit la grille mais on ouvre peu d'études de cas : titre orienté résultat, visuel et chiffre clé sur chaque carte.",
    read: "Les études de cas sont ouvertes mais rarement lues : un résumé en tête (rôle, problème, résultat) aide les lecteurs pressés.",
    cv: "On lit tes projets sans ouvrir le CV : rends-le visible en fin d'étude de cas et dans le menu mobile.",
  };
  if (n >= 10) {
    let worst = null;
    // la dernière marche (CV → contact) est basse par nature : un recruteur rappelle souvent plus tard
    for (let i = 1; i < f.length - 1; i++) {
      if (f[i - 1].n < 5) break;
      const keep = f[i].n / f[i - 1].n;
      if (!worst || keep < worst.keep) worst = { keep, step: f[i], prevStep: f[i - 1] };
    }
    if (worst && worst.keep < 0.6) add("site", "bad", `Plus grosse perte : « ${worst.prevStep.label} » → « ${worst.step.label} », ${Math.round(worst.keep * 100)} % passent. ${ADVICE[worst.step.key] || ""}`);
  }
  if (k.medianTtfp >= 60) add("site", "bad", `Il faut en médiane ${fmtDur(k.medianTtfp)} avant d'ouvrir une première étude de cas. Un recruteur donne souvent moins d'une minute à un portfolio : rapproche les projets du haut de page.`);
  else if (k.medianTtfp > 0 && k.projectRate >= 20) add("site", "good", `Les visiteurs ouvrent leur première étude de cas en ${fmtDur(k.medianTtfp)} (médiane) : ton travail est vite trouvé.`);
  const mob = d.devices.find((x) => x.name === "Mobile"), desk = d.devices.find((x) => x.name === "Ordinateur");
  if (mob && desk && mob.visitors >= 8 && desk.visitors >= 8 && desk.qualifiedRate - mob.qualifiedRate >= 10)
    add("site", "bad", `Sur mobile, ${fmtPct(mob.qualifiedRate)} des visites sont qualifiées contre ${fmtPct(desk.qualifiedRate)} sur ordinateur, pour ${fmtPct(mob.share)} du trafic. Beaucoup de recruteurs ouvrent ton lien depuis l'appli LinkedIn : teste une étude de cas sur téléphone.`);
  if (k.formStarts >= 3 && k.forms / k.formStarts < 0.5)
    add("site", "bad", `${k.formStarts} visiteurs ont commencé le formulaire de contact, ${k.forms} l'ont envoyé. Trop de champs, ou une validation qui bloque ?`);
  if (k.qualifiedReturning >= 2) add("site", "good", `${k.qualifiedReturning} visiteurs qualifiés sont revenus. Un retour précède souvent un entretien ou un partage en interne.`);

  if (p.visitors >= 5 && p.qualified >= 3) {
    const dq = Math.round(((k.qualified - p.qualified) / p.qualified) * 100);
    if (Math.abs(dq) >= 25) add("sample", dq > 0 ? "good" : "bad", `Visites qualifiées ${dq > 0 ? "en hausse" : "en baisse"} de ${Math.abs(dq)} % (${p.qualified} → ${k.qualified}). ${dq > 0 ? "Repère quelle action (candidature, post) l'explique dans le suivi des candidatures et les canaux." : "Moins de candidatures envoyées, ou un lien qui ne tourne plus ?"}`);
  }
  return out;
}

// ── Générateur de liens tracés ───────────────────────────────────────────────
function LinkBuilder({ projects = [] }) {
  const PRESETS = [
    ["candidature", "email", "Candidature / e-mail"],
    ["linkedin", "profil", "Profil LinkedIn (section Coordonnées / Sélection)"],
    ["linkedin", "post", "Post LinkedIn"],
    ["linkedin", "message", "Message LinkedIn à un recruteur"],
    ["cv", "pdf", "Lien dans ton CV PDF"],
    ["wttj", "profil", "Welcome to the Jungle"],
    ["malt", "profil", "Malt"],
  ];
  const [i, setI] = useState(0);
  const [target, setTarget] = useState("");
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);
  const [src, med] = PRESETS[i];
  const slug = campaign.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const url = `https://www.thomas-leloup.fr/${target ? `projets/${target}` : ""}?utm_source=${src}&utm_medium=${med}${slug ? `&utm_campaign=${slug}` : ""}`;
  const input = { background: "var(--bg2)", border: "1px solid var(--bdr)", borderRadius: 6, color: "var(--tx2)", padding: "6px 8px", fontSize: 12, fontFamily: "var(--fb)" };
  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--bdr)" }}>
      <div style={{ ...h3, fontSize: 12 }}>Créer un lien tracé</div>
      <div style={help}>Le site enlève ces paramètres de l'adresse dès l'arrivée : le visiteur ne voit qu'un lien normal, et toi tu sais d'où il vient. Un lien par entreprise : elle apparaît dans le suivi des candidatures dès qu'on l'ouvre. Pointe vers l'étude de cas la plus proche de leur besoin plutôt que vers l'accueil.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <select value={i} onChange={(e) => setI(Number(e.target.value))} style={input} aria-label="Où sera placé le lien">
          {PRESETS.map((p, j) => <option key={j} value={j}>{p[2]}</option>)}
        </select>
        <select value={target} onChange={(e) => setTarget(e.target.value)} style={input} aria-label="Page d'arrivée">
          <option value="">Vers l'accueil</option>
          {projects.filter((p) => p.id && p.id !== "ia").map((p) => <option key={p.id} value={p.id}>Vers {p.title}</option>)}
        </select>
        <input value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="Entreprise ou annonce (ex. mutuelle-ouest)" style={{ ...input, flex: 1, minWidth: 160 }} aria-label="Campagne" />
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <code style={{ ...input, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "monospace", fontSize:12 }}>{url}</code>
        <button type="button" className="btn-sec" style={{ padding: "6px 12px", fontSize: 12 }}
          onClick={() => { navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }); }}>
          {copied ? "Copié ✓" : "Copier"}
        </button>
      </div>
    </div>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export default function Dashboard({ token, projects = [], demo: forceDemo = false }) {
  const [demo, setDemo] = useState(forceDemo);
  const [period, setPeriod] = useState("month");
  const [env, setEnv] = useState("production");
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [ignored, setIgn] = useState(true);
  const [onlyQualified, setOnlyQualified] = useState(true);

  // Le navigateur est marqué « non compté » à la connexion au back-office (AdminPage)
  useEffect(() => { setIgn(isIgnored()); }, []);

  useEffect(() => {
    // Mode démo : données fictives générées dans le navigateur, rien n'est lu ni écrit en base
    if (demo) { setError(false); setData(generateDemo(period)); setLoading(false); return; }
    if (!token) return;
    setLoading(true); setError(false);
    fetch(`/api/analytics?period=${period}${env === "all" ? "&env=all" : ""}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  }, [token, period, env, tick, demo]);

  // Avis visiteurs (modale bas de page) — indépendant de la période
  const [fb, setFb] = useState(null);
  useEffect(() => {
    if (demo) { setFb(DEMO_FEEDBACK); return; }
    if (!token) return;
    fetch("/api/feedback", { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json()).then(setFb).catch(() => {});
  }, [token, tick, demo]);
  const delFb = async (id) => {
    if (!demo) try { await fetch(`/api/feedback?id=${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }); } catch {}
    setFb((f) => (f ? { ...f, items: f.items.filter((x) => x.id !== id), total: f.total - 1 } : f));
  };

  const titles = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p.title])), [projects]);
  const projName = (id) => titles[id] || (id === "ia" ? "Carte IA" : id);
  const insights = useMemo(() => (data?.kpis ? buildInsights(data, projName) : []), [data, titles]); // eslint-disable-line react-hooks/exhaustive-deps

  const timeAgo = (ts) => {
    const d = Date.now() - new Date(ts).getTime();
    if (d < 60000) return "à l'instant";
    if (d < 3600000) return `il y a ${Math.floor(d / 60000)} min`;
    if (d < 86400000) return `il y a ${Math.floor(d / 3600000)} h`;
    return new Date(ts).toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  };
  const btn = (on) => ({
    padding: "5px 12px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", border: "1px solid",
    borderColor: on ? "var(--acc)" : "var(--bdr)", background: on ? "var(--accd)" : "transparent", color: on ? "var(--brand-300)" : "var(--tx2)", fontFamily: "var(--fb)",
  });

  const k = data?.kpis || {};
  const p = data?.prevKpis || {};
  const q = data?.quality || {};
  const noData = !data || !k.visitors;
  const fmtKey = (key) => {
    if (period === "day") return key.slice(-3);
    if (period === "year") { const [y, m] = key.split("-"); return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("fr-FR", { month: "short" }); }
    const [, m, dd] = key.split("-"); return `${dd}/${m}`;
  };
  const chart = (data?.series || []).map((b) => ({ v: b.visitors, e: b.qualified ?? 0, l: fmtKey(b.key) }));
  const journeys = (data?.journeys || []).filter((j) => !onlyQualified || j.qualified).slice(0, 40);

  return (
    <div>
      {/* En-tête */}
      <div className="ahd" style={{ marginBottom: 14, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div className="atit">Dashboard</div>
          <div className="asub">Ce que les recruteurs font sur ton portfolio · mesure anonyme · {PERIOD_CFG[period].sub} · heure de Paris</div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          {Object.keys(PERIOD_CFG).map((x) => <button key={x} style={btn(period === x)} onClick={() => setPeriod(x)}>{PERIOD_CFG[x].label}</button>)}
          <button style={btn(env === "all")} onClick={() => setEnv((e) => (e === "all" ? "production" : "all"))} title="Inclure les visites des previews Vercel et du local">
            {env === "all" ? "Prod + tests" : "Prod seule"}
          </button>
          {!forceDemo && (
            <button style={btn(demo)} onClick={() => setDemo((d) => !d)} title="Afficher un jeu de données fictif pour voir le rendu">
              {demo ? "Quitter la démo" : "Données fictives"}
            </button>
          )}
          <button onClick={() => setTick((t) => t + 1)} aria-label="Rafraîchir" style={{ ...btn(false), padding: "5px 11px" }}>↻</button>
        </div>
      </div>

      {demo && (
        <div role="status" style={{ ...card, marginBottom: 12, padding: "12px 16px", borderColor: "#FBBF24", background: "rgba(251,191,36,.08)", fontSize: 12.5, color: "var(--tx2)", lineHeight: 1.55 }}>
          <b style={{ color: "#FBBF24" }}>Données fictives</b> : ces chiffres sont inventés pour montrer le rendu du dashboard. Ils sont générés dans ton navigateur, rien n'est lu ni écrit dans la base.
        </div>
      )}

      {/* Fiabilité de la donnée */}
      <div style={{ ...card, padding: "12px 16px", marginBottom: 16, display: "flex", gap: 18, flexWrap: "wrap", fontSize:12, color: "var(--tx3)", lineHeight: 1.5 }}>
        <span>🛡️ <b style={{ color: "var(--tx2)" }}>Données filtrées</b> : {q.bots ?? 0} robot{q.bots > 1 ? "s" : ""} écarté{q.bots > 1 ? "s" : ""}{env === "production" ? `, ${q.non_prod ?? 0} visite${q.non_prod > 1 ? "s" : ""} de test (preview/local) exclue${q.non_prod > 1 ? "s" : ""}` : ""}.</span>
        {!demo && <span>{ignored ? "🙈 Tes visites depuis ce navigateur ne sont pas comptées." : "⚠️ Ce navigateur est compté."}{" "}
          <button type="button" onClick={() => { setIgnored(!ignored); setIgn(!ignored); }} style={{ background: "none", border: "none", color:"var(--brand-300)", cursor: "pointer", padding: 0, fontSize:12, textDecoration: "underline" }}>
            {ignored ? "Le compter à nouveau" : "Ne plus le compter"}
          </button>
          {" "}Connecte-toi une fois au back-office sur ton téléphone pour l'exclure aussi.
        </span>}
        {q.since && <span>📅 Nouvelle mesure active depuis le {new Date(q.since).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.{q.legacy_sessions ? ` ${q.legacy_sessions} visite${q.legacy_sessions > 1 ? "s" : ""} de l'ancienne mesure (non comparable) ne sont pas mélangées.` : ""}</span>}
      </div>

      {loading ? (
        <div style={{ padding: 60, textAlign: "center", color: "var(--tx3)" }}>Chargement…</div>
      ) : error ? (
        <div style={{ ...card, padding: 32, textAlign: "center", color: "var(--tx3)", fontSize: 13 }}>Impossible de charger les statistiques. Reconnecte-toi si ta session a expiré, puis réessaie.</div>
      ) : noData ? (
        <div style={{ ...card, padding: 48, textAlign: "center" }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📊</div>
          <div style={{ fontFamily: "var(--fd)", fontSize: 15, fontWeight: 700, marginBottom: 8 }}>Aucune visite sur cette période</div>
          <div style={{ color: "var(--tx3)", fontSize: 13 }}>Les visites apparaissent ici quelques secondes après leur passage. Essaie une période plus longue.</div>
        </div>
      ) : (<>
        {/* Ce que disent tes données */}
        {insights.length > 0 && (
          <div style={{ ...card, marginBottom: 16 }}>
            <div style={h3}>Ce que disent tes données</div>
            <div style={help}>Lecture automatique, rangée par question qu'un candidat se pose. Ce sont des pistes à vérifier, pas des verdicts.</div>
            {Object.keys(THEMES).filter((t) => insights.some((x) => x.theme === t)).map((t) => (
              <div key={t} style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tx2)", margin: "8px 0 2px" }}>{THEMES[t]}</div>
                {insights.filter((x) => x.theme === t).map((it, i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "6px 0", borderTop: i ? "1px solid rgba(255,255,255,.04)" : "none" }}>
                    <span style={{ flexShrink: 0, marginTop: 1 }}><Badge level={it.lvl} /></span>
                    <span style={{ fontSize: 12.5, color: "var(--tx2)", lineHeight: 1.55 }}>{it.t}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* KPI portfolio */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(max(150px, calc((100% - 36px) / 4)),1fr))", gap: 12, marginBottom: 12 }}>
          <Kpi label="Visites qualifiées" value={k.qualified} delta={<Delta cur={k.qualified} prev={p.qualified} />}
            bench={<Badge level={levelOf("qualifiedRate", k.qualifiedRate)} />} sub={`${fmtPct(k.qualifiedRate)} des ${k.visitors} visites · ${k.qualifiedPro} via LinkedIn, emploi ou candidature`}
            info="Visite où la personne a lu une étude de cas, ouvert ton CV ou pris contact. C'est le comportement d'un recruteur ou d'un manager qui évalue ton profil, par opposition à un passage rapide. Repère indicatif : 10 % correct, 20 % bon." />
          <Kpi label="Études de cas lues" value={k.caseReads} delta={<Delta cur={k.caseReads} prev={p.caseReads} />}
            bench={<Badge level={levelOf("readerRate", k.readerRate)} />} sub={`par ${k.readers} visite${k.readers > 1 ? "s" : ""} · ${fmtPct(k.readRate)} des ouvertures`}
            info="Une étude de cas est lue quand le visiteur atteint le bloc Résultats ou la fin, ou 75 % de la page, ou 60 s de lecture active. Une même visite peut en lire plusieurs. Le badge porte sur la part des visites qui lisent au moins une étude de cas (12 % correct, 25 % bon)." />
          <Kpi label="CV ouverts" value={k.cvVisits} delta={<Delta cur={k.cvVisits} prev={p.cvVisits} />}
            bench={<Badge level={levelOf("cvRate", k.cvRate)} />} sub={`${fmtPct(k.cvRate)} des visites`}
            info="Visites qui ouvrent ton CV, quel que soit le bouton (menu, parcours, fin d'étude de cas, panneau Mission). Compté une fois par visite. C'est le signe le plus direct qu'on étudie ta candidature." />
          <Kpi label="Prises de contact" value={k.contactVisits} delta={<Delta cur={k.contactVisits} prev={p.contactVisits} />}
            bench={<Badge level={levelOf("contactRate", k.contactRate)} />} sub={`${k.forms} formulaire${k.forms > 1 ? "s" : ""} · ${k.linkedinVisits} LinkedIn · ${k.emailVisits} e-mail`}
            info="Visites avec un formulaire envoyé, un clic vers ton LinkedIn ou un clic / copie de ton e-mail. Beaucoup de recruteurs écrivent plus tard sur LinkedIn : ce chiffre sous-estime l'effet réel." />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(max(150px, calc((100% - 36px) / 4)),1fr))", gap: 12, marginBottom: 16 }}>
          <Kpi label="Délai avant un projet" value={k.medianTtfp ? fmtDur(k.medianTtfp) : "–"} delta={<Delta cur={k.medianTtfp} prev={p.medianTtfp || null} invert />}
            bench={k.medianTtfp ? <Badge level={k.medianTtfp <= 30 ? "good" : k.medianTtfp <= 60 ? "ok" : "bad"} /> : null} sub="médiane, de l'arrivée à la 1re étude de cas"
            info="Temps entre l'arrivée sur le site et l'ouverture de la première étude de cas, pour les visites qui en ouvrent une. Plus c'est court, plus ton travail est facile à trouver. Repère indicatif : 30 s bon, 60 s correct." />
          <Kpi label="Atteignent les résultats" value={k.blockTracked ? fmtPct(k.resultsReach) : "–"} delta={<Delta cur={k.resultsReach} prev={p.blockTracked ? p.resultsReach : null} isRate />}
            bench={k.blockTracked ? <Badge level={levelOf("resultsReach", k.resultsReach)} /> : null} sub="des études de cas ouvertes"
            info="Part des études de cas ouvertes où le bloc « Les résultats » est resté au moins 1,5 s à l'écran. C'est là que se trouvent tes chiffres (-35 %, 4,6/5…) : s'ils sont peu vus, l'impact de ton travail passe inaperçu." />
          <Kpi label="Lisent 2 projets ou plus" value={k.readers ? fmtPct(k.multiReadRate) : "–"} delta={<Delta cur={k.multiReadRate} prev={p.readers ? p.multiReadRate : null} isRate />}
            sub="parmi les visites qui lisent"
            info="Parmi les visites qui lisent au moins une étude de cas, part qui en lit une deuxième. Un recruteur qui compare plusieurs projets se fait une idée de ta façon de travailler, pas d'un seul livrable." />
          <Kpi label="Qualifiés revenus" value={k.qualifiedReturning} delta={<Delta cur={k.qualifiedReturning} prev={p.qualifiedReturning} />}
            sub={`${k.returning} visiteur${k.returning > 1 ? "s" : ""} revenu${k.returning > 1 ? "s" : ""} en tout`}
            info="Visites qualifiées d'une personne déjà venue (moins de 13 mois), reconnue par une simple date dans son navigateur, sans identifiant. Un retour précède souvent un entretien ou un partage en interne." />
        </div>

        {/* Entonnoir + évolution */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>De la visite au contact</div>
            <div style={help}>Chaque étape en nombre de visites. La flèche indique la part qui passe à l'étape suivante : la plus faible est le point à corriger en premier.</div>
            {data.funnel.map((f, i) => {
              const base = data.funnel[0].n || 1;
              const prevN = i ? data.funnel[i - 1].n : null;
              const pass = prevN ? Math.round((f.n / prevN) * 100) : null;
              return (
                <div key={f.key} style={{ marginBottom: 8 }}>
                  {i > 0 && <div style={{ fontSize:12, color: pass !== null && pass < 50 && f.key !== "contact" ? "#f87171" : "var(--tx3)", margin: "0 0 3px 2px" }}>↓ {pass ?? 0} % passent</div>}
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span style={{ fontSize: 12, color: "var(--tx2)" }}>{f.label}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: "var(--tx2)" }}>{f.n} <span style={{ color: "var(--tx3)", fontWeight: 400 }}>· {fmtPct(Math.round((f.n / base) * 1000) / 10)}</span></span>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: "rgba(255,255,255,.05)" }}>
                    <div style={{ height: "100%", borderRadius: 4, background: "var(--acc)", opacity: 1 - i * 0.08, width: `${Math.max(1.5, (f.n / base) * 100)}%`, transition: "width .6s ease" }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div style={card}>
            <div style={h3}>Visites et visites qualifiées <span style={{ fontSize:12, color: "var(--tx3)", fontWeight: 400, marginLeft: 6 }}>par {PERIOD_CFG[period].unit}</span></div>
            <div style={help}>Un pic de visites qualifiées suit souvent une candidature, un post ou une relance : note tes actions pour relier cause et effet.</div>
            <AreaChart data={chart} />
          </div>
        </div>

        {/* Études de cas */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Études de cas : lues, et convaincantes ?</div>
          <div style={help}>« Lue » = résultats ou fin atteints, 75 % de la page ou 60 s actives. « Puis CV » et « Puis contact » = part des visites qui passent à l'action après ce projet : c'est le projet qui convainc. « Arrivés direct » = lien partagé vers ce projet (candidature, message).</div>
          {data.projects.length === 0 ? <div style={{ color: "var(--tx3)", fontSize: 12 }}>Aucune étude de cas ouverte sur la période</div> : (<>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr>
                  <th style={th}>Étude de cas</th><th style={th}>Ouvertures</th><th style={th}>Lue</th><th style={th}>Temps médian</th>
                  <th style={th}>Galerie</th><th style={th}>Puis CV</th><th style={th}>Puis contact</th><th style={th}>Projet suivant</th><th style={th}>Arrivés direct</th>
                </tr></thead>
                <tbody>
                  {data.projects.map((r) => (
                    <tr key={r.id}>
                      <td style={{ ...td, fontWeight: 600, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{projName(r.id)}</td>
                      <td style={td}>{r.opens} <span style={{ color: "var(--tx3)" }}>({fmtPct(r.share)})</span></td>
                      <td style={td}><span style={{ color: r.readRate >= 50 ? "#06D6A0" : r.readRate < 30 ? "#f87171" : "var(--tx2)" }}>{fmtPct(r.readRate)}</span></td>
                      <td style={td}>{fmtDur(r.medianActive)}</td>
                      <td style={td}>{fmtPct(r.galleryRate ?? 0)}</td>
                      <td style={td}>{fmtPct(r.thenCvRate)}</td><td style={td}>{fmtPct(r.thenContactRate ?? 0)}</td>
                      <td style={td}>{fmtPct(r.nextRate ?? 0)}</td><td style={td}>{r.direct}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <BlockMatrix rows={data.projects.filter((r) => r.tracked > 0)} projName={projName} />
          </>)}
        </div>

        {/* Candidatures */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Suivi des candidatures</div>
          <div style={help}>Une ligne par lien tracé (une entreprise, une annonce). Tu vois si ta candidature a été ouverte, quand, ce qui a été lu, et si la personne est revenue : de quoi savoir quand relancer et quel projet mettre en avant à l'entretien.</div>
          {!(data.applications || []).length ? (
            <div style={{ color: "var(--tx3)", fontSize: 12 }}>Aucune visite par un lien de candidature sur la période. Crée un lien par entreprise ci-dessous et colle-le dans ton message.</div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={th}>Candidature</th><th style={th}>Visites</th><th style={th}>Dernière</th><th style={th}>Temps total</th><th style={th}>Études de cas</th><th style={th}>CV</th><th style={th}>Contact</th><th style={th}>Revenu</th></tr></thead>
                <tbody>
                  {data.applications.map((a) => (
                    <tr key={a.name}>
                      <td style={{ ...td, fontWeight: 600 }}>{a.name}<span style={{ color: "var(--tx3)", fontWeight: 400 }}> · {a.source}</span></td>
                      <td style={td}>{a.visits}</td>
                      <td style={td}>{timeAgo(a.last)}</td>
                      <td style={td}>{fmtDur(a.activeTotal)}</td>
                      <td style={{ ...td, whiteSpace: "normal", minWidth: 160 }}>
                        {a.opened.length ? a.opened.map((id) => <span key={id} style={{ marginRight: 8 }}>{projName(id)}{a.read.includes(id) ? <span style={{ color: "#06D6A0" }}> (lue)</span> : ""}</span>) : <span style={{ color: "var(--tx3)" }}>aucune</span>}
                      </td>
                      <td style={td}>{a.cv ? <span style={{ color: "#06D6A0" }}>✓ ouvert</span> : "–"}</td>
                      <td style={td}>{a.contact ? <span style={{ color: "#06D6A0" }}>✓</span> : "–"}</td>
                      <td style={td}>{a.returned ? <span style={{ color: "#06D6A0" }}>✓</span> : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <LinkBuilder projects={projects} />
        </div>

        {/* Provenance */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>D'où viennent les visites qualifiées</div>
          <div style={help}>Le volume ne suffit pas : compare par canal la part de visites qui lisent une étude de cas, ouvrent le CV ou te contactent. « Direct / inconnu » regroupe les liens tapés, les PDF et les applis qui masquent la provenance.</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead><tr><th style={th}>Canal</th><th style={th}>Visites</th><th style={th}>Qualifiées</th><th style={th}>Lisent un projet</th><th style={th}>CV</th><th style={th}>Contact</th></tr></thead>
              <tbody>
                {data.sources.slice(0, 10).map((s) => (
                  <tr key={s.name}>
                    <td style={{ ...td, fontWeight: 600, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</td>
                    <td style={td}>{s.visitors} <span style={{ color: "var(--tx3)" }}>({Math.round(s.share)} %)</span></td>
                    <td style={td}><b>{fmtPct(s.qualifiedRate ?? 0)}</b></td><td style={td}>{fmtPct(s.readRate ?? 0)}</td>
                    <td style={td}>{fmtPct(s.cvRate)}</td><td style={td}>{fmtPct(s.contactRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Visites */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={h3}>{onlyQualified ? "Visites qualifiées récentes" : "Visites récentes"}</div>
            <button type="button" style={btn(onlyQualified)} onClick={() => setOnlyQualified((v) => !v)} aria-pressed={onlyQualified}>Qualifiées seulement</button>
          </div>
          <div style={help}>Chaque ligne est une visite anonyme. 🔥 = signaux forts (lecture, CV, contact, retour, arrivée par LinkedIn ou une candidature) : très probablement un recruteur. Croise l'heure et la provenance avec tes candidatures en cours.</div>
          {journeys.length === 0 && <div style={{ color: "var(--tx3)", fontSize: 12 }}>Aucune visite qualifiée sur la période.</div>}
          {journeys.map((j, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderTop: i ? "1px solid rgba(255,255,255,.04)" : "none" }}>
              <span style={{ width: 22, flexShrink: 0, fontSize: 14 }} title={`Score d'intérêt : ${j.score}`}>{j.score >= 6 ? "🔥" : j.score >= 3 ? "👀" : "·"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, color: "var(--tx2)", lineHeight: 1.5 }}>
                  <b>{j.source || "Direct / inconnu"}</b>{j.campaign ? ` · ${j.campaign}` : ""} · {{ mobile: "mobile", desktop: "ordinateur", tablet: "tablette" }[j.device] || "?"}{j.country ? ` · ${j.country}` : ""}
                  {j.returning ? <span style={{ color: "#06D6A0" }}> · revenu{j.days !== null && j.days !== undefined ? ` (${j.days ? `${j.days} j après` : "le même jour"})` : ""}</span> : ""}
                </div>
                <div style={{ fontSize:12, color: "var(--tx3)", lineHeight: 1.5 }}>
                  {fmtDur(j.active)} actif
                  {j.projects.length ? ` · ${j.projects.map((id) => `${projName(id)}${(j.reads || []).includes(id) ? ((j.results || []).includes(id) ? " (lue, résultats vus)" : " (lue)") : " (survolée)"}`).join(", ")}` : " · aucune étude de cas"}
                  {j.cv ? " · 📄 CV" : ""}{j.form ? " · ✉️ formulaire" : ""}{j.linkedin ? " · LinkedIn" : ""}{j.email ? " · e-mail" : ""}
                </div>
              </div>
              <span style={{ fontSize:12, color: "var(--tx3)", flexShrink: 0 }}>{timeAgo(j.at)}</span>
            </div>
          ))}
        </div>

        {/* CV et contact */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>D'où on ouvre le CV</div>
            <div style={help}>Quel bouton sert vraiment. Un emplacement jamais utilisé peut être retiré.</div>
            <BarList rows={data.cvFrom.map((r) => ({ ...r, name: ZONE_NAMES[r.name] || SECTION_NAMES[r.name] || r.name }))} />
          </div>
          <div style={card}>
            <div style={h3}>Contact</div>
            <div style={help}>{k.contactAfterRead} prise{k.contactAfterRead > 1 ? "s" : ""} de contact sur {k.contactVisits} vien{k.contactAfterRead > 1 ? "nent" : "t"} de visites qui ont lu une étude de cas. Formulaire commencé puis abandonné = friction à corriger.</div>
            <BarList rows={[
              { name: "Formulaire commencé", n: k.formStarts },
              { name: "Formulaire envoyé", n: k.forms },
              { name: "Clic LinkedIn", n: k.linkedinVisits },
              { name: "Clic / copie e-mail", n: k.emailVisits },
            ]} />
          </div>
        </div>

        {/* Audience et technique : utile, mais secondaire pour un portfolio */}
        <details style={{ ...card, marginBottom: 16 }}>
          <summary style={{ ...h3, cursor: "pointer", marginBottom: 0 }}>Audience et technique <span style={{ fontSize: 12, color: "var(--tx3)", fontWeight: 400, fontFamily: "var(--fb)" }}>· {k.visitors} visites, {fmtPct(k.engagedRate)} engagées, {fmtDur(k.medianActiveEngaged)} de temps actif médian</span></summary>
          <div style={{ ...help, marginTop: 10 }}>Indicateurs d'un site web classique : ils expliquent le contexte (appareils, heures, défilement de l'accueil) mais ne disent pas à eux seuls si ton portfolio convainc.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginBottom: 12 }}>
            <div style={card}>
              <div style={h3}>Jusqu'où on descend sur l'accueil</div>
              <div style={help}>Part des {data.homeVisits} visites de l'accueil ayant regardé chaque section au moins 1 s.</div>
              <BarList rows={data.sections} valueKey="reach" max={100} label={(r) => SECTION_NAMES[r.id] || r.id} fmt={(v) => fmtPct(v)} />
            </div>
            <div style={card}>
              <div style={h3}>Profondeur de défilement de l'accueil</div>
              <div style={help}>Part des visites de l'accueil ayant atteint 25, 50, 75 et 100 % de la page.</div>
              <BarList rows={data.scrollDepth} valueKey="rate" max={100} label={(r) => `${r.depth} % de la page`} fmt={(v) => fmtPct(v)} />
              {data.mission.started > 0 && (
                <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--bdr)", fontSize: 12, color: "var(--tx2)", lineHeight: 1.6 }}>
                  🚀 <b>Mission</b> : {data.mission.started} visite{data.mission.started > 1 ? "s" : ""} ont validé au moins une étape, {data.mission.launched} ont fait décoller la fusée ({fmtPct(Math.round((data.mission.launched / k.visitors) * 1000) / 10)} des visites).
                </div>
              )}
            </div>
            <div style={card}>
              <div style={h3}>Appareils</div>
              <div style={help}>Avec la part de visites qualifiées de chacun.</div>
              <BarList rows={data.devices} valueKey="visitors" extra={(r) => <span style={{ color: "var(--tx3)", fontWeight: 400 }}> · {fmtPct(r.qualifiedRate ?? 0)} qualif.</span>} />
            </div>
            <div style={card}>
              <div style={h3}>Pages d'arrivée</div>
              <div style={help}>Un projet en page d'arrivée = lien partagé directement.</div>
              <BarList rows={data.landings.map((r) => ({ ...r, name: r.name.startsWith("Projet : ") ? `Projet : ${projName(r.name.slice(9))}` : r.name }))} valueKey="visitors" />
            </div>
            <div style={card}>
              <div style={h3}>Pays</div>
              <div style={help}>Déduit par l'hébergeur, l'adresse IP n'est jamais conservée.</div>
              <BarList rows={data.countries} valueKey="visitors" label={(r) => { try { return new Intl.DisplayNames(["fr"], { type: "region" }).of(r.name) || r.name; } catch { return r.name; } }} />
            </div>
            <div style={card}>
              <div style={h3}>Navigateurs</div>
              <div style={help}>« App LinkedIn » = ouvert depuis l'appli mobile LinkedIn.</div>
              <BarList rows={data.browsers} valueKey="visitors" />
            </div>
            <div style={card}>
              <div style={h3}>Liens sortants</div>
              <div style={help}>Où partent les visiteurs depuis ton site.</div>
              <BarList rows={data.outbound.slice(0, 6).map((r) => ({ ...r, name: { linkedin: "LinkedIn", email: "E-mail", tel: "Téléphone" }[r.name] || r.name }))} />
            </div>
          </div>
          <div style={card}>
            <div style={h3}>Quand vient-on sur ton site ?</div>
            <div style={help}>{fmtPct(data.officeShare)} des visites en semaine entre 9 h et 19 h. Utile pour choisir l'heure de tes posts et relances.</div>
            <Heatmap heat={data.heat} />
          </div>
        </details>
      </>)}

      {/* Avis visiteurs du PORTFOLIO (modale bas de page) — distinct des Témoignages */}
      <div style={{ ...card, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
          <div style={h3}>
            <i className="bx bxs-star" style={{ color: "#F5B301", marginRight: 6 }} />Avis visiteurs du portfolio
            {fb && fb.total > 0 && <span style={{ fontSize:12, color: "var(--tx3)", fontWeight: 400, marginLeft: 8 }}>{fb.total} avis anonyme{fb.total > 1 ? "s" : ""}</span>}
          </div>
          {fb && fb.total > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 14, fontWeight: 800, color: "#F5B301" }}>
              <i className="bx bxs-star" />{fb.average}<span style={{ color: "var(--tx3)", fontWeight: 400, fontSize:12 }}>/ 5</span>
            </div>
          )}
        </div>
        <div style={help}>Notes laissées via la petite modale en bas du site (anonymes). Rien à voir avec l'onglet Témoignages, qui regroupe les recommandations de tes collègues et clients.</div>
        {(!fb || fb.total === 0) && <div style={{ color: "var(--tx3)", fontSize: 12, padding: "6px 0" }}>Aucun avis pour l'instant.</div>}
        {fb && fb.items.map((it) => (
          <div key={it.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,.04)" }}>
            <div style={{ display: "flex", gap: 1, color: "#F5B301", fontSize: 13, flexShrink: 0, marginTop: 2 }}>
              {[1, 2, 3, 4, 5].map((n) => <i key={n} className={`bx ${it.rating >= n ? "bxs-star" : "bx-star"}`} style={it.rating >= n ? undefined : { color: "var(--tx3)" }} />)}
            </div>
            <div style={{ flex: 1, fontSize: 12.5, color: it.message ? "var(--tx2)" : "var(--tx3)", lineHeight: 1.55, fontStyle: it.message ? "normal" : "italic" }}>{it.message || "Note sans commentaire"}</div>
            <span style={{ fontSize:12, color: "var(--tx3)", flexShrink: 0 }}>{timeAgo(it.created_at)}</span>
            <button onClick={() => delFb(it.id)} title="Supprimer cet avis" style={{ background: "none", border: "none", color: "var(--tx3)", cursor: "pointer", fontSize: 15, padding: 2 }}><i className="bx bx-trash" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
