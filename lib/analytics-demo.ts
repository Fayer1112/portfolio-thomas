// Jeu de données FICTIF pour prévisualiser le dashboard.
// Généré dans le navigateur, jamais écrit en base : aucune pollution possible de la prod.
import { computeStats, PERIODS, type Period } from './analytics-stats';

// Générateur pseudo-aléatoire déterministe : la démo est identique à chaque chargement
function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
}

const SOURCES: [string, string, number, number][] = [
  // nom, medium, part du trafic, propension à s'engager
  ['LinkedIn', 'social', 0.36, 0.68],
  ['Direct / inconnu', 'direct', 0.27, 0.45],
  ['Google', 'recherche', 0.12, 0.55],
  ['Welcome to the Jungle', 'emploi', 0.1, 0.74],
  ['E-mail', 'email', 0.06, 0.85],
  ['Malt', 'emploi', 0.04, 0.6],
  ['Assistants IA', 'ia', 0.03, 0.5],
  ['behance.net', 'social', 0.02, 0.4],
];
const PROJECTS = ['maif', 'cabin', 'sncf', 'crewline', 'recours'];
const READ_PROB: Record<string, number> = { maif: 0.62, cabin: 0.34, sncf: 0.12, crewline: 0.3, recours: 0.45 };
const BLOCKS = ['galerie', 'probleme', 'demarche', 'decisions', 'resultats', 'apprentissages', 'fin'];
const SECTIONS = ['hero', 'presentation', 'expertise', 'parcours', 'projets', 'ia', 'testimonials', 'launchpad', 'contact'];
const HOURS = [8, 9, 9, 10, 10, 11, 11, 13, 14, 14, 15, 16, 16, 17, 18, 20, 21, 22];

