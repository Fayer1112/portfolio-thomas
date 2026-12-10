import { useState, useEffect, useMemo } from "react";
import { isIgnored, setIgnored } from "../analytics/tracker";
import { generateDemo, DEMO_FEEDBACK } from "../../lib/analytics-demo";

/*
  Dashboard du back-office : mesure d'audience maison (exemptée CNIL), lue du point
  de vue d'un portfolio. Règle : chaque chiffre affiché est mesuré. Aucune déduction
  sur l'identité des visiteurs, aucun repère inventé. Les suggestions sont présentées
  comme des pistes, séparées des faits.
*/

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

const TABS = [
  { id: "overview", ico: "✨", label: "Vue d'ensemble" },
  { id: "cases", ico: "📖", label: "Études de cas" },
  { id: "sources", ico: "🧭", label: "Provenance" },
  { id: "visits", ico: "👣", label: "Visites" },
  { id: "audience", ico: "🖥️", label: "Audience" },
];

// ── Petits composants ────────────────────────────────────────────────────────
function Kpi({ label, value, sub, delta, info, accent }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ ...card, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 6, borderColor: accent ? "rgba(124,58,237,.45)" : "var(--bdr)", background: accent ? "linear-gradient(180deg, rgba(124,58,237,.10), var(--bg3) 70%)" : "var(--bg3)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "var(--tx2)" }}>{label}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Définition : ${label}`}
          style={{ background: "none", border: "1px solid var(--bdr)", borderRadius: "50%", width: 20, height: 20, fontSize: 12, color: "var(--tx3)", cursor: "pointer", lineHeight: 1, padding: 0, flexShrink: 0 }}>?</button>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap" }}>
        <span style={{ fontFamily: "var(--fd)", fontSize: 30, fontWeight: 800, color: "var(--tx1, #F0EDFF)", letterSpacing: "-1px", lineHeight: 1 }}>{value}</span>
        {delta}
      </div>
      {sub && <span style={{ fontSize: 12, color: "var(--tx3)", lineHeight: 1.45 }}>{sub}</span>}
      {open && <div style={{ fontSize: 12, color: "var(--tx2)", lineHeight: 1.55, borderTop: "1px solid var(--bdr)", paddingTop: 8, marginTop: 2 }}>{info}</div>}
    </div>
  );
}

