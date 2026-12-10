export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import {
  ensureAnalyticsSchema, detectEnv, isBotUA, parseUA, classifySource,
  EVENT_TYPES, CONVERSION_TYPES, cleanStr, cleanPayload,
} from '@/lib/analytics-server';
import { computeStats, PERIODS, type Period } from '@/lib/analytics-stats';

const SID = /^[a-z0-9_]{8,48}$/i;

// POST — public : événements anonymes du site (mode exempté CNIL, refus respecté côté client)
export async function POST(req: NextRequest) {
  try {
    // même origine uniquement : personne ne peut gonfler les stats depuis un autre site
    const origin = req.headers.get('origin');
    const host = req.headers.get('host');
    if (origin) {
      try { if (new URL(origin).host !== host) return NextResponse.json({ ok: false }, { status: 403 }); }
      catch { return NextResponse.json({ ok: false }, { status: 403 }); }
    }

    const raw = await req.text();
    if (raw.length > 20000) return NextResponse.json({ ok: false }, { status: 413 });
    const body = JSON.parse(raw || '{}');
    const sid = typeof body.sid === 'string' && SID.test(body.sid) ? body.sid : null;
    if (!sid) return NextResponse.json({ ok: false }, { status: 400 });

    const events = (Array.isArray(body.events) ? body.events : []).slice(0, 30)
      .filter((e: { type?: string }) => e && EVENT_TYPES.has(String(e.type)))
      .map((e: { type: string; payload?: unknown; path?: unknown }) => ({
        type: e.type, payload: cleanPayload(e.payload), path: cleanStr(e.path, 200),
      }));

    const env = detectEnv(host);
    // Aperçus de PR (Vercel preview) et local : rien n'est enregistré
    if (env !== 'production') return NextResponse.json({ ok: true, skipped: 'env' });

    await ensureAnalyticsSchema();
    const ua = req.headers.get('user-agent') || '';
    const bot = isBotUA(ua);

    // Contexte d'arrivée (1er envoi de la visite) — uniquement des catégories
    const c = body.ctx && typeof body.ctx === 'object' ? body.ctx : null;
    const { device, os, browser } = parseUA(ua);
    const src = c ? classifySource({
      referrerHost: cleanStr(c.ref, 120) || '', utmSource: cleanStr(c.utm_source, 60) || '',
      utmMedium: cleanStr(c.utm_medium, 40) || '', ua, selfHost: (host || '').split(':')[0],
    }) : null;
    const country = (req.headers.get('x-vercel-ip-country') || '').slice(0, 2).toUpperCase() || null;
    const active = Math.max(0, Math.min(6 * 3600, Math.round(Number(body.active) || 0)));
    const nPages = events.filter((e: { type: string }) => e.type === 'pageview').length;
    const converted = events.some((e: { type: string }) => CONVERSION_TYPES.has(e.type));

    const [row] = await sql`
      INSERT INTO analytics_sessions (id, env, is_bot, landing_path, referrer_host, source, medium, campaign,
        device, os, browser, country, lang, is_returning, days_since_prev, pageviews, active_seconds, engaged)
      VALUES (${sid}, ${env}, ${bot}, ${c ? cleanStr(c.landing, 200) : null}, ${c ? cleanStr(c.ref, 120) : null},
        ${src?.source ?? null}, ${src?.medium ?? null}, ${c ? cleanStr(c.utm_campaign, 80) : null},
        ${device}, ${os}, ${browser}, ${country}, ${c ? cleanStr(c.lang, 8) : null},
        ${c ? c.returning === true : false}, ${c && Number.isFinite(c.days) ? Math.min(9999, Math.max(0, Math.round(c.days))) : null},
        ${nPages}, ${active}, ${active >= 10 || nPages >= 2 || converted})
      ON CONFLICT (id) DO UPDATE SET
        last_seen      = NOW(),
        -- le verdict robot est posé à l'arrivée : un envoi isolé ne requalifie pas une visite
        landing_path   = COALESCE(analytics_sessions.landing_path, EXCLUDED.landing_path),
        referrer_host  = COALESCE(analytics_sessions.referrer_host, EXCLUDED.referrer_host),
        source         = COALESCE(analytics_sessions.source, EXCLUDED.source),
        medium         = COALESCE(analytics_sessions.medium, EXCLUDED.medium),
        campaign       = COALESCE(analytics_sessions.campaign, EXCLUDED.campaign),
        lang           = COALESCE(analytics_sessions.lang, EXCLUDED.lang),
        pageviews      = analytics_sessions.pageviews + EXCLUDED.pageviews,
        active_seconds = GREATEST(analytics_sessions.active_seconds, EXCLUDED.active_seconds),
        engaged        = analytics_sessions.engaged OR EXCLUDED.active_seconds >= 10
                         OR analytics_sessions.pageviews + EXCLUDED.pageviews >= 2 OR ${converted}
      RETURNING is_bot`;

    // Les robots ne laissent qu'une trace de session (pour le compteur « robots filtrés »)
    if (!row?.is_bot && events.length) {
      await sql`
        INSERT INTO analytics_events (type, payload, session_id, path, created_at)
        SELECT x.type, x.payload, ${sid}, x.path, NOW()
        FROM jsonb_to_recordset(${JSON.stringify(events)}::jsonb) AS x(type text, payload jsonb, path text)`;
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Analytics POST error:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

// GET — admin : tableau de bord complet
export async function GET(req: NextRequest) {
  if (!requireAuth(req)) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });

  const raw = req.nextUrl.searchParams.get('period') ?? 'month';
  const period: Period = raw in PERIODS ? (raw as Period) : 'month';
  const cfg = PERIODS[period];
  const envs = ['production'];

  try {
    await ensureAnalyticsSchema();
    const [sessions, events, quality, legacy, firstDay] = await Promise.all([
      sql`
        SELECT id, started_at, source, medium, campaign, device, os, browser, country, is_returning AS returning,
               days_since_prev, landing_path, pageviews, active_seconds, engaged
        FROM analytics_sessions
        WHERE started_at > NOW() - ${cfg.prev}::interval AND NOT is_bot AND env = ANY(${envs})
        ORDER BY started_at DESC LIMIT 40000`,
      sql`
        SELECT e.session_id, e.type, e.payload, e.path, e.created_at
        FROM analytics_events e
        JOIN analytics_sessions s ON s.id = e.session_id
        WHERE s.started_at > NOW() - ${cfg.prev}::interval AND NOT s.is_bot AND s.env = ANY(${envs})
        ORDER BY e.created_at ASC LIMIT 150000`,
      sql`
        SELECT COUNT(*) FILTER (WHERE is_bot)::int AS bots,
               COUNT(*) FILTER (WHERE NOT is_bot AND env <> 'production')::int AS non_prod
        FROM analytics_sessions WHERE started_at > NOW() - ${cfg.range}::interval`,
      // anciennes mesures (avant cette version) : comptées à part, jamais mélangées
      sql`
        SELECT COUNT(DISTINCT e.session_id)::int AS sessions
        FROM analytics_events e
        WHERE e.created_at > NOW() - ${cfg.range}::interval
          AND NOT EXISTS (SELECT 1 FROM analytics_sessions s WHERE s.id = e.session_id)`,
      sql`SELECT MIN(started_at) AS since FROM analytics_sessions WHERE NOT is_bot AND env = 'production'`,
    ]);

    const stats = computeStats(sessions as never[], events as never[], period, new Date());
    return NextResponse.json({
      ...stats,
      period,
      quality: { ...quality[0], legacy_sessions: legacy[0]?.sessions ?? 0, since: firstDay[0]?.since ?? null },
    });
  } catch (err) {
    console.error('Analytics GET error:', err);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

// DELETE — RGPD : purge des données de plus de 13 mois
export async function DELETE(req: NextRequest) {
  if (!requireAuth(req)) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  try {
    await ensureAnalyticsSchema();
    const r = await sql`DELETE FROM analytics_events WHERE created_at < NOW() - INTERVAL '13 months' RETURNING id`;
    await sql`DELETE FROM analytics_sessions WHERE started_at < NOW() - INTERVAL '13 months'`;
    return NextResponse.json({ deleted: r.length });
  } catch {
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
