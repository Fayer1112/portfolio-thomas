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
};
const LEVEL = {
  good: { label: "Bon",          color: "#06D6A0", bg: "rgba(6,214,160,.12)",  ico: "✓" },
  ok:   { label: "Correct",      color: "#FBBF24", bg: "rgba(251,191,36,.12)", ico: "≈" },
  bad:  { label: "À travailler", color: "#f87171", bg: "rgba(248,113,113,.12)", ico: "!" },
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
const help = { fontSize: 11, color: "var(--tx3)", lineHeight: 1.55, marginBottom: 12 };
const th = { textAlign: "left", fontSize: 10.5, fontWeight: 600, color: "var(--tx3)", padding: "6px 8px", borderBottom: "1px solid var(--bdr)", whiteSpace: "nowrap" };
const td = { fontSize: 12.5, color: "var(--tx2)", padding: "7px 8px", borderBottom: "1px solid rgba(255,255,255,.04)", whiteSpace: "nowrap" };

const fmtDur = (s) => {
  s = Math.round(Number(s) || 0);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} min ${String(r).padStart(2, "0")}` : `${m} min`;
};
const fmtPct = (v) => `${Number.isInteger(v) ? v : Number(v).toFixed(1)} %`;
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
  if (!d) return <span style={{ fontSize: 11, color: "var(--tx3)", marginLeft: 6 }}>= </span>;
  const good = invert ? d < 0 : d > 0;
  return (
    <span title="vs période précédente" style={{ fontSize: 11, fontWeight: 700, color: good ? "#06D6A0" : "#f87171", marginLeft: 6 }}>
      {d > 0 ? "↑" : "↓"}{Math.abs(d)}{isRate ? " pt" : " %"}
    </span>
  );
}

function Badge({ level }) {
  if (!level) return null;
  const L = LEVEL[level];
  return <span style={{ fontSize: 10, fontWeight: 700, color: L.color, background: L.bg, borderRadius: 20, padding: "2px 8px", whiteSpace: "nowrap" }}>{L.ico} {L.label}</span>;
}

function Kpi({ label, value, sub, delta, bench, info }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ ...card, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
        <span style={{ fontSize: 10.5, fontWeight: 600, color: "var(--tx3)", letterSpacing: ".8px", textTransform: "uppercase" }}>{label}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Comment lire : ${label}`}
          style={{ background: "none", border: "1px solid var(--bdr)", borderRadius: "50%", width: 18, height: 18, fontSize: 10, color: "var(--tx3)", cursor: "pointer", lineHeight: 1, padding: 0, flexShrink: 0 }}>?</button>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap" }}>
        <span style={{ fontFamily: "var(--fd)", fontSize: 28, fontWeight: 800, color: "var(--tx1, #F0EDFF)", letterSpacing: "-1px", lineHeight: 1 }}>{value}</span>
        {delta}
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        {bench}
        {sub && <span style={{ fontSize: 11, color: "var(--tx3)" }}>{sub}</span>}
      </div>
      {open && <div style={{ fontSize: 11.5, color: "var(--tx2)", lineHeight: 1.55, borderTop: "1px solid var(--bdr)", paddingTop: 8, marginTop: 2 }}>{info}</div>}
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
        <div style={{ position: "absolute", top: 0, left: `${(hover / (data.length - 1)) * 100}%`, transform: `translateX(${hover > data.length / 2 ? "-105%" : "5%"})`, background: "var(--bg2)", border: "1px solid var(--bdr)", borderRadius: 8, padding: "6px 10px", fontSize: 11.5, color: "var(--tx2)", pointerEvents: "none", whiteSpace: "nowrap" }}>
          <div style={{ fontWeight: 700, marginBottom: 2 }}>{hp.l}</div>
          <div>Visites : <b>{hp.v}</b></div>
          <div>Engagées : <b>{hp.e}</b></div>
        </div>
      )}
      <div style={{ display: "flex", gap: 14, fontSize: 11, color: "var(--tx3)", marginTop: 6 }}>
        <span><span style={{ display: "inline-block", width: 14, height: 2, background: "#8B5CF6", verticalAlign: "middle", marginRight: 5 }} />Visites</span>
        <span><span style={{ display: "inline-block", width: 14, height: 0, borderTop: "2px dashed #34D399", verticalAlign: "middle", marginRight: 5 }} />Visites engagées</span>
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
        {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ fontSize: 9, color: "var(--tx3)", textAlign: "center" }}>{h % 3 === 0 ? `${h}h` : ""}</span>)}
        {heat.map((row, d) => [
          <span key={`d${d}`} style={{ fontSize: 10, color: "var(--tx3)", alignSelf: "center" }}>{DAYS[d]}</span>,
          ...row.map((v, h) => (
            <span key={`${d}-${h}`} title={`${DAYS[d]} ${h}h–${h + 1}h : ${v} visite${v > 1 ? "s" : ""}`}
              style={{ height: 16, borderRadius: 3, background: v ? `rgba(139,92,246,${0.15 + 0.85 * (v / max)})` : "rgba(255,255,255,.035)" }} />
          )),
        ])}
      </div>
    </div>
  );
}

