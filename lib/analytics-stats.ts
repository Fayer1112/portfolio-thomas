// Calcul des indicateurs du dashboard à partir des visites et événements bruts.
// Tout est ramené à la VISITE (session) : « 12 % des visites ouvrent le CV »
// se lit mieux et se compare mieux que « 37 clics CV ».

export const PERIODS = {
  day:   { range: '24 hours',  prev: '48 hours',  ms: 864e5,       bucket: 'hour'  },
  week:  { range: '7 days',    prev: '14 days',   ms: 7 * 864e5,   bucket: 'day'   },
  month: { range: '30 days',   prev: '60 days',   ms: 30 * 864e5,  bucket: 'day'   },
  year:  { range: '12 months', prev: '24 months', ms: 365 * 864e5, bucket: 'month' },
} as const;
export type Period = keyof typeof PERIODS;

type SessionRow = {
  id: string; started_at: string | Date; source: string | null; medium: string | null; campaign: string | null;
  device: string | null; os: string | null; browser: string | null; country: string | null;
  returning: boolean; days_since_prev: number | null; landing_path: string | null;
  pageviews: number; active_seconds: number; engaged: boolean;
};
type EventRow = { session_id: string; type: string; payload: Record<string, unknown>; path: string | null; created_at: string | Date };

const TZ = 'Europe/Paris';
const parts = (d: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return p as Record<string, string>;
};
const WD: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

const median = (a: number[]) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);
const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);

type Flags = {
  s: SessionRow; t: number; events: EventRow[];
  sawProjectsSection: boolean; projects: string[]; readProject: boolean; cv: boolean; formStart: boolean;
  formSend: boolean; linkedin: boolean; email: boolean; contact: boolean; homeScroll: number; missionLaunched: boolean;
  missionSteps: number;
  // Lecture des études de cas
  reads: string[];                          // projets lus (75 % de la page, 60 s actives ou résultats atteints)
  blocks: Map<string, Set<string>>;         // projet → blocs vus 1,5 s
  gallery: Set<string>; nextProject: boolean;
  ttfp: number | null;                      // secondes entre l'arrivée et la 1re étude de cas ouverte
  pro: boolean;                             // arrivé par LinkedIn, un site emploi, un e-mail ou un lien de candidature
  office: boolean;                          // en semaine, 9 h - 19 h (heure de Paris)
  qualified: boolean;                       // a lu une étude de cas, ouvert le CV ou pris contact
};

// Blocs d'une étude de cas, dans l'ordre de la page
export const CASE_BLOCKS = ['galerie', 'probleme', 'demarche', 'decisions', 'resultats', 'apprentissages', 'fin'] as const;
const PRO_MEDIUMS = new Set(['emploi', 'email']);

