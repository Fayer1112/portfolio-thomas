// Mesure d'audience maison — logique serveur partagée (classification, anti-bots, schéma).
// Aucune donnée personnelle : pas d'IP stockée, pas d'URL de provenance complète,
// pas de User-Agent brut — seulement des catégories (appareil, OS, navigateur, pays).
import sql from '@/lib/db';

// ── Schéma : créé/migré automatiquement au premier appel (idempotent) ─────────
let schemaReady: Promise<void> | null = null;
export function ensureAnalyticsSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS analytics_sessions (
          id              VARCHAR(48) PRIMARY KEY,
          started_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_seen       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          env             VARCHAR(16) NOT NULL DEFAULT 'production',
          is_bot          BOOLEAN NOT NULL DEFAULT false,
          landing_path    VARCHAR(200),
          referrer_host   VARCHAR(120),
          source          VARCHAR(60),
          medium          VARCHAR(40),
          campaign        VARCHAR(80),
          device          VARCHAR(10),
          os              VARCHAR(20),
          browser         VARCHAR(24),
          country         CHAR(2),
          lang            VARCHAR(8),
          is_returning    BOOLEAN NOT NULL DEFAULT false,
          days_since_prev INTEGER,
          pageviews       INTEGER NOT NULL DEFAULT 0,
          active_seconds  INTEGER NOT NULL DEFAULT 0,
          engaged         BOOLEAN NOT NULL DEFAULT false
        )`;
      await sql`CREATE INDEX IF NOT EXISTS idx_asess_started ON analytics_sessions(started_at)`;
      await sql`ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS path VARCHAR(200)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id)`;
      // Les aperçus de PR et le local ne sont plus enregistrés : on efface ce qu'ils avaient laissé
      await sql`DELETE FROM analytics_events e USING analytics_sessions s WHERE s.id = e.session_id AND s.env <> 'production'`;
      await sql`DELETE FROM analytics_sessions WHERE env <> 'production'`;
    })().catch((err) => { schemaReady = null; throw err; });
  }
  return schemaReady;
}

// ── Environnement : seule la prod du vrai domaine compte ──────────────────────
// Les previews Vercel et le local écrivent dans la même base : on les étiquette
// pour pouvoir les exclure du dashboard au lieu de les mélanger à la prod.
const PROD_HOST = /(^|\.)thomas-leloup\.fr$/i;
export function detectEnv(host: string | null): string {
  const h = (host || '').split(':')[0];
  if (PROD_HOST.test(h) && (process.env.VERCEL_ENV ?? 'production') === 'production') return 'production';
  if (process.env.VERCEL_ENV === 'preview' || /vercel\.app$/i.test(h)) return 'preview';
  return 'development';
}

// ── Robots : on ne garde que les humains ─────────────────────────────────────
const BOT_UA = /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|skype|vercel|curl|wget|python|axios|node-fetch|undici|go-http|java\/|okhttp|phantom|puppeteer|playwright|selenium|ahrefs|semrush|mj12|yandex|baidu|bytespider|petal|gptbot|claudebot|claude-user|claude-searchbot|anthropic|oai-searchbot|perplexity|chatgpt-user|bingpreview|google-inspectiontool|apis-google|feedfetcher|validator/i;
export function isBotUA(ua: string | null): boolean {
  if (!ua || ua.length < 20) return true; // les vrais navigateurs envoient toujours un UA complet
  return BOT_UA.test(ua);
}

// ── Appareil / OS / navigateur : catégories grossières uniquement ─────────────
export function parseUA(ua: string) {
  const device = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? 'tablet'
    : /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua) ? 'mobile' : 'desktop';
  const os = /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
    : /Android/i.test(ua) ? 'Android'
    : /CrOS/i.test(ua) ? 'ChromeOS'
    : /Windows/i.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/i.test(ua) ? 'macOS'
    : /Linux/i.test(ua) ? 'Linux' : 'Autre';
  const browser = /LinkedInApp/i.test(ua) ? 'App LinkedIn'
    : /FBAN|FBAV|Instagram/i.test(ua) ? 'App Meta'
    : /Edg\//i.test(ua) ? 'Edge'
    : /OPR\/|Opera/i.test(ua) ? 'Opera'
    : /SamsungBrowser/i.test(ua) ? 'Samsung'
    : /Firefox|FxiOS/i.test(ua) ? 'Firefox'
    : /Chrome|CriOS/i.test(ua) ? 'Chrome'
    : /Safari/i.test(ua) ? 'Safari' : 'Autre';
  return { device, os, browser };
}

// ── Provenance : canal lisible (comme les « channel groups » de GA4) ──────────
const RULES: [RegExp, string, string][] = [
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn', 'social'],
  [/(^|\.)welcometothejungle\.(com|co)$/, 'Welcome to the Jungle', 'emploi'],
  [/(^|\.)indeed\./, 'Indeed', 'emploi'],
  [/(^|\.)hellowork\.com$/, 'HelloWork', 'emploi'],
  [/(^|\.)apec\.fr$/, 'Apec', 'emploi'],
  [/(^|\.)(francetravail\.fr|pole-emploi\.fr)$/, 'France Travail', 'emploi'],
  [/(^|\.)malt\.(fr|com)$/, 'Malt', 'emploi'],
  [/(^|\.)jobteaser\.com$/, 'JobTeaser', 'emploi'],
  [/(^|\.)(google\.[a-z.]+)$/, 'Google', 'recherche'],
  [/(^|\.)(bing\.com|duckduckgo\.com|qwant\.com|ecosia\.org|search\.yahoo\.com|search\.brave\.com|startpage\.com|lilo\.org)$/, 'Autres moteurs', 'recherche'],
  [/(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|chat\.mistral\.ai)$/, 'Assistants IA', 'ia'],
  [/(^|\.)(mail\.google\.com|outlook\.(live|office|office365)\.com|mail\.yahoo\.com|webmail\.|mail\.)/, 'E-mail', 'email'],
  [/(^|\.)(behance\.net|dribbble\.com|medium\.com|github\.com|x\.com|twitter\.com|t\.co|facebook\.com|instagram\.com|youtube\.com|reddit\.com|threads\.net|bsky\.app)$/, 'Autres réseaux', 'social'],
];
const UTM_ALIASES: Record<string, string> = {
  linkedin: 'LinkedIn', li: 'LinkedIn', wttj: 'Welcome to the Jungle', welcometothejungle: 'Welcome to the Jungle',
  indeed: 'Indeed', malt: 'Malt', apec: 'Apec', hellowork: 'HelloWork', email: 'E-mail', mail: 'E-mail',
  cv: 'CV (PDF)', candidature: 'Candidatures', google: 'Google', github: 'Autres réseaux', qr: 'QR code',
};
export function classifySource(opts: { referrerHost?: string; utmSource?: string; utmMedium?: string; ua?: string; selfHost?: string }) {
  const utm = (opts.utmSource || '').toLowerCase().trim();
  if (utm) {
    const name = UTM_ALIASES[utm] || utm.slice(0, 40).replace(/^\w/, (c) => c.toUpperCase());
    return { source: name, medium: (opts.utmMedium || 'lien tracé').toLowerCase().slice(0, 40) };
  }
  const h = (opts.referrerHost || '').toLowerCase();
  if (h && !(opts.selfHost && h.replace(/^www\./, '') === opts.selfHost.replace(/^www\./, ''))) {
    for (const [re, name, medium] of RULES) if (re.test(h)) return { source: name, medium };
    return { source: h.replace(/^www\./, '').slice(0, 60), medium: 'site référent' };
  }
  // Les applis mobiles ne transmettent pas toujours la provenance : leur navigateur intégré se trahit
  if (opts.ua && /LinkedInApp/i.test(opts.ua)) return { source: 'LinkedIn', medium: 'social' };
  return { source: 'Direct / inconnu', medium: 'direct' };
}

// ── Garde-fous d'entrée ───────────────────────────────────────────────────────
export const EVENT_TYPES = new Set([
  'pageview', 'page_leave', 'section_view', 'project_view', 'project_click', 'cv_open',
  'outbound', 'contact_click', 'contact_form_start', 'contact_form_send', 'cta_click', 'nav_click', 'mission',
  'case_block', 'case_gallery', 'next_project',
]);
// Événements qui prouvent un intérêt réel → la visite est « engagée » (définition GA4)
export const CONVERSION_TYPES = new Set(['cv_open', 'contact_form_send', 'outbound', 'contact_click', 'contact_form_start']);

export function cleanStr(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001f]/g, '').trim();
  return s ? s.slice(0, max) : null;
}
export function cleanPayload(p: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!p || typeof p !== 'object') return out;
  for (const [k, v] of Object.entries(p as Record<string, unknown>).slice(0, 8)) {
    const key = k.replace(/[^a-z_]/gi, '').slice(0, 24);
    if (!key) continue;
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.round(v);
    else if (typeof v === 'boolean') out[key] = v;
    else if (typeof v === 'string') out[key] = v.slice(0, 80);
  }
  return out;
}
