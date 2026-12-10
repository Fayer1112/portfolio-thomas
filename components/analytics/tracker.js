"use client";
/*
  Mesure d'audience maison, en mode « exempté » CNIL :
  - finalité unique : statistiques de fréquentation pour Thomas, rien n'est partagé ni recoupé ;
  - pas de cookie, pas d'IP stockée, pas d'identifiant durable : la visite porte un numéro
    aléatoire qui expire après 30 min d'inactivité (définition d'une session GA) ;
  - le visiteur peut refuser à tout moment (bandeau), Global Privacy Control est respecté ;
  - les visites de Thomas (navigateur marqué depuis le back-office), les robots
    et l'admin ne sont jamais envoyés.
*/
import { mission } from "../mission/store";

const REQUIRE_CONSENT = false;      // true = ne rien mesurer avant « Accepter »
const SESSION_KEY = "tl_an_session";
const SEEN_KEY = "tl_an_seen";      // date de la dernière visite (pour « visiteur revenu »)
const IGNORE_KEY = "tl_an_ignore";  // posé par le back-office : ce navigateur n'est plus compté
const CONSENT_KEY = "tl_cookie_consent";
const IDLE_MS = 30 * 60 * 1000;
const ENDPOINT = "/api/analytics";

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

let installed = false;
let session = null;       // { sid, last, active, ctxSent }
let ctx = null;           // contexte d'arrivée, envoyé une fois par visite
let queue = [];
let flushTimer = null;
let page = null;          // page vue en cours : { pv, path, active, scroll }
let lastActivity = 0;
let sectionObs = null;
const sentOnce = new Set();

// ── Qui ne doit pas être compté ─────────────────────────────────────────────
export function isIgnored() { return ls.get(IGNORE_KEY) === "1"; }
export function setIgnored(on) { on ? ls.set(IGNORE_KEY, "1") : ls.del(IGNORE_KEY); }

// Seul le vrai site compte : aperçus de PR (vercel.app), local et autres domaines ne mesurent rien
const PROD_HOST = /(^|\.)thomas-leloup\.fr$/i;

function enabled() {
  if (typeof window === "undefined") return false;
  if (!PROD_HOST.test(window.location.hostname)) return false;
  if (isIgnored()) return false;
  if (navigator.webdriver) return false;                       // navigateurs automatisés (Playwright, Selenium…)
  if (/HeadlessChrome|Playwright|Puppeteer|Lighthouse/i.test(navigator.userAgent)) return false;
  if (navigator.globalPrivacyControl === true) return false;   // refus exprimé par le navigateur
  if (window.location.hash === "#admin") return false;
  const c = ls.get(CONSENT_KEY);
  if (c === "declined") return false;
  return REQUIRE_CONSENT ? c === "accepted" : true;
}

// ── Visite (session) ────────────────────────────────────────────────────────
const rid = () => "v_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function loadSession() {
  const now = Date.now();
  if (session && now - session.last < IDLE_MS) return session;
  let s = null;
  try { s = JSON.parse(ls.get(SESSION_KEY) || "null"); } catch {}
  if (!s || !s.sid || now - s.last > IDLE_MS) {
    s = { sid: rid(), last: now, active: 0, ctxSent: false };
    ctx = buildContext();
  }
  session = s;
  return s;
}
function saveSession() { if (session) { session.last = Date.now(); ls.set(SESSION_KEY, JSON.stringify(session)); } }
export function getSessionId() { return loadSession().sid; }

function buildContext() {
  const url = new URL(window.location.href);
  let refHost = "";
  try { refHost = document.referrer ? new URL(document.referrer).hostname : ""; } catch {}
  if (refHost === window.location.hostname) refHost = "";
  const prev = Number(ls.get(SEEN_KEY)) || 0;
  const days = prev ? Math.floor((Date.now() - prev) / 86400000) : null;
  ls.set(SEEN_KEY, String(Date.now()));
  const utm = (k) => url.searchParams.get("utm_" + k) || "";
  const c = {
    landing: url.pathname.slice(0, 200),
    ref: refHost.slice(0, 120),
    utm_source: utm("source").slice(0, 60),
    utm_medium: utm("medium").slice(0, 40),
    utm_campaign: utm("campaign").slice(0, 80),
    lang: (navigator.language || "").slice(0, 8),
    // revenu si déjà venu (moins de 13 mois, durée max de la CNIL), hors même visite
    returning: !!prev && Date.now() - prev > IDLE_MS && Date.now() - prev < 395 * 86400000,
    days,
  };
  // on nettoie l'URL : les liens tracés ne restent pas dans la barre d'adresse
  if ([...url.searchParams.keys()].some((k) => k.startsWith("utm_"))) {
    ["source", "medium", "campaign", "content", "term"].forEach((k) => url.searchParams.delete("utm_" + k));
    try { window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash); } catch {}
  }
  return c;
}