export function generateDemo(period: Period, now = new Date()) {
  const r = rng(42 + Object.keys(PERIODS).indexOf(period));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const span = PERIODS[period].ms * 2; // période + période précédente (pour les tendances)
  const perDay = period === 'day' ? 9 : 6;
  const total = Math.min(1800, Math.round((span / 864e5) * perDay));
  const sessions: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];

  for (let i = 0; i < total; i++) {
    let x = r(), src = SOURCES[0];
    for (const s of SOURCES) { if ((x -= s[2]) <= 0) { src = s; break; } }
    const [source, medium, , quality] = src;
    // un peu plus de trafic sur la période en cours, pour une tendance visible
    const age = Math.pow(r(), 1.15) * span;
    const start = new Date(now.getTime() - age);
    if (period !== 'day') start.setUTCHours(pick(HOURS) - 1, Math.floor(r() * 60));
    if (start > now) start.setTime(now.getTime() - r() * 36e5);
    const weekend = [0, 6].includes(start.getUTCDay());
    const device = r() < 0.6 ? 'desktop' : r() < 0.92 ? 'mobile' : 'tablet';
    const engaged = r() < quality * (device === 'mobile' ? 0.62 : 1) * (weekend ? 0.8 : 1);
    const id = `demo_${i}`;
    const landing = r() < 0.84 ? '/' : `/projets/${r() < 0.7 ? 'maif' : 'cabin'}`;
    const evs: [string, Record<string, unknown>, string][] = [['pageview', {}, landing]];
    let active = engaged ? Math.round(25 + r() * r() * 420) : Math.round(1 + r() * 8);
    let pages = 1;

    if (landing === '/') {
      const depth = engaged ? (r() < 0.45 ? SECTIONS.length : 2 + Math.floor(r() * 5)) : 1 + Math.floor(r() * 2);
      SECTIONS.slice(0, depth).forEach((s, k) => evs.push(['section_view', { section: s, idx: k + 1, n: SECTIONS.length }, '/']));
      evs.push(['page_leave', { pv: 'h', active: Math.round(active * 0.4), scroll: Math.min(100, Math.round((depth / SECTIONS.length) * 100)) }, '/']);
    }
    const opened: string[] = [];
    if (engaged && (landing !== '/' || r() < 0.62)) {
      const list = landing === '/' ? [...PROJECTS].sort(() => r() - 0.5).slice(0, r() < 0.55 ? 1 : r() < 0.8 ? 2 : 3) : [landing.slice(9)];
      // les projets en tête de grille sont plus ouverts
      if (landing === '/' && r() < 0.5) list[0] = r() < 0.6 ? 'maif' : 'cabin';
      for (const p of [...new Set(list)]) {
        opened.push(p); pages++;
        if (landing === '/') { evs.push(['project_click', { project: p }, '/']); evs.push(['pageview', {}, `/projets/${p}`]); }
        evs.push(['project_view', { project: p }, `/projets/${p}`]);
        const read = r() < READ_PROB[p];
        const a = read ? 70 + Math.round(r() * 160) : 8 + Math.round(r() * 35);
        active += a;
        // blocs vus : un lecteur va jusqu'aux résultats (souvent jusqu'à la fin), un survol s'arrête tôt
        const reach = read ? (r() < 0.55 ? BLOCKS.length : 4 + Math.floor(r() * 2)) : 1 + Math.floor(r() * 3);
        BLOCKS.slice(0, reach).forEach((b, k) => { if (b !== 'decisions' || p !== 'sncf') evs.push(['case_block', { project: p, block: b, idx: k + 1, n: BLOCKS.length }, `/projets/${p}`]); });
        if (r() < (read ? 0.45 : 0.12)) evs.push(['case_gallery', { project: p }, `/projets/${p}`]);
        if (read && r() < 0.18) evs.push(['next_project', { from: p }, `/projets/${p}`]);
        evs.push(['page_leave', { pv: `p${p}`, active: a, scroll: read ? 78 + Math.round(r() * 22) : 12 + Math.round(r() * 50) }, `/projets/${p}`]);
      }
    }
    const cv = engaged && r() < (opened.length ? 0.33 : 0.07);
    if (cv) evs.push(['cv_open', { from: pick(['nav', 'nav', 'projet', 'mission', 'hero']) }, opened[0] ? `/projets/${opened[0]}` : '/']);
    if (engaged && r() < 0.11) evs.push(['contact_form_start', {}, '/']);
    if (cv && r() < 0.22) evs.push(['contact_form_send', { subject: 'CDI' }, '/']);
    if (engaged && r() < 0.07) evs.push(['outbound', { kind: 'linkedin', from: 'contact' }, '/']);
    if (engaged && r() < 0.04) evs.push(['outbound', { kind: 'email', from: 'contact' }, '/']);
    if (engaged && r() < 0.03) evs.push(['outbound', { kind: 'site', host: 'dribbble.com', from: 'footer' }, '/']);
    if (engaged && r() < 0.3) evs.push(['mission', { step: 'explore', done: 1 }, '/']);
    if (engaged && r() < 0.05) evs.push(['mission', { step: 'launched' }, '/']);

    const returning = r() < (engaged ? 0.16 : 0.06);
    sessions.push({
      id, started_at: start.toISOString(), source, medium,
      // noms d'entreprises inventés pour la démo
      campaign: source === 'Welcome to the Jungle' && r() < 0.5 ? pick(['studio-nova', 'agence-horizon'])
        : source === 'E-mail' && r() < 0.7 ? pick(['mutuelle-ouest', 'banque-atlas', 'editeur-lumen'])
        : source === 'LinkedIn' && r() < 0.06 ? 'relance-octobre' : null,
      device, os: device === 'desktop' ? pick(['Windows', 'Windows', 'macOS']) : pick(['iOS', 'Android']),
      browser: source === 'LinkedIn' && device === 'mobile' ? 'App LinkedIn' : pick(['Chrome', 'Chrome', 'Safari', 'Edge', 'Firefox']),
      country: r() < 0.84 ? 'FR' : pick(['BE', 'CH', 'CA', 'LU']), returning, days_since_prev: returning ? 1 + Math.floor(r() * 20) : null,
      landing_path: landing, pageviews: pages, active_seconds: active, engaged: engaged || opened.length > 0,
    });
    evs.forEach(([type, payload, path], k) => events.push({
      session_id: id, type, payload, path, created_at: new Date(start.getTime() + k * 9000).toISOString(),
    }));
  }

  sessions.sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)));
  const stats = computeStats(sessions as never[], events as never[], period, now);
  return {
    ...stats, period, env: 'production', demo: true,
    quality: { bots: Math.round(total * 0.18), non_prod: 7, legacy_sessions: 0, since: new Date(now.getTime() - span).toISOString() },
  };
}

export const DEMO_FEEDBACK = {
  total: 4, average: 4.5,
  items: [
    { id: 1, rating: 5, message: "Études de cas très claires, on comprend vite ton rôle.", created_at: new Date(Date.now() - 2 * 864e5).toISOString() },
    { id: 2, rating: 4, message: "Belle intro, un peu longue sur mobile.", created_at: new Date(Date.now() - 6 * 864e5).toISOString() },
    { id: 3, rating: 5, message: null, created_at: new Date(Date.now() - 11 * 864e5).toISOString() },
    { id: 4, rating: 4, message: "J'aurais aimé voir le CV plus tôt.", created_at: new Date(Date.now() - 19 * 864e5).toISOString() },
  ],
};