// Temps fort : un fait mesuré, mis en avant
function Highlight({ ico, label, value, sub }) {
  return (
    <div style={{ ...card, padding: "14px 16px", display: "flex", gap: 12, alignItems: "center" }}>
      <span aria-hidden="true" style={{ fontSize: 22, width: 40, height: 40, borderRadius: 10, background: "var(--accd)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{ico}</span>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 12, color: "var(--tx3)" }}>{label}</div>
        <div style={{ fontFamily: "var(--fd)", fontSize: 16, fontWeight: 700, color: "var(--tx1, #F0EDFF)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{value}</div>
        {sub && <div style={{ fontSize: 12, color: "var(--tx3)" }}>{sub}</div>}
      </div>
    </div>
  );
}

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
      <div style={help}>Part des ouvertures où chaque bloc est resté au moins 1,5 s à l'écran. Les cases vides correspondent à un bloc absent de la page ou jamais vu.</div>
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

const DAY_FULL = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
// Jours × heures : une case = un créneau d'une heure, plus elle est foncée, plus il y a eu de visites
function Heatmap({ heat, unit = "visite" }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...heat.flat());
  const dayTot = heat.map((r) => r.reduce((a, b) => a + b, 0));
  const hourTot = Array.from({ length: 24 }, (_, h) => heat.reduce((a, r) => a + r[h], 0));
  const maxDay = Math.max(1, ...dayTot), maxHour = Math.max(1, ...hourTot);
  const fill = (v) => (v ? `rgba(139,92,246,${0.16 + 0.84 * (v / max)})` : "rgba(255,255,255,.04)");
  const plural = (n) => `${n} ${unit}${n > 1 ? "s" : ""}`;
  return (
    <div style={{ overflowX: "auto" }}>
      <div style={{ minWidth: 640 }}>
        <div style={{ display: "grid", gridTemplateColumns: "40px repeat(24, minmax(18px, 1fr)) 64px", gap: 3, alignItems: "center" }}>
          <span />
          {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ fontSize: 12, color: "var(--tx3)", textAlign: "center" }}>{h % 3 === 0 ? `${h}h` : ""}</span>)}
          <span style={{ fontSize: 12, color: "var(--tx3)", textAlign: "right" }}>Total</span>
          {heat.map((row, d) => [
            <span key={`d${d}`} style={{ fontSize: 12, color: "var(--tx2)", fontWeight: 600 }}>{DAYS[d]}</span>,
            ...row.map((v, h) => {
              const on = hover && hover.d === d && hover.h === h;
              return (
                <span key={`${d}-${h}`} role="img" aria-label={`${DAY_FULL[d]} ${h} h : ${plural(v)}`}
                  onMouseEnter={() => setHover({ d, h, v })} onMouseLeave={() => setHover(null)}
                  style={{ height: 22, borderRadius: 4, background: fill(v), outline: on ? "2px solid var(--brand-300)" : v === max && v > 0 ? "1px solid rgba(255,255,255,.6)" : "none", outlineOffset: 1, cursor: "default" }} />
              );
            }),
            <span key={`t${d}`} style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
              <span style={{ height: 6, borderRadius: 3, background: "var(--acc)", width: `${Math.max(4, (dayTot[d] / maxDay) * 28)}px` }} />
              <span style={{ fontSize: 12, color: "var(--tx2)", fontWeight: 600, minWidth: 22, textAlign: "right" }}>{dayTot[d]}</span>
            </span>,
          ])}
          <span style={{ fontSize: 12, color: "var(--tx3)" }}>Total</span>
          {hourTot.map((v, h) => (
            <span key={`h${h}`} title={`${h} h - ${h + 1} h : ${plural(v)}`} style={{ height: 28, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
              <span style={{ width: "70%", borderRadius: "3px 3px 0 0", background: v ? "var(--acc)" : "rgba(255,255,255,.04)", height: `${Math.max(2, (v / maxHour) * 28)}px` }} />
            </span>
          ))}
          <span />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10, gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: "var(--tx2)", minHeight: 18 }}>
            {hover ? <><b style={{ textTransform: "capitalize" }}>{DAY_FULL[hover.d]}</b>, {hover.h} h - {hover.h + 1} h : <b>{plural(hover.v)}</b></> : "Survole une case pour voir le détail."}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--tx3)" }}>
            0
            {[0, 0.25, 0.5, 0.75, 1].map((t) => <span key={t} style={{ width: 16, height: 12, borderRadius: 3, background: t ? `rgba(139,92,246,${0.16 + 0.84 * t})` : "rgba(255,255,255,.04)" }} />)}
            {max}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Ce que disent tes données : uniquement des faits mesurés ─────────────────
// Chaque constat est un chiffre de la période. La « piste » qui l'accompagne est
// une idée à tester, affichée à part pour ne jamais passer pour une mesure.
const THEMES = { cases: "Tes études de cas", channels: "Provenance", site: "Parcours sur le site", period: "Sur la période" };
function buildInsights(d, projName) {
  const k = d.kpis, p = d.prevKpis, out = [];
  const n = k.visitors;
  const add = (theme, ico, t, idea) => out.push({ theme, ico, t, idea });

  if (n < MIN_SAMPLE) add("period", "ℹ️", `${n} visite${n > 1 ? "s" : ""} sur la période : avec si peu de visites, un pourcentage peut changer beaucoup à chaque nouvelle visite.`, "Élargis la période ou regarde les visites une par une.");
  if (p.visitors >= 5) {
    const dq = p.qualified ? Math.round(((k.qualified - p.qualified) / p.qualified) * 100) : null;
    if (dq !== null && Math.abs(dq) >= 20) add("period", dq > 0 ? "📈" : "📉", `Visites qualifiées : ${p.qualified} sur la période précédente, ${k.qualified} sur celle-ci (${dq > 0 ? "+" : ""}${dq} %).`, "Compare avec tes candidatures et tes posts de ces dates.");
  }

  // Études de cas
  const pr = d.projects.filter((x) => x.opens >= 3 && x.id !== "ia");
  const mostRead = [...pr].sort((a, b) => b.reads - a.reads)[0];
  if (mostRead && mostRead.reads > 0)
    add("cases", "📖", `${projName(mostRead.id)} est l'étude de cas la plus lue : ${mostRead.reads} lecture${mostRead.reads > 1 ? "s" : ""} pour ${mostRead.opens} ouverture${mostRead.opens > 1 ? "s" : ""}. ${fmtPct(mostRead.thenCvRate)} des visites qui l'ont ouverte ont ensuite ouvert ton CV.`);
  const lowRes = pr.filter((x) => x.tracked >= 3 && x.blocks.resultats !== undefined).sort((a, b) => a.blocks.resultats - b.blocks.resultats)[0];
  if (lowRes && lowRes.blocks.resultats < 50)
    add("cases", "🧱", `${projName(lowRes.id)} : le bloc « Résultats » est vu dans ${fmtPct(lowRes.blocks.resultats)} des ouvertures (sur ${lowRes.tracked} mesurées).`, "Annoncer le chiffre clé plus haut dans la page.");
  const skim = pr.filter((x) => x.readRate < 30 && x.opens >= 4).sort((a, b) => b.opens - a.opens)[0];
  if (skim && skim.id !== lowRes?.id)
    add("cases", "👀", `${projName(skim.id)} : ouverte ${skim.opens} fois, lue dans ${fmtPct(skim.readRate)} des cas. Temps médian sur la page : ${fmtDur(skim.medianActive)}.`, "Vérifier que la carte annonce bien ce que montre la page.");
  if (k.readers >= 3) add("cases", "📚", `${k.readers} visite${k.readers > 1 ? "s ont" : " a"} lu au moins une étude de cas ; ${fmtPct(k.multiReadRate)} d'entre elles en ont lu deux ou plus.`);

  // Provenance
  const srcs = d.sources.filter((x) => x.name !== "Direct / inconnu" && x.qualifiedN > 0).sort((a, b) => b.qualifiedN - a.qualifiedN);
  if (srcs.length) add("channels", "🧭", `${srcs[0].name} amène le plus de visites qualifiées : ${srcs[0].qualifiedN} sur ${srcs[0].visitors} visites (${fmtPct(srcs[0].qualifiedRate)}).`);
  const dir = d.sources.find((x) => x.name === "Direct / inconnu");
  if (dir && n >= 10 && dir.share >= 40) add("channels", "❔", `${fmtPct(dir.share)} des visites arrivent sans provenance connue (le navigateur ne l'a pas transmise).`, "Utiliser des liens tracés dans ton CV, LinkedIn et tes messages.");

  // Parcours
  const f = d.funnel;
  if (n >= 10) {
    let worst = null;
    for (let i = 1; i < f.length - 1; i++) {
      if (f[i - 1].n < 5) break;
      const keep = f[i].n / f[i - 1].n;
      if (!worst || keep < worst.keep) worst = { keep, step: f[i], prevStep: f[i - 1] };
    }
    if (worst) add("site", "🚪", `Plus forte baisse du parcours : de « ${worst.prevStep.label} » (${worst.prevStep.n}) à « ${worst.step.label} » (${worst.step.n}), soit ${Math.round(worst.keep * 100)} % qui passent.`);
  }
  if (k.medianTtfp > 0) add("site", "⏱️", `Délai médian entre l'arrivée et l'ouverture d'une première étude de cas : ${fmtDur(k.medianTtfp)}.`);
  const mob = d.devices.find((x) => x.name === "Mobile"), desk = d.devices.find((x) => x.name === "Ordinateur");
  if (mob && desk && mob.visitors >= 5 && desk.visitors >= 5 && Math.abs(desk.qualifiedRate - mob.qualifiedRate) >= 10)
    add("site", "📱", `Visites qualifiées : ${fmtPct(mob.qualifiedRate)} sur mobile (${mob.visitors} visites), ${fmtPct(desk.qualifiedRate)} sur ordinateur (${desk.visitors} visites).`, mob.qualifiedRate < desk.qualifiedRate ? "Relire une étude de cas sur téléphone." : undefined);
  if (k.formStarts >= 2) add("site", "✉️", `Formulaire de contact : commencé ${k.formStarts} fois, envoyé ${k.forms} fois.`);
  if (k.qualifiedReturning >= 1) add("site", "🔁", `${k.qualifiedReturning} visite${k.qualifiedReturning > 1 ? "s" : ""} qualifiée${k.qualifiedReturning > 1 ? "s" : ""} d'une personne déjà venue sur le site.`);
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
      <div style={help}>Le site enlève ces paramètres de l'adresse dès l'arrivée : le visiteur ne voit qu'un lien normal, et toi tu sais d'où il vient. Un lien par entreprise : elle apparaît dans les campagnes et sur chaque visite. Pointe vers l'étude de cas la plus proche de leur besoin plutôt que vers l'accueil.</div>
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
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [ignored, setIgn] = useState(true);
  const [onlyQualified, setOnlyQualified] = useState(false);
  const [showAllVisits, setShowAllVisits] = useState(false);
  const [tab, setTab] = useState("overview");
  const [heatMode, setHeatMode] = useState("all");

  // Le navigateur est marqué « non compté » à la connexion au back-office (AdminPage)
  useEffect(() => { setIgn(isIgnored()); }, []);

  useEffect(() => {
    // Mode démo : données fictives générées dans le navigateur, rien n'est lu ni écrit en base
    if (demo) { setError(false); setData(generateDemo(period)); setLoading(false); return; }
    if (!token) return;
    setLoading(true); setError(false);
    fetch(`/api/analytics?period=${period}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  }, [token, period, tick, demo]);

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
  const allJourneys = (data?.journeys || []).filter((j) => !onlyQualified || j.qualified).slice(0, 40);
  const journeys = showAllVisits ? allJourneys : allJourneys.slice(0, 3);

  // Temps forts : faits mesurés, calculés à partir des données de la période
  const hl = useMemo(() => {
    if (!data?.heat) return {};
    const dayTot = data.heat.map((r) => r.reduce((a, b) => a + b, 0));
    const hourTot = Array.from({ length: 24 }, (_, h) => data.heat.reduce((a, r) => a + r[h], 0));
    const d = dayTot.indexOf(Math.max(...dayTot)), h = hourTot.indexOf(Math.max(...hourTot));
    const read = [...(data.projects || [])].filter((x) => x.reads > 0).sort((a, b) => b.reads - a.reads)[0];
    const src = [...(data.sources || [])].filter((x) => x.qualifiedN > 0).sort((a, b) => b.qualifiedN - a.qualifiedN)[0];
    const DN = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
    return {
      day: dayTot[d] ? { name: DN[d], n: dayTot[d] } : null,
      hour: hourTot[h] ? { h, n: hourTot[h] } : null,
      read, src,
    };
  }, [data]);

  return (
    <div>
      {/* En-tête */}
      <div className="ahd" style={{ marginBottom: 14, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div className="atit">Dashboard</div>
          <div className="asub">Ton portfolio en chiffres · mesure anonyme · {PERIOD_CFG[period].sub} · heure de Paris</div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          {Object.keys(PERIOD_CFG).map((x) => <button key={x} style={btn(period === x)} onClick={() => setPeriod(x)}>{PERIOD_CFG[x].label}</button>)}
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
        <span>🛡️ <b style={{ color: "var(--tx2)" }}>Données filtrées</b> : {q.bots ?? 0} robot{q.bots > 1 ? "s" : ""} écarté{q.bots > 1 ? "s" : ""}. Les aperçus de PR, le local et les navigateurs automatisés ne sont jamais enregistrés.</span>
        {!demo && <span>{ignored ? "🙈 Tes visites depuis ce navigateur ne sont pas comptées." : "⚠️ Ce navigateur est compté."}{" "}
          <button type="button" onClick={() => { setIgnored(!ignored); setIgn(!ignored); }} style={{ background: "none", border: "none", color:"var(--brand-300)", cursor: "pointer", padding: 0, fontSize:12, textDecoration: "underline" }}>
            {ignored ? "Le compter à nouveau" : "Ne plus le compter"}
          </button>
          {" "}Pour exclure un autre appareil : connecte-toi une fois au back-office dessus, ou ouvre thomas-leloup.fr/?notrack=1.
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
        {/* Onglets */}
        <div role="tablist" aria-label="Rubriques du dashboard" style={{ display: "flex", gap: 4, marginBottom: 16, borderBottom: "1px solid var(--bdr)", overflowX: "auto" }}>
          {TABS.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              style={{ background: "none", border: "none", borderBottom: `2px solid ${tab === t.id ? "var(--acc)" : "transparent"}`, color: tab === t.id ? "var(--tx1, #F0EDFF)" : "var(--tx2)",
                padding: "10px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "var(--fb)", whiteSpace: "nowrap", marginBottom: -1 }}>
              <span aria-hidden="true" style={{ marginRight: 6 }}>{t.ico}</span>{t.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (<>
        {/* KPI */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(max(160px, calc((100% - 48px) / 5)),1fr))", gap: 12, marginBottom: 12 }}>
          <Kpi accent label="Visites" value={k.visitors} delta={<Delta cur={k.visitors} prev={p.visitors} />}
            sub={`${String(k.pagesPerVisit).replace(".", ",")} page${k.pagesPerVisit > 1 ? "s" : ""} par visite · ${k.returning} déjà venu${k.returning > 1 ? "s" : ""}`}
            info="Toutes les visites humaines, même courtes. Une visite = une personne qui navigue sans pause de plus de 30 min. Robots, tes propres visites et les aperçus sont exclus. La flèche compare à la période précédente de même durée." />
          <Kpi label="Visites qualifiées" value={k.qualified} delta={<Delta cur={k.qualified} prev={p.qualified} />}
            sub={`${fmtPct(k.qualifiedRate)} des ${k.visitors} visites`}
            info="Visites où la personne a lu au moins une étude de cas, ouvert ton CV ou pris contact. La flèche compare à la période précédente de même durée." />
          <Kpi label="Études de cas lues" value={k.caseReads} delta={<Delta cur={k.caseReads} prev={p.caseReads} />}
            sub={`par ${k.readers} visite${k.readers > 1 ? "s" : ""} · ${fmtPct(k.readRate)} des ouvertures`}
            info="Une étude de cas est lue quand le visiteur voit le bloc Résultats ou la fin de page, atteint 75 % de la page, ou reste 60 s actif dessus. Une même visite peut en lire plusieurs." />
          <Kpi label="CV ouverts" value={k.cvVisits} delta={<Delta cur={k.cvVisits} prev={p.cvVisits} />}
            sub={`${fmtPct(k.cvRate)} des visites`}
            info="Visites qui ont ouvert ton CV, quel que soit le bouton (menu, parcours, fin d'étude de cas, panneau Mission). Comptées une fois par visite." />
          <Kpi label="Prises de contact" value={k.contactVisits} delta={<Delta cur={k.contactVisits} prev={p.contactVisits} />}
            sub={`${k.forms} formulaire${k.forms > 1 ? "s" : ""} · ${k.linkedinVisits} LinkedIn · ${k.emailVisits} e-mail`}
            info="Visites avec un formulaire envoyé, un clic vers ton LinkedIn ou un clic / copie de ton e-mail. Un message envoyé plus tard directement sur LinkedIn n'est pas mesurable ici." />
        </div>

        {/* Temps forts */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 160px),1fr))", gap: 12, marginBottom: 16 }}>
          {hl.day && <Highlight ico="📅" label="Jour le plus visité" value={hl.day.name} sub={`${hl.day.n} visite${hl.day.n > 1 ? "s" : ""}`} />}
          {hl.hour && <Highlight ico="⏰" label="Heure la plus visitée" value={`${hl.hour.h} h - ${hl.hour.h + 1} h`} sub={`${hl.hour.n} visite${hl.hour.n > 1 ? "s" : ""}`} />}
          {hl.read && <Highlight ico="📖" label="Étude de cas la plus lue" value={projName(hl.read.id)} sub={`${hl.read.reads} lecture${hl.read.reads > 1 ? "s" : ""}`} />}
          {hl.src && <Highlight ico="🧭" label="Canal le plus qualifié" value={hl.src.name} sub={`${hl.src.qualifiedN} visite${hl.src.qualifiedN > 1 ? "s" : ""} qualifiée${hl.src.qualifiedN > 1 ? "s" : ""}`} />}
          {k.maxActive > 0 && <Highlight ico="⏱️" label="Visite la plus longue" value={fmtDur(k.maxActive)} sub="de temps actif" />}
          {k.medianTtfp > 0 && <Highlight ico="🚀" label="Délai avant un projet" value={fmtDur(k.medianTtfp)} sub="médiane, depuis l'arrivée" />}
        </div>

        {/* Jours × heures */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={h3}>Quels jours, à quelle heure</div>
              <div style={help}>Nombre de {heatMode === "q" ? "visites qualifiées" : "visites"} par jour de la semaine et par heure (heure de Paris), sur la période.</div>
            </div>
            <div role="group" aria-label="Visites affichées" style={{ display: "flex", gap: 6 }}>
              <button type="button" style={btn(heatMode === "all")} aria-pressed={heatMode === "all"} onClick={() => setHeatMode("all")}>Toutes les visites</button>
              <button type="button" style={btn(heatMode === "q")} aria-pressed={heatMode === "q"} onClick={() => setHeatMode("q")}>Qualifiées</button>
            </div>
          </div>
          <Heatmap heat={heatMode === "q" && data.heatQ ? data.heatQ : data.heat} unit={heatMode === "q" ? "visite qualifiée" : "visite"} />
        </div>

        {/* Entonnoir + évolution */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>De la visite au contact</div>
            <div style={help}>Chaque étape en nombre de visites. La flèche indique la part des visites qui passent à l'étape suivante.</div>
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
            <div style={help}>Note tes candidatures et tes posts : tu pourras les comparer aux pics de cette courbe.</div>
            <AreaChart data={chart} h={230} />
          </div>
        </div>

        {/* Ce que disent tes données */}
        {insights.length > 0 && (
          <div style={{ ...card, marginBottom: 16 }}>
            <div style={h3}>Ce que disent tes données</div>
            <div style={help}>Uniquement des chiffres mesurés sur la période. Les pistes en violet sont des idées à tester, pas des mesures.</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 10 }}>
              {Object.keys(THEMES).filter((t) => insights.some((x) => x.theme === t)).map((t) => (
                <div key={t} style={{ background: "var(--bg2)", border: "1px solid var(--bdr)", borderRadius: 10, padding: "12px 14px" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--tx2)", marginBottom: 6 }}>{THEMES[t]}</div>
                  {insights.filter((x) => x.theme === t).map((it, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "6px 0", borderTop: i ? "1px solid rgba(255,255,255,.05)" : "none" }}>
                      <span aria-hidden="true" style={{ flexShrink: 0, fontSize: 15, lineHeight: 1.4 }}>{it.ico}</span>
                      <span style={{ fontSize: 12.5, color: "var(--tx2)", lineHeight: 1.55 }}>
                        {it.t}
                        {it.idea && <span style={{ display: "block", color: "var(--brand-300)", marginTop: 2 }}>Piste : {it.idea}</span>}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
        </>)}

        {tab === "cases" && (<>
        {/* Études de cas */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Études de cas : ouvertures, lecture et suite du parcours</div>
          <div style={help}>« Lue » = résultats ou fin atteints, 75 % de la page ou 60 s actives. « Puis CV » et « Puis contact » = part des visites qui ouvrent ton CV ou te contactent après avoir ouvert ce projet. « Arrivés direct » = lien partagé vers ce projet (candidature, message).</div>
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

        </>)}

        {tab === "sources" && (<>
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
          {data.campaigns.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize:12, fontWeight: 600, color: "var(--tx3)", marginBottom: 6 }}>Campagnes (liens tracés)</div>
              <BarList rows={data.campaigns.slice(0, 6)} valueKey="visitors" extra={(r) => <span style={{ color: "var(--tx3)", fontWeight: 400 }}> · {fmtPct(r.qualifiedRate ?? 0)} qualif.</span>} />
            </div>
          )}
          <LinkBuilder projects={projects} />
        </div>

        </>)}

        {tab === "visits" && (<>
        {/* Visites */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={h3}>{onlyQualified ? "Visites qualifiées récentes" : "Visites récentes"}</div>
            <button type="button" style={btn(onlyQualified)} onClick={() => setOnlyQualified((v) => !v)} aria-pressed={onlyQualified}>Qualifiées seulement</button>
          </div>
          <div style={help}>Chaque ligne est une visite anonyme. 🔥 = au moins une étude de cas lue et le CV ouvert ou un contact. 👀 = une étude de cas lue ou le CV ouvert.</div>
          {journeys.length === 0 && <div style={{ color: "var(--tx3)", fontSize: 12 }}>Aucune visite qualifiée sur la période.</div>}
          {journeys.map((j, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderTop: i ? "1px solid rgba(255,255,255,.04)" : "none" }}>
              <span style={{ width: 22, flexShrink: 0, fontSize: 14 }} aria-hidden="true">{(j.reads || []).length && (j.cv || j.form || j.linkedin || j.email) ? "🔥" : (j.reads || []).length || j.cv ? "👀" : "·"}</span>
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
          {allJourneys.length > 3 && (
            <button type="button" style={{ ...btn(false), marginTop: 10 }} aria-expanded={showAllVisits} onClick={() => setShowAllVisits((v) => !v)}>
              {showAllVisits ? "Replier" : `Voir les ${allJourneys.length - 3} autres visites`}
            </button>
          )}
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
            <div style={help}>{k.contactAfterRead} prise{k.contactAfterRead > 1 ? "s" : ""} de contact sur {k.contactVisits} vien{k.contactAfterRead > 1 ? "nent" : "t"} de visites qui ont lu une étude de cas. </div>
            <BarList rows={[
              { name: "Formulaire commencé", n: k.formStarts },
              { name: "Formulaire envoyé", n: k.forms },
              { name: "Clic LinkedIn", n: k.linkedinVisits },
              { name: "Clic / copie e-mail", n: k.emailVisits },
            ]} />
          </div>
        </div>

        </>)}

        {tab === "audience" && (<>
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
        </>)}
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
