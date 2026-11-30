import 'server-only';
import { headers } from 'next/headers';
import { db } from './db';

function isValidIp(ip: string): boolean {
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    return ip.split('.').every((part) => {
      const n = Number(part);
      return n >= 0 && n <= 255;
    });
  }
  return /^[0-9a-fA-F:]{2,39}$/.test(ip);
}

/** Visitor IP as reported by trusted edge/proxy headers to mitigate spoofing. */
export async function clientIp() {
  const h = await headers();
  const vercelIp = h.get('x-vercel-forwarded-for')?.split(',')[0].trim();
  if (vercelIp && isValidIp(vercelIp)) return vercelIp;

  const realIp = h.get('x-real-ip')?.trim();
  if (realIp && isValidIp(realIp)) return realIp;

  const forwarded = h.get('x-forwarded-for')?.split(',')[0].trim();
  if (forwarded && isValidIp(forwarded)) return forwarded;

  return 'local';
}

/**
 * Counts one attempt for `key` in a fixed window and returns the count so far.
 * Stored in the database so every server instance shares the same counters.
 */
export async function hit(key: string, windowSec: number) {
  const now = Math.floor(Date.now() / 1000);
  const row = (await db().prepare(`INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET
      count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
      reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
    RETURNING count`).get(key, now + windowSec, now, now)) as { count: number };
  if (Math.random() < 0.02) await db().prepare('DELETE FROM rate_limits WHERE reset_at <= ?').run(now);
  return Number(row.count);
}

/** Current count for `key` without adding to it (0 once its window has passed). */
export async function peek(key: string) {
  const row = (await db().prepare('SELECT count FROM rate_limits WHERE key = ? AND reset_at > ?')
    .get(key, Math.floor(Date.now() / 1000))) as { count: number } | undefined;
  return Number(row?.count ?? 0);
}

/** Clears the rate limit counter for a given key (e.g. on successful authentication). */
export async function clearRateLimit(key: string) {
  await db().prepare('DELETE FROM rate_limits WHERE key = ?').run(key);
}
