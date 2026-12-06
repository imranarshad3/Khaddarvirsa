import 'server-only';
import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { CURRENCY, PIXEL_ID } from './pixel';
import { clientIp } from './rateLimit';

const GRAPH_VERSION = process.env.META_GRAPH_API_VERSION || 'v21.0';
export const capiConfigured = () => Boolean(process.env.META_CAPI_TOKEN);

/** Logged, not thrown: these run in after(), where a throw would be swallowed and the loss invisible. */
const fail = (eventName: string, error: string) => { console.error('Conversions API', eventName, error); return { ok: false, error }; };

/** Meta requires every identifier SHA-256 hashed, after trimming and lower-casing. */
const hash = (v: string | null | undefined) =>
  v?.trim() ? crypto.createHash('sha256').update(v.trim().toLowerCase()).digest('hex') : undefined;

/** Meta matches phones in E.164 without the plus, so a Pakistani 03xxxxxxxxx becomes 923xxxxxxxxx. */
export const phoneHash = (p: string | null | undefined) => hash(p?.replace(/\D/g, '').replace(/^0/, '92'));

/** Request-scoped values the browser has but a background send does not; captured before the response is sent. */
export type CapiContext = { ip?: string; userAgent?: string; fbp?: string; fbc?: string; url?: string };

export type CapiUser = { phone?: string | null; email?: string | null; city?: string | null };

/**
 * Send one server-side event. Never throws and never blocks the caller's own work: a tracking
 * failure must not cost an order. Does nothing until META_CAPI_TOKEN is set.
 */
export async function sendCapiEvent(eventName: string, o: {
  eventId: string; user?: CapiUser; ctx?: CapiContext; custom?: Record<string, unknown>;
  actionSource?: 'website' | 'system_generated'; eventTime?: number;
}): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return { ok: false, error: 'META_CAPI_TOKEN is not set on the server.' };
  const { eventId, user, ctx, custom } = o;
  const user_data = {
    ph: phoneHash(user?.phone), em: hash(user?.email), ct: hash(user?.city?.replace(/\s/g, '')),
    country: hash('pk'), client_ip_address: ctx?.ip, client_user_agent: ctx?.userAgent, fbp: ctx?.fbp, fbc: ctx?.fbc,
  };
  const body = {
    data: [{
      event_name: eventName,
      event_time: o.eventTime ?? Math.floor(Date.now() / 1000),
      event_id: eventId, // the browser pixel sends the same id, so Meta counts the event once
      action_source: o.actionSource ?? 'website',
      ...(ctx?.url ? { event_source_url: ctx.url } : {}),
      user_data: Object.fromEntries(Object.entries(user_data).filter(([, v]) => v)),
      ...(custom ? { custom_data: { currency: CURRENCY, ...custom } } : {}),
    }],
    ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}),
  };
  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const text = await res.text();
    if (!res.ok) return fail(eventName, `Meta ${res.status}: ${text.slice(0, 300)}`);
    return { ok: true };
  } catch (e) {
    return fail(eventName, e instanceof Error ? e.message : String(e));
  }
}

/** The browser signals Meta matches on. Must be read during the request — after() has no headers. */
export async function capiContext(): Promise<CapiContext> {
  const h = await headers();
  const c = await cookies();
  return {
    ip: await clientIp(), userAgent: h.get('user-agent') ?? undefined,
    fbp: c.get('_fbp')?.value, fbc: c.get('_fbc')?.value, url: h.get('referer') ?? undefined,
  };
}
