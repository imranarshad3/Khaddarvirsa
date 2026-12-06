import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { capiConfigured, phoneHash, sendCapiEvent } from './capi';

const sha = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

async function runTests() {
  // A missing token must be a quiet no-op, not a crash in the order path.
  delete process.env.META_CAPI_TOKEN;
  const real = global.fetch;
  let called = false;
  global.fetch = (async () => { called = true; return new Response('{}'); }) as typeof fetch;
  const off = await sendCapiEvent('Purchase', { eventId: 'KK1' });
  assert.equal(off.ok, false);
  assert.equal(called, false, 'no token must mean no request');
  assert.equal(capiConfigured(), false);

  // Meta only matches E.164 without the plus, so a local 03xx number must become 923xx.
  assert.equal(phoneHash('0300 123 4567'), sha('923001234567'));
  assert.equal(phoneHash('+92 300 1234567'), sha('923001234567'));
  assert.equal(phoneHash(''), undefined);
  assert.equal(phoneHash(null), undefined);

  process.env.META_CAPI_TOKEN = 'test-token';
  process.env.META_TEST_EVENT_CODE = 'TESTCODE';
  type Ev = { event_name: string; event_time: number; event_id: string; action_source: string;
    user_data: Record<string, string | undefined>; custom_data: Record<string, string | number> };
  let sent: { url: string; body: { test_event_code?: string; data: Ev[] } } | null = null;
  global.fetch = (async (url: string, init: RequestInit) => {
    sent = { url: String(url), body: JSON.parse(String(init.body)) };
    return new Response('{"events_received":1}', { status: 200 });
  }) as unknown as typeof fetch;

  const res = await sendCapiEvent('Purchase', {
    eventId: 'KK0123456789',
    user: { phone: '03009998877', email: ' Buyer@Example.COM ', city: 'Lahore' },
    ctx: { ip: '1.2.3.4', userAgent: 'UA', fbp: 'fb.1.2.3', url: 'https://x/checkout' },
    custom: { value: 4200, content_ids: ['30'] },
  });
  assert.equal(res.ok, true);
  const ev = sent!.body.data[0];
  assert.ok(sent!.url.includes('/2206079690114636/events'), 'posts to the pixel');
  assert.equal(sent!.body.test_event_code, 'TESTCODE');
  assert.equal(ev.event_name, 'Purchase');
  assert.equal(ev.event_id, 'KK0123456789', 'order number is the dedupe key');
  assert.equal(ev.action_source, 'website');
  assert.equal(ev.user_data.ph, sha('923009998877'));
  assert.equal(ev.user_data.em, sha('buyer@example.com'), 'trimmed and lower-cased');
  assert.equal(ev.user_data.country, sha('pk'));
  assert.equal(ev.user_data.client_ip_address, '1.2.3.4');
  assert.equal(ev.user_data.fbc, undefined, 'empty identifiers are dropped, not sent blank');
  assert.equal(ev.custom_data.currency, 'PKR');
  assert.equal(ev.custom_data.value, 4200);
  assert.ok(ev.event_time > 1700000000, 'seconds, not milliseconds');

  // Meta's errors must come back as a value; the caller runs inside after() and cannot catch a throw.
  global.fetch = (async () => new Response('{"error":{"message":"bad token"}}', { status: 400 })) as typeof fetch;
  const bad = await sendCapiEvent('Purchase', { eventId: 'KK2' });
  assert.equal(bad.ok, false);
  assert.ok(bad.error!.includes('400'), bad.error);

  global.fetch = (async () => { throw new Error('network down'); }) as typeof fetch;
  const down = await sendCapiEvent('Purchase', { eventId: 'KK3' });
  assert.deepEqual(down, { ok: false, error: 'network down' });

  global.fetch = real;
  console.log('capi tests passed');
}

runTests();