// ── Lecture automatique : ce que disent les chiffres ─────────────────────────
function buildInsights(d, projName) {
  const k = d.kpis, p = d.prevKpis, out = [];
  const n = k.visitors;
  if (n < MIN_SAMPLE) out.push({ lvl: "ok", t: `Seulement ${n} visite${n > 1 ? "s" : ""} sur la période : les pourcentages bougent beaucoup d'une visite à l'autre. Regarde les parcours un par un plutôt que les taux, ou élargis la période.` });
  if (p.visitors >= 5) {
    const dv = Math.round(((n - p.visitors) / p.visitors) * 100);
    if (Math.abs(dv) >= 20) out.push({ lvl: dv > 0 ? "good" : "bad", t: `Fréquentation ${dv > 0 ? "en hausse" : "en baisse"} de ${Math.abs(dv)} % par rapport à la période précédente (${p.visitors} → ${n}). ${dv > 0 ? "Vérifie dans les provenances quel canal l'explique, pour le refaire." : "Une candidature, un post ou un lien qui ne tourne plus ? Les provenances te le diront."}` });
  }
  // plus grosse fuite de l'entonnoir
  const f = d.funnel;
  const ADVICE = {
    projects: "Une bonne partie part avant même d'atteindre les projets : l'intro est peut-être trop longue, ou les projets trop bas dans la page.",
    open: "Les visiteurs voient les projets mais en ouvrent peu : les cartes doivent donner envie (titre orienté résultat, visuel, chiffre clé).",
    read: "Les études de cas sont ouvertes mais rarement lues jusqu'au bout : un résumé en tête (rôle, problème, résultat) et des résultats chiffrés tôt aident les lecteurs pressés.",
    cv: "On lit tes projets sans ouvrir le CV : rends-le visible en fin d'étude de cas et dans le menu sur mobile.",
    contact: "Le CV est ouvert mais peu de prises de contact : c'est normal (un recruteur rappelle souvent plus tard), mais un appel à l'action clair avec LinkedIn et e-mail en un clic aide.",
  };
  if (n >= 10) {
    let worst = null;
    // la dernière marche (CV → contact) est naturellement basse : un recruteur rappelle souvent plus tard
    for (let i = 2; i < f.length - 1; i++) {
      if (f[i - 1].n < 5) break;
      const keep = f[i].n / f[i - 1].n;
      if (!worst || keep < worst.keep) worst = { keep, step: f[i], prevStep: f[i - 1] };
    }
    if (worst && worst.keep < 0.6) out.push({ lvl: "bad", t: `Plus grosse perte du parcours : « ${worst.prevStep.label} » → « ${worst.step.label} », seulement ${Math.round(worst.keep * 100)} % passent. ${ADVICE[worst.step.key] || ""}` });
  }
  // appareils
  const mob = d.devices.find((x) => x.name === "Mobile"), desk = d.devices.find((x) => x.name === "Ordinateur");
  if (mob && desk && mob.visitors >= 8 && desk.visitors >= 8 && desk.engagedRate - mob.engagedRate >= 15)
    out.push({ lvl: "bad", t: `Sur mobile, ${fmtPct(mob.engagedRate)} des visites sont engagées contre ${fmtPct(desk.engagedRate)} sur ordinateur. ${fmtPct(mob.share)} de ton trafic est sur mobile : teste le parcours sur téléphone (chargement, lisibilité, CV).` });
  // provenance
  const dir = d.sources.find((x) => x.name === "Direct / inconnu");
  if (dir && n >= 10 && dir.share >= 45)
    out.push({ lvl: "ok", t: `${fmtPct(dir.share)} des visites n'ont pas de provenance connue (applis mobiles, PDF, messageries). Utilise les liens tracés ci-dessous dans ton profil LinkedIn, ton CV et tes candidatures pour savoir ce qui marche.` });
  const qual = d.sources.filter((x) => x.visitors >= 10 && x.name !== "Direct / inconnu").sort((a, b) => (b.cvRate + 3 * b.contactRate) - (a.cvRate + 3 * a.contactRate));
  if (qual.length >= 2 && (qual[0].cvRate > 0 || qual[0].contactRate > 0))
    out.push({ lvl: "good", t: `Canal le plus qualifié : ${qual[0].name} (${fmtPct(qual[0].cvRate)} ouvrent le CV, ${fmtPct(qual[0].contactRate)} prennent contact). C'est là que ton temps rapporte le plus.` });
  const weak = d.sources.find((x) => x.visitors >= 10 && x.share >= 20 && x.engagedRate < 35);
  if (weak) out.push({ lvl: "bad", t: `${weak.name} amène ${fmtPct(weak.share)} des visites mais seulement ${fmtPct(weak.engagedRate)} restent. Le message qui y renvoie vers ton site promet peut-être autre chose que ce qu'on trouve en arrivant.` });
  // projets
  const pr = d.projects.filter((x) => x.opens >= 4);
  if (pr.length) {
    const top = pr[0];
    out.push({ lvl: "good", t: `Projet le plus ouvert : ${projName(top.id)} (${top.opens} ouvertures, ${fmtPct(top.readRate)} le lisent vraiment). ${pr.length > 1 ? "Mets-le en premier si ce n'est pas déjà le cas." : ""}` });
    const lowRead = pr.filter((x) => x.readRate < 30).sort((a, b) => b.opens - a.opens)[0];
    if (lowRead) out.push({ lvl: "bad", t: `${projName(lowRead.id)} est ouvert ${lowRead.opens} fois mais lu dans seulement ${fmtPct(lowRead.readRate)} des cas (lecture médiane jusqu'à ${lowRead.medianScroll} % de la page). L'accroche ou la longueur sont à revoir.` });
  }
  // formulaire
  if (k.formStarts >= 3 && k.forms / k.formStarts < 0.5)
    out.push({ lvl: "bad", t: `${k.formStarts} visiteurs ont commencé le formulaire de contact, ${k.forms} l'ont envoyé. Trop de champs, une validation qui bloque, ou un doute sur la suite ?` });
  if (n >= 15 && d.officeShare >= 55)
    out.push({ lvl: "good", t: `${fmtPct(d.officeShare)} des visites ont lieu en semaine aux heures de bureau : ton audience est surtout professionnelle (recruteurs, managers).` });
  if (k.returning >= 3)
    out.push({ lvl: "good", t: `${k.returning} visiteurs sont revenus voir ton portfolio. Un retour est souvent un signal fort : quelqu'un qui te présente en interne, ou prépare un entretien.` });
  return out.slice(0, 7);
}