function sessionFlags(s: SessionRow, evs: EventRow[]): Flags {
  const projects: string[] = [];
  let read = false, homeScroll = 0, missionSteps = 0;
  const pvMax = new Map<string, { path: string; active: number; scroll: number }>();
  for (const e of evs) {
    const p = e.payload || {};
    if (e.type === 'project_view' && p.project && !projects.includes(String(p.project))) projects.push(String(p.project));
    if (e.type === 'page_leave') {
      const k = String(p.pv || e.path);
      const cur = pvMax.get(k) || { path: e.path || '', active: 0, scroll: 0 };
      pvMax.set(k, { path: cur.path, active: Math.max(cur.active, num(p.active)), scroll: Math.max(cur.scroll, num(p.scroll)) });
    }
    if (e.type === 'mission' && p.step !== 'launched') missionSteps++;
  }
  const blocks = new Map<string, Set<string>>();
  const gallery = new Set<string>();
  for (const e of evs) {
    const p = e.payload || {};
    if (e.type === 'case_block' && p.project) {
      const k = String(p.project); const b = blocks.get(k) || new Set<string>(); b.add(String(p.block)); blocks.set(k, b);
    }
    if (e.type === 'case_gallery' && p.project) gallery.add(String(p.project));
  }
  const reads: string[] = [];
  for (const v of pvMax.values()) {
    if (v.path.startsWith('/projets/') && (v.scroll >= 75 || v.active >= 60)) {
      read = true; const id = v.path.slice(9); if (!reads.includes(id)) reads.push(id);
    }
    if (v.path === '/') homeScroll = Math.max(homeScroll, v.scroll);
  }
  // Atteindre les résultats ou la fin de l'étude de cas vaut lecture, même sans 75 % de scroll
  for (const [id, b] of blocks) if ((b.has('resultats') || b.has('fin')) && !reads.includes(id)) { reads.push(id); read = true; }
  const t0 = new Date(s.started_at).getTime();
  const firstProj = evs.find((e) => e.type === 'project_view');
  const ttfp = firstProj ? Math.max(0, Math.round((new Date(firstProj.created_at).getTime() - t0) / 1000)) : null;
  const pp = parts(new Date(t0)); const wd = WD[pp.weekday] ?? 0; const hr = Number(pp.hour) % 24;
  const has = (f: (e: EventRow) => boolean) => evs.some(f);
  const linkedin = has((e) => e.type === 'outbound' && e.payload?.kind === 'linkedin');
  const email = has((e) => (e.type === 'outbound' && e.payload?.kind === 'email') || (e.type === 'contact_click' && e.payload?.label === 'email_copy'));
  const formSend = has((e) => e.type === 'contact_form_send');
  return {
    s, t: new Date(s.started_at).getTime(), events: evs,
    sawProjectsSection: projects.length > 0 || has((e) => e.type === 'section_view' && e.payload?.section === 'projets') || has((e) => e.type === 'project_click'),
    projects, readProject: read, cv: has((e) => e.type === 'cv_open'),
    formStart: has((e) => e.type === 'contact_form_start'), formSend, linkedin, email,
    contact: formSend || linkedin || email, homeScroll,
    missionLaunched: has((e) => e.type === 'mission' && e.payload?.step === 'launched'), missionSteps,
    reads, blocks, gallery, nextProject: has((e) => e.type === 'next_project'), ttfp,
    pro: PRO_MEDIUMS.has(s.medium || '') || s.source === 'LinkedIn' || !!s.campaign,
    office: wd < 5 && hr >= 9 && hr < 19,
    qualified: read || has((e) => e.type === 'cv_open') || formSend || linkedin || email,
  };
}

function summary(fs: Flags[]) {
  const n = fs.length;
  return {
    visitors: n,
    engaged: fs.filter((f) => f.s.engaged).length,
    engagedRate: pct(fs.filter((f) => f.s.engaged).length, n),
    medianActive: median(fs.map((f) => f.s.active_seconds)),
    medianActiveEngaged: median(fs.filter((f) => f.s.engaged).map((f) => f.s.active_seconds)),
    pagesPerVisit: n ? Math.round((fs.reduce((a, f) => a + f.s.pageviews, 0) / n) * 10) / 10 : 0,
    returning: fs.filter((f) => f.s.returning).length,
    returningRate: pct(fs.filter((f) => f.s.returning).length, n),
    projectRate: pct(fs.filter((f) => f.projects.length).length, n),
    readRate: pct(fs.filter((f) => f.readProject).length, fs.filter((f) => f.projects.length).length),
    cvVisits: fs.filter((f) => f.cv).length,
    cvRate: pct(fs.filter((f) => f.cv).length, n),
    contactVisits: fs.filter((f) => f.contact).length,
    contactRate: pct(fs.filter((f) => f.contact).length, n),
    forms: fs.filter((f) => f.formSend).length,
    formStarts: fs.filter((f) => f.formStart).length,
    linkedinVisits: fs.filter((f) => f.linkedin).length,
    emailVisits: fs.filter((f) => f.email).length,
    bounceRate: pct(fs.filter((f) => !f.s.engaged).length, n),
    // ── Indicateurs portfolio ──
    qualified: fs.filter((f) => f.qualified).length,
    qualifiedRate: pct(fs.filter((f) => f.qualified).length, n),
    qualifiedPro: fs.filter((f) => f.qualified && f.pro).length,
    qualifiedReturning: fs.filter((f) => f.qualified && f.s.returning).length,
    caseReads: fs.reduce((a, f) => a + f.reads.length, 0),
    readers: fs.filter((f) => f.reads.length).length,
    readerRate: pct(fs.filter((f) => f.reads.length).length, n),
    multiReadRate: pct(fs.filter((f) => f.reads.length >= 2).length, fs.filter((f) => f.reads.length).length),
    medianTtfp: median(fs.filter((f) => f.ttfp !== null).map((f) => f.ttfp as number)),
    resultsReach: pct(
      fs.reduce((a, f) => a + [...f.blocks.values()].filter((b) => b.has('resultats')).length, 0),
      fs.reduce((a, f) => a + f.blocks.size, 0)),
    blockTracked: fs.reduce((a, f) => a + f.blocks.size, 0),
    contactAfterRead: fs.filter((f) => f.reads.length && f.contact).length,
    qualifiedOfficeRate: pct(fs.filter((f) => f.qualified && f.office).length, fs.filter((f) => f.qualified).length),
  };
}