// ── Envoi groupé ────────────────────────────────────────────────────────────
function push(type, payload = {}, path) {
  if (!enabled()) return;
  const s = loadSession();
  queue.push({ type, payload, path: (path || window.location.pathname).slice(0, 200) });
  saveSession();
  if (queue.length >= 20) flush();
  else { clearTimeout(flushTimer); flushTimer = setTimeout(flush, 1500); }
  return s;
}

function flush(useBeacon = false) {
  clearTimeout(flushTimer);
  if (!session || (!queue.length && !useBeacon)) return;
  if (!enabled()) { queue = []; return; }
  const body = { sid: session.sid, active: Math.round(session.active), events: queue.splice(0, 30) };
  if (!session.ctxSent) { body.ctx = ctx || buildContext(); session.ctxSent = true; saveSession(); }
  const data = JSON.stringify(body);
  try {
    if (useBeacon && navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, new Blob([data], { type: "text/plain" }));
    } else {
      fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain" }, body: data, keepalive: true }).catch(() => {});
    }
  } catch {}
  if (queue.length) flush(useBeacon);
}

// ── Pages vues, temps actif, profondeur de lecture ─────────────────────────
function scrollPct() {
  const h = document.documentElement.scrollHeight;
  if (!h) return 0;
  return Math.min(100, Math.round(((window.scrollY + window.innerHeight) / h) * 100));
}

function closePage(beacon = false) {
  if (!page) return;
  const sig = `${Math.round(page.active)}:${page.scroll}`;
  if ((page.active >= 1 || page.scroll > 0) && page.sent !== sig) {
    page.sent = sig;
    push("page_leave", { pv: page.pv, active: Math.round(page.active), scroll: page.scroll }, page.path);
  }
  if (beacon) flush(true);
}

function startPage(path) {
  if (page && page.path === path) return;
  closePage();
  page = { pv: Math.random().toString(36).slice(2, 9), path, active: 0, scroll: 0 };
  if (!enabled()) return;
  push("pageview", {}, path);
  setTimeout(() => { observeSections(); observeCaseBlocks(); }, 1200);
}

export function pageview(path = window.location.pathname) { startPage(path); }

function observeSections() {
  if (sectionObs) sectionObs.disconnect();
  if (!page) return;
  const path = page.path;
  const secs = [...document.querySelectorAll("section[id]")];
  if (!secs.length) return;
  const timers = new Map();
  sectionObs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = e.target.id;
      const key = path + "#" + id;
      const big = e.intersectionRatio >= 0.35 || e.intersectionRect.height >= window.innerHeight * 0.5;
      if (e.isIntersecting && big && !sentOnce.has(key) && !timers.has(id)) {
        timers.set(id, setTimeout(() => {
          timers.delete(id);
          if (sentOnce.has(key) || !page || page.path !== path) return;
          sentOnce.add(key);
          push("section_view", { section: id, idx: secs.indexOf(e.target) + 1, n: secs.length }, path);
        }, 1000));
      } else if (!big && timers.has(id)) { clearTimeout(timers.get(id)); timers.delete(id); }
    }
  }, { threshold: [0, 0.2, 0.35, 0.5, 0.75] });
  secs.forEach((s) => sectionObs.observe(s));
}

// ── Études de cas : quels blocs sont vraiment lus ──────────────────────────
// Un bloc compte après 1,5 s à l'écran (même règle de taille que les sections).
// Ça dit si le recruteur arrive jusqu'aux résultats ou s'arrête au problème.
const projectOf = (path = window.location.pathname) => (path.startsWith("/projets/") ? path.slice(9).split("/")[0].slice(0, 60) : "");
let blockObs = null;
function observeCaseBlocks() {
  if (blockObs) { blockObs.disconnect(); blockObs = null; }
  if (!page) return;
  const path = page.path;
  const project = projectOf(path);
  if (!project) return;
  const blocks = [
    ...document.querySelectorAll("#pds-gallery, .pd-block[aria-labelledby], .pd-cta"),
  ];
  if (!blocks.length) return;
  const nameOf = (el) => el.id === "pds-gallery" ? "galerie"
    : el.classList.contains("pd-cta") ? "fin"
    : (el.getAttribute("aria-labelledby") || "").replace(/^pds-/, "").slice(0, 24) || "bloc";
  const timers = new Map();
  blockObs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const block = nameOf(e.target);
      const key = path + "@" + block;
      const big = e.intersectionRatio >= 0.35 || e.intersectionRect.height >= window.innerHeight * 0.5;
      if (e.isIntersecting && big && !sentOnce.has(key) && !timers.has(block)) {
        timers.set(block, setTimeout(() => {
          timers.delete(block);
          if (sentOnce.has(key) || !page || page.path !== path) return;
          sentOnce.add(key);
          push("case_block", { project, block, idx: blocks.indexOf(e.target) + 1, n: blocks.length }, path);
        }, 1500));
      } else if (!big && timers.has(block)) { clearTimeout(timers.get(block)); timers.delete(block); }
    }
  }, { threshold: [0, 0.2, 0.35, 0.5, 0.75] });
  blocks.forEach((b) => blockObs.observe(b));
}