// ── Générateur de liens tracés ───────────────────────────────────────────────
function LinkBuilder() {
  const PRESETS = [
    ["linkedin", "profil", "Profil LinkedIn (section Coordonnées / Sélection)"],
    ["linkedin", "post", "Post LinkedIn"],
    ["cv", "pdf", "Lien dans ton CV PDF"],
    ["candidature", "email", "Candidature / e-mail"],
    ["wttj", "profil", "Welcome to the Jungle"],
    ["malt", "profil", "Malt"],
  ];
  const [i, setI] = useState(0);
  const [campaign, setCampaign] = useState("");
  const [copied, setCopied] = useState(false);
  const [src, med] = PRESETS[i];
  const slug = campaign.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const url = `https://www.thomas-leloup.fr/?utm_source=${src}&utm_medium=${med}${slug ? `&utm_campaign=${slug}` : ""}`;
  const input = { background: "var(--bg2)", border: "1px solid var(--bdr)", borderRadius: 6, color: "var(--tx2)", padding: "6px 8px", fontSize: 12, fontFamily: "var(--fb)" };
  return (
    <div style={{ marginTop: 14, paddingTop: 14, borderTop: "1px solid var(--bdr)" }}>
      <div style={{ ...h3, fontSize: 12 }}>Créer un lien tracé</div>
      <div style={help}>Le site enlève ces paramètres de l'adresse dès l'arrivée : le visiteur ne voit qu'un lien normal, et toi tu sais d'où il vient. Mets un nom d'entreprise en campagne pour suivre une candidature précise.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <select value={i} onChange={(e) => setI(Number(e.target.value))} style={input} aria-label="Où sera placé le lien">
          {PRESETS.map((p, j) => <option key={j} value={j}>{p[2]}</option>)}
        </select>
        <input value={campaign} onChange={(e) => setCampaign(e.target.value)} placeholder="Campagne (ex. nom de l'entreprise)" style={{ ...input, flex: 1, minWidth: 160 }} aria-label="Campagne" />
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <code style={{ ...input, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: "monospace", fontSize: 11 }}>{url}</code>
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
    borderColor: on ? "var(--acc)" : "var(--bdr)", background: on ? "var(--accd)" : "transparent", color: on ? "var(--acc)" : "var(--tx2)", fontFamily: "var(--fb)",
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
  const chart = (data?.series || []).map((b) => ({ v: b.visitors, e: b.engaged, l: fmtKey(b.key) }));

  return (
    <div>
      {/* En-tête */}
      <div className="ahd" style={{ marginBottom: 14, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div className="atit">Dashboard</div>
          <div className="asub">Mesure d'audience anonyme · {PERIOD_CFG[period].sub} · heure de Paris</div>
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
      <div style={{ ...card, padding: "12px 16px", marginBottom: 16, display: "flex", gap: 18, flexWrap: "wrap", fontSize: 11.5, color: "var(--tx3)", lineHeight: 1.5 }}>
        <span>🛡️ <b style={{ color: "var(--tx2)" }}>Données filtrées</b> : {q.bots ?? 0} robot{q.bots > 1 ? "s" : ""} écarté{q.bots > 1 ? "s" : ""}{env === "production" ? `, ${q.non_prod ?? 0} visite${q.non_prod > 1 ? "s" : ""} de test (preview/local) exclue${q.non_prod > 1 ? "s" : ""}` : ""}.</span>
        {!demo && <span>{ignored ? "🙈 Tes visites depuis ce navigateur ne sont pas comptées." : "⚠️ Ce navigateur est compté."}{" "}
          <button type="button" onClick={() => { setIgnored(!ignored); setIgn(!ignored); }} style={{ background: "none", border: "none", color: "var(--acc)", cursor: "pointer", padding: 0, fontSize: 11.5, textDecoration: "underline" }}>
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
        {/* Ce que disent les chiffres */}
        {insights.length > 0 && (
          <div style={{ ...card, marginBottom: 16 }}>
            <div style={h3}>Ce que disent tes chiffres</div>
            <div style={help}>Lecture automatique, à prendre comme des pistes à vérifier et pas comme des verdicts.</div>
            {insights.map((it, i) => (
              <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "7px 0", borderTop: i ? "1px solid rgba(255,255,255,.04)" : "none" }}>
                <span style={{ flexShrink: 0, marginTop: 1 }}><Badge level={it.lvl} /></span>
                <span style={{ fontSize: 12.5, color: "var(--tx2)", lineHeight: 1.55 }}>{it.t}</span>
              </div>
            ))}
          </div>
        )}

        {/* KPI */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(max(150px, calc((100% - 36px) / 4)),1fr))", gap: 12, marginBottom: 16 }}>
          <Kpi label="Visites" value={k.visitors} delta={<Delta cur={k.visitors} prev={p.visitors} />}
            sub={`${k.pagesPerVisit} page${k.pagesPerVisit > 1 ? "s" : ""} / visite`}
            info="Une visite = une personne qui navigue sans pause de plus de 30 min (comme Google Analytics). Robots, tes propres visites et les previews sont exclus. Une même personne qui revient le lendemain compte 2 visites." />
          <Kpi label="Visites engagées" value={fmtPct(k.engagedRate)} delta={<Delta cur={k.engagedRate} prev={p.visitors ? p.engagedRate : null} isRate />}
            bench={<Badge level={levelOf("engagedRate", k.engagedRate)} />} sub={`${k.engaged} visites`}
            info="Visite où la personne est restée active au moins 10 s, a vu 2 pages, ou a cliqué CV / contact / LinkedIn (définition GA4). L'inverse est le taux de rebond. Repère indicatif : 40 % correct, 60 % bon." />
          <Kpi label="Temps actif médian" value={fmtDur(k.medianActiveEngaged)} delta={<Delta cur={k.medianActiveEngaged} prev={p.visitors ? p.medianActiveEngaged : null} />}
            bench={<Badge level={levelOf("medianActiveEngaged", k.medianActiveEngaged)} />} sub="visites engagées"
            info="Temps où l'onglet est visible ET la personne interagit (scroll, clic, clavier) : un onglet oublié ne gonfle pas le chiffre. Médiane = la moitié des visites engagées restent plus longtemps. Un recruteur qui lit une étude de cas y passe en général 1 à 3 min." />
          <Kpi label="Ouvrent un projet" value={fmtPct(k.projectRate)} delta={<Delta cur={k.projectRate} prev={p.visitors ? p.projectRate : null} isRate />}
            bench={<Badge level={levelOf("projectRate", k.projectRate)} />}
            info="Part des visites qui ouvrent au moins une étude de cas. C'est le premier signal que ton travail intéresse. Faible = les cartes projets ne donnent pas assez envie, ou on part avant de les voir." />
          <Kpi label="Lisent vraiment" value={fmtPct(k.readRate)} delta={<Delta cur={k.readRate} prev={p.visitors ? p.readRate : null} isRate />}
            bench={<Badge level={levelOf("readRate", k.readRate)} />} sub="parmi ceux qui ouvrent"
            info="Parmi les visites qui ouvrent un projet, part qui le lit : 75 % de la page atteints ou 60 s de lecture active. Ça distingue le coup d'œil de la vraie lecture." />
          <Kpi label="Ouvrent le CV" value={fmtPct(k.cvRate)} delta={<Delta cur={k.cvRate} prev={p.visitors ? p.cvRate : null} isRate />}
            bench={<Badge level={levelOf("cvRate", k.cvRate)} />} sub={`${k.cvVisits} visite${k.cvVisits > 1 ? "s" : ""}`}
            info="Tous les liens vers le CV sont comptés (menu, hero, fin d'étude de cas, panneau Mission), une fois par visite. C'est l'indicateur le plus proche d'un recruteur qui évalue ta candidature." />
          <Kpi label="Prennent contact" value={fmtPct(k.contactRate)} delta={<Delta cur={k.contactRate} prev={p.visitors ? p.contactRate : null} isRate />}
            bench={<Badge level={levelOf("contactRate", k.contactRate)} />} sub={`${k.forms} formulaire${k.forms > 1 ? "s" : ""} · ${k.linkedinVisits} LinkedIn · ${k.emailVisits} e-mail`}
            info="Visites avec un formulaire envoyé, un clic vers ton LinkedIn ou un clic / copie de ton e-mail. Beaucoup de recruteurs te contactent plus tard sur LinkedIn : ce chiffre sous-estime donc l'effet réel." />
          <Kpi label="Visiteurs revenus" value={fmtPct(k.returningRate)} delta={<Delta cur={k.returningRate} prev={p.visitors ? p.returningRate : null} isRate />}
            bench={<Badge level={levelOf("returningRate", k.returningRate)} />} sub={`${k.returning} visite${k.returning > 1 ? "s" : ""}`}
            info="Visites de quelqu'un déjà venu (moins de 13 mois), reconnu par une simple date stockée dans son navigateur, sans identifiant. Un retour signale souvent un intérêt sérieux : préparation d'entretien, partage en interne." />
        </div>

        {/* Évolution */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Évolution <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 400, marginLeft: 6 }}>par {PERIOD_CFG[period].unit}</span></div>
          <div style={help}>Un pic correspond souvent à une action de ta part (candidature, post, relance) : note-les pour relier cause et effet.</div>
          <AreaChart data={chart} />
        </div>

        {/* Entonnoir + provenance */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(340px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>Parcours recruteur</div>
            <div style={help}>Chaque étape en % des visites. La flèche indique la part qui passe à l'étape suivante : la plus faible est ton point de fuite principal.</div>
            {data.funnel.map((f, i) => {
              const base = data.funnel[0].n || 1;
              const prevN = i ? data.funnel[i - 1].n : null;
              const pass = prevN ? Math.round((f.n / prevN) * 100) : null;
              return (
                <div key={f.key} style={{ marginBottom: 8 }}>
                  {i > 0 && <div style={{ fontSize: 10, color: pass !== null && pass < 50 ? "#f87171" : "var(--tx3)", margin: "0 0 3px 2px" }}>↓ {pass ?? 0} % passent</div>}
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
            <div style={h3}>D'où viennent les visiteurs, et lesquels comptent</div>
            <div style={help}>Le volume ne suffit pas : compare l'engagement, le CV et le contact par canal. « Direct / inconnu » regroupe les liens tapés, les PDF et les applis qui masquent la provenance.</div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={th}>Canal</th><th style={th}>Visites</th><th style={th}>Engagées</th><th style={th}>Projet</th><th style={th}>CV</th><th style={th}>Contact</th></tr></thead>
                <tbody>
                  {data.sources.slice(0, 10).map((s) => (
                    <tr key={s.name}>
                      <td style={{ ...td, fontWeight: 600, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</td>
                      <td style={td}>{s.visitors} <span style={{ color: "var(--tx3)" }}>({Math.round(s.share)} %)</span></td>
                      <td style={td}>{fmtPct(s.engagedRate)}</td><td style={td}>{fmtPct(s.projectRate)}</td>
                      <td style={td}>{fmtPct(s.cvRate)}</td><td style={td}>{fmtPct(s.contactRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.campaigns.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "var(--tx3)", marginBottom: 6 }}>Campagnes (liens tracés)</div>
                <BarList rows={data.campaigns.slice(0, 6)} valueKey="visitors" extra={(r) => <span style={{ color: "var(--tx3)", fontWeight: 400 }}> · CV {fmtPct(r.cvRate)}</span>} />
              </div>
            )}
            <LinkBuilder />
          </div>
        </div>

        {/* Projets */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Études de cas : ouvertes, lues, utiles ?</div>
          <div style={help}>« Lu en entier » = 75 % de la page ou 60 s de lecture active. « Puis CV » = part des lecteurs qui ouvrent ton CV ensuite : c'est le projet qui convainc. « Arrivés direct » = lien partagé vers ce projet (candidature, message).</div>
          {data.projects.length === 0 ? <div style={{ color: "var(--tx3)", fontSize: 12 }}>Aucun projet ouvert sur la période</div> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><th style={th}>Projet</th><th style={th}>Ouvertures</th><th style={th}>% des visites</th><th style={th}>Lecture médiane</th><th style={th}>Temps médian</th><th style={th}>Lu en entier</th><th style={th}>Puis CV</th><th style={th}>Arrivés direct</th></tr></thead>
                <tbody>
                  {data.projects.map((r) => (
                    <tr key={r.id}>
                      <td style={{ ...td, fontWeight: 600, maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{projName(r.id)}</td>
                      <td style={td}>{r.opens}</td><td style={td}>{fmtPct(r.share)}</td>
                      <td style={td}>{r.medianScroll} % de la page</td><td style={td}>{fmtDur(r.medianActive)}</td>
                      <td style={td}><span style={{ color: r.readRate >= 50 ? "#06D6A0" : r.readRate < 30 ? "#f87171" : "var(--tx2)" }}>{fmtPct(r.readRate)}</span></td>
                      <td style={td}>{fmtPct(r.thenCvRate)}</td><td style={td}>{r.direct}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Accueil */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>Jusqu'où on descend sur l'accueil</div>
            <div style={help}>Part des {data.homeVisits} visites de l'accueil ayant vraiment regardé chaque section (au moins 1 s à l'écran). Une chute brutale montre où l'attention décroche.</div>
            <BarList rows={data.sections} valueKey="reach" max={100} label={(r) => SECTION_NAMES[r.id] || r.id} fmt={(v) => fmtPct(v)} />
          </div>
          <div style={card}>
            <div style={h3}>Profondeur de scroll de l'accueil</div>
            <div style={help}>Part des visites de l'accueil ayant atteint 25, 50, 75 et 100 % de la page.</div>
            <BarList rows={data.scrollDepth} valueKey="rate" max={100} label={(r) => `${r.depth} % de la page`} fmt={(v) => fmtPct(v)} />
            {data.mission.started > 0 && (
              <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--bdr)", fontSize: 12, color: "var(--tx2)", lineHeight: 1.6 }}>
                🚀 <b>Mission</b> : {data.mission.started} visite{data.mission.started > 1 ? "s" : ""} ont validé au moins une étape, {data.mission.launched} ont fait décoller la fusée ({fmtPct(Math.round((data.mission.launched / k.visitors) * 1000) / 10)} des visites).
              </div>
            )}
          </div>
        </div>

        {/* Conversions détaillées */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>D'où on ouvre le CV</div>
            <div style={help}>Quel bouton sert vraiment. Un emplacement jamais utilisé peut être retiré.</div>
            <BarList rows={data.cvFrom.map((r) => ({ ...r, name: ZONE_NAMES[r.name] || SECTION_NAMES[r.name] || r.name }))} />
          </div>
          <div style={card}>
            <div style={h3}>Contact</div>
            <div style={help}>Formulaire commencé puis abandonné = friction à corriger.</div>
            <BarList rows={[
              { name: "Formulaire commencé", n: k.formStarts },
              { name: "Formulaire envoyé", n: k.forms },
              { name: "Clic LinkedIn", n: k.linkedinVisits },
              { name: "Clic / copie e-mail", n: k.emailVisits },
            ]} />
          </div>
          <div style={card}>
            <div style={h3}>Liens sortants</div>
            <div style={help}>Où partent les visiteurs depuis ton site.</div>
            <BarList rows={data.outbound.slice(0, 6).map((r) => ({ ...r, name: { linkedin: "LinkedIn", email: "E-mail", tel: "Téléphone" }[r.name] || r.name }))} />
          </div>
        </div>

        {/* Audience */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12, marginBottom: 16 }}>
          <div style={card}>
            <div style={h3}>Appareils</div>
            <div style={help}>Avec le taux d'engagement de chacun.</div>
            <BarList rows={data.devices} valueKey="visitors" extra={(r) => <span style={{ color: "var(--tx3)", fontWeight: 400 }}> · {fmtPct(r.engagedRate)} eng.</span>} />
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
        </div>

        {/* Quand */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Quand vient-on sur ton site ?</div>
          <div style={help}>{fmtPct(data.officeShare)} des visites en semaine entre 9 h et 19 h. Plus c'est élevé, plus ton audience est professionnelle. Utile aussi pour choisir l'heure de tes posts et relances.</div>
          <Heatmap heat={data.heat} />
        </div>

        {/* Parcours récents */}
        <div style={{ ...card, marginBottom: 16 }}>
          <div style={h3}>Visites récentes</div>
          <div style={help}>Chaque ligne est une visite anonyme. 🔥 = signaux forts (lecture, CV, contact, retour) : souvent un recruteur. Croise l'heure et la provenance avec tes candidatures en cours.</div>
          {data.journeys.map((j, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderTop: i ? "1px solid rgba(255,255,255,.04)" : "none" }}>
              <span style={{ width: 22, flexShrink: 0, fontSize: 14 }} title={`Score d'intérêt : ${j.score}`}>{j.score >= 5 ? "🔥" : j.score >= 2 ? "👀" : "·"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12.5, color: "var(--tx2)", lineHeight: 1.5 }}>
                  <b>{j.source || "Direct / inconnu"}</b>{j.campaign ? ` · ${j.campaign}` : ""} · {{ mobile: "mobile", desktop: "ordinateur", tablet: "tablette" }[j.device] || "?"}{j.country ? ` · ${j.country}` : ""}
                  {j.returning ? <span style={{ color: "#06D6A0" }}> · revenu{j.days !== null && j.days !== undefined ? ` (${j.days ? `${j.days} j après` : "le même jour"})` : ""}</span> : ""}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--tx3)", lineHeight: 1.5 }}>
                  {fmtDur(j.active)} actif · {j.pages} page{j.pages > 1 ? "s" : ""}
                  {j.projects.length ? ` · ${j.projects.map(projName).join(", ")}` : ""}{j.read ? " · lu en entier" : ""}
                  {j.cv ? " · 📄 CV" : ""}{j.form ? " · ✉️ formulaire" : ""}{j.linkedin ? " · LinkedIn" : ""}{j.email ? " · e-mail" : ""}
                </div>
              </div>
              <span style={{ fontSize: 11, color: "var(--tx3)", flexShrink: 0 }}>{timeAgo(j.at)}</span>
            </div>
          ))}
        </div>
      </>)}

      {/* Avis visiteurs du PORTFOLIO (modale bas de page) — distinct des Témoignages */}
      <div style={{ ...card, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, flexWrap: "wrap", gap: 8 }}>
          <div style={h3}>
            <i className="bx bxs-star" style={{ color: "#F5B301", marginRight: 6 }} />Avis visiteurs du portfolio
            {fb && fb.total > 0 && <span style={{ fontSize: 11, color: "var(--tx3)", fontWeight: 400, marginLeft: 8 }}>{fb.total} avis anonyme{fb.total > 1 ? "s" : ""}</span>}
          </div>
          {fb && fb.total > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 14, fontWeight: 800, color: "#F5B301" }}>
              <i className="bx bxs-star" />{fb.average}<span style={{ color: "var(--tx3)", fontWeight: 400, fontSize: 11 }}>/ 5</span>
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
            <span style={{ fontSize: 11, color: "var(--tx3)", flexShrink: 0 }}>{timeAgo(it.created_at)}</span>
            <button onClick={() => delFb(it.id)} title="Supprimer cet avis" style={{ background: "none", border: "none", color: "var(--tx3)", cursor: "pointer", fontSize: 15, padding: 2 }}><i className="bx bx-trash" /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