export function computeStats(sessions: SessionRow[], events: EventRow[], period: Period, now: Date) {
  const cfg = PERIODS[period];
  const start = now.getTime() - cfg.ms;
  const bySession = new Map<string, EventRow[]>();
  for (const e of events) {
    const a = bySession.get(e.session_id); if (a) a.push(e); else bySession.set(e.session_id, [e]);
  }
  const all = sessions.map((s) => sessionFlags(s, bySession.get(s.id) || []));
  const cur = all.filter((f) => f.t > start);
  const prev = all.filter((f) => f.t <= start);
  const kpis = summary(cur);
  const prevKpis = summary(prev);

  // ── Évolution dans le temps ──
  const keyOf = (d: Date) => {
    const p = parts(d);
    return cfg.bucket === 'hour' ? `${p.year}-${p.month}-${p.day} ${p.hour}h` : cfg.bucket === 'day' ? `${p.year}-${p.month}-${p.day}` : `${p.year}-${p.month}`;
  };
  const buckets: { key: string; visitors: number; engaged: number; qualified: number }[] = [];
  const step = cfg.bucket === 'hour' ? 36e5 : cfg.bucket === 'day' ? 864e5 : 0;
  if (step) {
    for (let t = start + step; t <= now.getTime() + 1; t += step) {
      const k = keyOf(new Date(t)); if (!buckets.find((b) => b.key === k)) buckets.push({ key: k, visitors: 0, engaged: 0, qualified: 0 });
    }
  } else {
    const d = new Date(now); d.setUTCDate(15);
    for (let i = 11; i >= 0; i--) { const x = new Date(d); x.setUTCMonth(d.getUTCMonth() - i); buckets.push({ key: keyOf(x), visitors: 0, engaged: 0, qualified: 0 }); }
  }
  for (const f of cur) {
    const b = buckets.find((x) => x.key === keyOf(new Date(f.t)));
    if (b) { b.visitors++; if (f.s.engaged) b.engaged++; if (f.qualified) b.qualified++; }
  }

  // ── Entonnoir recruteur (par visite) ──
  const funnel = [
    { key: 'visit', label: 'Visites', n: cur.length },
    { key: 'projects', label: 'Ont vu la grille des projets', n: cur.filter((f) => f.sawProjectsSection).length },
    { key: 'open', label: 'Ont ouvert une étude de cas', n: cur.filter((f) => f.projects.length).length },
    { key: 'read', label: "Ont lu une étude de cas", n: cur.filter((f) => f.readProject).length },
    { key: 'cv', label: 'Ont ouvert le CV', n: cur.filter((f) => f.cv).length },
    { key: 'contact', label: 'Ont pris contact', n: cur.filter((f) => f.contact).length },
  ];

  // ── Provenance : volume ET qualité par canal ──
  const group = (keyFn: (f: Flags) => string, min = 0) => {
    const m = new Map<string, Flags[]>();
    for (const f of cur) { const k = keyFn(f) || 'Inconnu'; const a = m.get(k); if (a) a.push(f); else m.set(k, [f]); }
    return [...m.entries()].map(([name, fs]) => ({
      name, visitors: fs.length, share: pct(fs.length, cur.length),
      engagedRate: pct(fs.filter((f) => f.s.engaged).length, fs.length),
      projectRate: pct(fs.filter((f) => f.projects.length).length, fs.length),
      cvRate: pct(fs.filter((f) => f.cv).length, fs.length),
      contactRate: pct(fs.filter((f) => f.contact).length, fs.length),
      qualifiedRate: pct(fs.filter((f) => f.qualified).length, fs.length),
      readRate: pct(fs.filter((f) => f.reads.length).length, fs.length),
      medianActive: median(fs.map((f) => f.s.active_seconds)),
    })).filter((r) => r.visitors >= min).sort((a, b) => b.visitors - a.visitors);
  };
  const sources = group((f) => f.s.source || 'Direct / inconnu');
  const campaigns = group((f) => (f.s.campaign ? `${f.s.source} · ${f.s.campaign}` : ''), 1).filter((r) => r.name !== 'Inconnu');
  const devices = group((f) => ({ mobile: 'Mobile', desktop: 'Ordinateur', tablet: 'Tablette' } as Record<string, string>)[f.s.device || ''] || 'Inconnu');
  const browsers = group((f) => f.s.browser || '').slice(0, 6);
  const countries = group((f) => f.s.country || '').slice(0, 8);
  const landings = group((f) => {
    const l = f.s.landing_path || '/';
    return l === '/' ? 'Accueil' : l.startsWith('/projets/') ? `Projet : ${l.slice(9)}` : l;
  }).slice(0, 8);

  // ── Projets : ouvertures, lecture réelle, suite du parcours ──
  const proj = new Map<string, { opens: number; fromHome: number; direct: number; actives: number[]; scrolls: number[]; reads: number; thenCv: number;
    thenContact: number; gallery: number; next: number; tracked: number; blocks: Record<string, number> }>();
  for (const f of cur) {
    const pv = new Map<string, { path: string; active: number; scroll: number }>();
    for (const e of f.events) if (e.type === 'page_leave' && (e.path || '').startsWith('/projets/')) {
      const k = String(e.payload?.pv || e.path);
      const c = pv.get(k) || { path: e.path!, active: 0, scroll: 0 };
      pv.set(k, { path: c.path, active: Math.max(c.active, num(e.payload?.active)), scroll: Math.max(c.scroll, num(e.payload?.scroll)) });
    }
    for (const id of f.projects) {
      const r = proj.get(id) || { opens: 0, fromHome: 0, direct: 0, actives: [], scrolls: [], reads: 0, thenCv: 0, thenContact: 0, gallery: 0, next: 0, tracked: 0, blocks: {} };
      r.opens++;
      if ((f.s.landing_path || '') === `/projets/${id}`) r.direct++; else r.fromHome++;
      const pages = [...pv.values()].filter((v) => v.path === `/projets/${id}`);
      const act = pages.reduce((a, v) => a + v.active, 0); const sc = Math.max(0, ...pages.map((v) => v.scroll));
      if (pages.length) { r.actives.push(act); r.scrolls.push(sc); }
      if (f.reads.includes(id)) r.reads++;
      const tv = f.events.find((e) => e.type === 'project_view' && e.payload?.project === id);
      const after = (e: EventRow) => tv && new Date(e.created_at) >= new Date(tv.created_at);
      if (tv && f.events.some((e) => e.type === 'cv_open' && after(e))) r.thenCv++;
      if (tv && f.events.some((e) => after(e) && (e.type === 'contact_form_send' || (e.type === 'outbound' && (e.payload?.kind === 'linkedin' || e.payload?.kind === 'email'))
        || (e.type === 'contact_click' && e.payload?.label === 'email_copy') || (e.type === 'cta_click' && e.payload?.label === 'project_contact')))) r.thenContact++;
      if (f.gallery.has(id)) r.gallery++;
      if (f.events.some((e) => e.type === 'next_project' && e.payload?.from === id)) r.next++;
      const b = f.blocks.get(id);
      if (b) { r.tracked++; for (const x of b) r.blocks[x] = (r.blocks[x] || 0) + 1; }
      proj.set(id, r);
    }
  }
  const projects = [...proj.entries()].map(([id, r]) => ({
    id, opens: r.opens, share: pct(r.opens, cur.length), fromHome: r.fromHome, direct: r.direct,
    medianActive: median(r.actives), medianScroll: median(r.scrolls), readRate: pct(r.reads, r.opens), thenCvRate: pct(r.thenCv, r.opens),
    thenContactRate: pct(r.thenContact, r.opens), galleryRate: pct(r.gallery, r.opens), nextRate: pct(r.next, r.opens),
    // Part des ouvertures (mesurées bloc par bloc) qui atteignent chaque bloc
    tracked: r.tracked,
    blocks: Object.fromEntries(CASE_BLOCKS.filter((x) => r.blocks[x] !== undefined).map((x) => [x, pct(r.blocks[x], r.tracked)])),
  })).sort((a, b) => b.opens - a.opens);

  // ── Candidatures : chaque lien tracé (campagne) = une entreprise ou une annonce ──
  const camp = new Map<string, Flags[]>();
  for (const f of cur) if (f.s.campaign) {
    const k = f.s.campaign; const a = camp.get(k); if (a) a.push(f); else camp.set(k, [f]);
  }
  const applications = [...camp.entries()].map(([name, fs]) => {
    const ts = fs.map((f) => f.t);
    const opened = [...new Set(fs.flatMap((f) => f.projects))];
    const read = [...new Set(fs.flatMap((f) => f.reads))];
    return {
      name, source: fs[0].s.source, visits: fs.length,
      first: new Date(Math.min(...ts)).toISOString(), last: new Date(Math.max(...ts)).toISOString(),
      activeTotal: fs.reduce((a, f) => a + f.s.active_seconds, 0),
      opened, read, cv: fs.some((f) => f.cv), contact: fs.some((f) => f.contact),
      // revenu = plusieurs visites sur ce lien, ou une visite marquée « déjà venu »
      returned: fs.length > 1 || fs.some((f) => f.s.returning),
    };
  }).sort((a, b) => b.last.localeCompare(a.last));

  // Clics sur les cartes de l'accueil (intérêt « vitrine ») vs ouvertures réelles
  const cardClicks: Record<string, number> = {};
  for (const f of cur) for (const e of f.events) if (e.type === 'project_click') { const k = String(e.payload?.project || '?'); cardClicks[k] = (cardClicks[k] || 0) + 1; }

  // ── Accueil : jusqu'où descend-on ? ──
  const home = cur.filter((f) => f.events.some((e) => e.type === 'pageview' && e.path === '/'));
  const secMap = new Map<string, { idx: number[]; sessions: Set<string> }>();
  for (const f of home) for (const e of f.events) if (e.type === 'section_view' && e.path === '/') {
    const id = String(e.payload?.section || '?');
    const r = secMap.get(id) || { idx: [], sessions: new Set() };
    r.idx.push(num(e.payload?.idx)); r.sessions.add(f.s.id); secMap.set(id, r);
  }
  const sections = [...secMap.entries()].map(([id, r]) => ({ id, order: median(r.idx), reach: pct(r.sessions.size, home.length), n: r.sessions.size }))
    .sort((a, b) => a.order - b.order);
  const scrollDepth = [25, 50, 75, 100].map((d) => ({ depth: d, rate: pct(home.filter((f) => f.homeScroll >= d - 2).length, home.length) }));

  // ── Clics : d'où vient l'ouverture du CV, quels liens sortants ──
  const count = (pred: (e: EventRow) => boolean, key: (e: EventRow) => string) => {
    const m: Record<string, number> = {};
    for (const f of cur) for (const e of f.events) if (pred(e)) { const k = key(e) || '?'; m[k] = (m[k] || 0) + 1; }
    return Object.entries(m).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
  };
  const cvFrom = count((e) => e.type === 'cv_open', (e) => String(e.payload?.from || '?'));
  const outbound = count((e) => e.type === 'outbound', (e) => (e.payload?.kind === 'site' ? String(e.payload?.host) : String(e.payload?.kind)));

  // ── Quand ? (heure de Paris) ──
  const heat = Array.from({ length: 7 }, () => Array(24).fill(0));
  let office = 0;
  for (const f of cur) {
    const p = parts(new Date(f.t)); const d = WD[p.weekday] ?? 0; const h = Number(p.hour) % 24;
    heat[d][h]++; if (d < 5 && h >= 9 && h < 19) office++;
  }

  // ── Mission (gamification) ──
  const mission = {
    started: cur.filter((f) => f.missionSteps > 0).length,
    launched: cur.filter((f) => f.missionLaunched).length,
  };

  // ── Visites récentes, avec un score d'intérêt pour repérer les recruteurs probables ──
  const journeys = [...cur].sort((a, b) => b.t - a.t).slice(0, 60).map((f) => {
    const score = (f.s.engaged ? 1 : 0) + Math.min(2, f.projects.length) + Math.min(2, f.reads.length) + (f.cv ? 2 : 0) + (f.contact ? 3 : 0)
      + (f.s.returning ? 1 : 0) + (f.pro ? 1 : 0);
    return {
      at: f.s.started_at, source: f.s.source, campaign: f.s.campaign, device: f.s.device, os: f.s.os, country: f.s.country,
      returning: f.s.returning, days: f.s.days_since_prev, active: f.s.active_seconds, pages: f.s.pageviews,
      landing: f.s.landing_path, projects: f.projects, read: f.readProject, cv: f.cv, form: f.formSend,
      linkedin: f.linkedin, email: f.email, score, qualified: f.qualified, pro: f.pro, reads: f.reads,
      results: [...f.blocks.entries()].filter(([, b]) => b.has('resultats')).map(([id]) => id),
    };
  });

  return {
    kpis, prevKpis, series: buckets, funnel, sources, applications, campaigns, devices, browsers, countries, landings,
    projects, cardClicks, sections, scrollDepth, homeVisits: home.length, cvFrom, outbound,
    heat, officeShare: pct(office, cur.length), mission, journeys,
  };
}
