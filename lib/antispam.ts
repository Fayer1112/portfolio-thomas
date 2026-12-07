import { createHash } from 'crypto';
import type { NextRequest } from 'next/server';

/*
  Protection du formulaire de contact, sans captcha ni service tiers :
  1. champ piège (honeypot) invisible pour les humains ;
  2. délai minimum de remplissage (un bot remplit en moins d'une seconde) ;
  3. limitation de débit par adresse IP (stockée hachée, jamais en clair) ;
  4. filtres de contenu (liens en masse, nom qui contient un lien, texte répété).
  Un bot repéré par 1, 2 ou 4 reçoit une réponse « succès » : il ne sait pas qu'il a été filtré.
*/

export const MIN_FILL_MS = 3000;
const WINDOW_SHORT_MS = 10 * 60 * 1000;
const MAX_SHORT = 3;   // 3 messages par tranche de 10 minutes
const WINDOW_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAY = 8;     // 8 messages par jour et par IP

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  return (fwd ? fwd.split(',')[0] : req.headers.get('x-real-ip') || 'unknown').trim();
}

export function hashIp(ip: string): string {
  const salt = process.env.JWT_SECRET || process.env.CONTACT_SALT || 'portfolio';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

/** Renvoie la raison du rejet, ou null si le contenu semble humain. */
export function contentFlag(name: string, message: string): string | null {
  const links = (message.match(/https?:\/\/|www\./gi) || []).length;
  if (links > 2) return 'links';
  if (/https?:\/\/|www\.|<a\s|\[url/i.test(name)) return 'name-link';
  if (/\[url=|<a\s+href/i.test(message)) return 'markup';
  if (/(.)\1{14,}/.test(message)) return 'repeat';
  const letters = message.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  if (letters.length < 10) return 'no-text';
  return null;
}

// Repli en mémoire si la base est injoignable (par instance, donc approximatif).
const memory = new Map<string, number[]>();

async function hitsFromDb(key: string, now: number): Promise<number[] | null> {
  try {
    const { default: sql } = await import('@/lib/db');
    await sql`CREATE TABLE IF NOT EXISTS contact_attempts (ip_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
    await sql`DELETE FROM contact_attempts WHERE created_at < NOW() - INTERVAL '1 day'`;
    const rows = await sql`SELECT created_at FROM contact_attempts WHERE ip_hash = ${key}`;
    await sql`INSERT INTO contact_attempts (ip_hash) VALUES (${key})`;
    return [...rows.map((r) => new Date(r.created_at as string).getTime()), now];
  } catch (e) {
    console.error('contact rate limit (db):', e);
    return null;
  }
}

/** Enregistre la tentative et renvoie true si la limite est dépassée. */
export async function isRateLimited(req: NextRequest): Promise<boolean> {
  const now = Date.now();
  const key = hashIp(clientIp(req));
  let hits = await hitsFromDb(key, now);
  if (!hits) {
    hits = (memory.get(key) || []).filter((t) => now - t < WINDOW_DAY_MS);
    hits.push(now);
    memory.set(key, hits);
  }
  const short = hits.filter((t) => now - t < WINDOW_SHORT_MS).length;
  const day = hits.filter((t) => now - t < WINDOW_DAY_MS).length;
  return short > MAX_SHORT || day > MAX_DAY;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