// ── Clics : CV, LinkedIn, e-mail, liens sortants — où qu'ils soient ─────────
function zoneOf(el) {
  if (el.closest(".mp, [class*='ms-']")) return "mission";
  if (el.closest("nav, header")) return "nav";
  const sec = el.closest("section[id]");
  if (sec) return sec.id;
  if (el.closest("footer")) return "footer";
  if (el.closest(".pd-page")) return "projet";
  return "autre";
}

function onClick(e) {
  // Étude de cas : ouverture de la galerie, passage au projet suivant
  if (e.target.closest?.(".pd-img-strip-item, .pd-img-more")) {
    const project = projectOf();
    if (project && !sentOnce.has("gal:" + project + ":" + session?.sid)) {
      sentOnce.add("gal:" + project + ":" + loadSession().sid);
      push("case_gallery", { project });
    }
    return;
  }
  if (e.target.closest?.(".pd-next")) return push("next_project", { from: projectOf() });
  const a = e.target.closest?.("a[href]");
  if (!a) return;
  const href = a.getAttribute("href") || "";
  const from = zoneOf(a);
  if (/\/api\/cv|\.pdf($|\?)/i.test(href)) return push("cv_open", { from });
  if (/^mailto:/i.test(href)) return push("outbound", { kind: "email", from });
  if (/^tel:/i.test(href)) return push("outbound", { kind: "tel", from });
  let u;
  try { u = new URL(href, window.location.href); } catch { return; }
  if (!/^https?:$/.test(u.protocol) || u.hostname === window.location.hostname) return;
  const host = u.hostname.replace(/^www\./, "");
  const kind = /linkedin\.com$|lnkd\.in$/.test(host) ? "linkedin" : "site";
  push("outbound", { kind, host: host.slice(0, 60), from });
}

function onFocus(e) {
  const t = e.target;
  if (!t?.closest || !t.closest(".cform-wrap") || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
  if (sentOnce.has("form_start:" + session?.sid)) return;
  sentOnce.add("form_start:" + loadSession().sid);
  push("contact_form_start", {});
}

// ── API utilisée par le site ───────────────────────────────────────────────
// Les appels historiques (onTrack) restent valides ; ceux que la délégation
// de clics capte déjà sont ignorés pour ne pas compter deux fois.
export function track(type, payload = {}) {
  if (type === "visit") return;
  if (type === "cta_click" && /_cv$/.test(payload.label || "")) return;
  // e-mail / LinkedIn (menu, terminal de contact…) : déjà comptés par la délégation de clics
  if (type === "contact_click" && /^(email|linkedin)(_|$)/.test(payload.label || "")) return;
  push(type, payload);
}

export function setConsent(state) {
  if (state === "declined") { queue = []; ls.del(SESSION_KEY); session = null; return; }
  if (state === "accepted" && REQUIRE_CONSENT) { const p = page?.path; page = null; if (p) startPage(p); }
}

export function initTracker() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  // ?notrack=1 : marque ce navigateur comme « non compté » (vérifications, tests, autre appareil)
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.get("notrack") === "1") {
      setIgnored(true);
      u.searchParams.delete("notrack");
      window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    }
  } catch {}
  lastActivity = Date.now();

  // page_leave est cumulatif (même pv) : le dashboard garde la valeur max par page vue
  // Navigation interne (le site change d'URL sans recharger)
  const wrap = (fn) => function (...args) { const r = fn.apply(this, args); setTimeout(() => startPage(window.location.pathname), 0); return r; };
  window.history.pushState = wrap(window.history.pushState);
  window.addEventListener("popstate", () => startPage(window.location.pathname));

  // Temps actif : onglet visible ET une interaction dans les 30 dernières secondes
  const mark = () => { lastActivity = Date.now(); };
  ["scroll", "keydown", "pointerdown", "pointermove", "touchstart", "wheel"].forEach((ev) =>
    window.addEventListener(ev, mark, { passive: true, capture: true }));
  setInterval(() => {
    if (document.visibilityState !== "visible" || Date.now() - lastActivity > 30000 || !enabled()) return;
    const s = loadSession();
    s.active += 1;
    if (page) { page.active += 1; page.scroll = Math.max(page.scroll, scrollPct()); }
    if (Math.round(s.active) % 15 === 0) saveSession();
  }, 1000);
  window.addEventListener("scroll", () => { if (page) page.scroll = Math.max(page.scroll, scrollPct()); }, { passive: true });

  document.addEventListener("click", onClick, true);
  document.addEventListener("focusin", onFocus, true);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") closePage(true); });
  window.addEventListener("pagehide", () => closePage(true));

  // Gamification : jusqu'où vont les visiteurs dans la mission
  mission.on((evt) => {
    if (evt.type === "step") push("mission", { step: evt.step, done: evt.done });
    if (evt.type === "launched") push("mission", { step: "launched", boosted: !!evt.boosted });
  });

  startPage(window.location.pathname);
}
