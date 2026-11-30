import assert from 'node:assert/strict';
import { db } from './db';
import { getSettings, saveSettings } from './settings';
import { customerConfirmationEmail, notifyNewOrder, orderAlertHtml, orderAlertText, orderTemplateParams, recentNotifications } from './notify';
import { waNumber, waParam } from './whatsapp';
import { orderByNumber } from './orders';

// Fake credentials: every outgoing call is intercepted below, nothing leaves the machine.
process.env.RESEND_API_KEY = 'test-resend-key';
process.env.RESEND_FROM_EMAIL = 'Shop <orders@test.local>';
process.env.WHATSAPP_ACCESS_TOKEN = 'test-wa-token';
process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
process.env.WHATSAPP_TEMPLATE_NAME = 'order_alert';
process.env.WHATSAPP_TEMPLATE_LANGUAGE = 'en_US';

const NUMBER = 'TESTNOTIFY1';
type Call = { url: string; body: Record<string, unknown> };
let calls: Call[] = [];
let failNext = false;

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = String(input);
  if (!/api\.resend\.com|graph\.facebook\.com/.test(url)) return realFetch(input as string, init);
  calls.push({ url, body: JSON.parse(String(init?.body ?? '{}')) });
  if (failNext) return new Response(JSON.stringify({ error: { message: 'Simulated outage', code: 500 } }), { status: 500 });
  return new Response(JSON.stringify({ id: 'msg_test', messages: [{ id: 'wamid.test' }] }), { status: 200 });
}) as typeof fetch;

const resendCalls = () => calls.filter((c) => c.url.includes('resend'));
const waCalls = () => calls.filter((c) => c.url.includes('graph.facebook'));
const logFor = async (channel: string) => (await recentNotifications(30)).find((r) => r.order_number === NUMBER && r.channel === channel);

async function seedOrder() {
  await db().prepare('DELETE FROM notification_log WHERE order_number = ?').run(NUMBER);
  await db().prepare('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE number = ?)').run(NUMBER);
  await db().prepare('DELETE FROM orders WHERE number = ?').run(NUMBER);
  await db().prepare(`INSERT INTO orders (number, name, phone, email, city, address, remarks, payment_method, subtotal, discount, shipping, total, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'cod', 4000, 0, 200, 4200, 'pending')`)
    .run(NUMBER, '<b>Ayesha</b> & Co', '03001234567', 'buyer@test.local', 'Lahore', '12 Mall Road', null);
  const id = Number(((await db().prepare('SELECT id FROM orders WHERE number = ?').get(NUMBER)) as { id: number }).id);
  await db().prepare('INSERT INTO order_items (order_id, product_id, title, code, unit_price, qty) VALUES (?, NULL, ?, ?, 2000, 2)')
    .run(id, 'Khaddar Suit', 'KV-01');
}

async function runTests() {
  console.log('--- Running Order Notification Test Suite ---');
  const before = await getSettings();
  await seedOrder();

  console.log('Test 1: number and parameter normalisation...');
  assert.equal(waNumber('0300 123 4567'), '923001234567', 'local 03xx becomes 923xx');
  assert.equal(waNumber('+92 300 1234567'), '923001234567', 'punctuation and + are stripped');
  assert.equal(waNumber(''), '', 'empty stays empty');
  assert.equal(waParam('two\nlines    spaced'), 'two lines spaced', 'Meta rejects newlines and 4+ spaces in parameters');
  assert.equal(waParam(''), '-', 'empty parameters are not allowed by Meta');

  console.log('Test 2: template parameters follow the documented order...');
  const order = (await orderByNumber(NUMBER))!;
  const params = orderTemplateParams(order);
  assert.equal(params.length, 6);
  assert.equal(params[0], NUMBER);
  assert.equal(params[3], 'Rs 4,200');
  assert.equal(params[5], 'pending');

  console.log('Test 3: customer text is escaped in the HTML email...');
  const html = orderAlertHtml(order, 'Khaddar Virsa');
  assert.ok(html.includes('&lt;b&gt;Ayesha&lt;/b&gt; &amp; Co'), 'customer name must be HTML-escaped');
  assert.ok(!html.includes('<b>Ayesha</b>'), 'raw customer HTML must never reach the email');
  assert.ok(orderAlertText(order, 'x').includes('Total: Rs 4,200'), 'plain-text alert still carries the total');
  assert.ok(html.includes('Cash on Delivery'), 'the payment label comes from PAYMENT_METHODS');
  const epOrder = { ...order, payment_method: 'easypaisa' as const };
  assert.ok(orderAlertHtml(epOrder, 'Khaddar Virsa').includes('Easypaisa'), 'an Easypaisa order must not be labelled bank transfer');
  assert.ok(customerConfirmationEmail(epOrder, 'x').includes('Payment Method: Easypaisa'), 'the customer receipt names the method they picked');

  console.log('Test 4: both channels send when enabled...');
  await saveSettings({
    notify_email_enabled: true, notify_email_to: 'admin@test.local',
    notify_whatsapp_enabled: true, notify_whatsapp_to: '923009998877',
  });
  calls = [];
  await notifyNewOrder(NUMBER);
  assert.equal(resendCalls().length, 2, 'admin alert + customer receipt');
  assert.equal(waCalls().length, 1, 'one WhatsApp template message');
  assert.equal(waCalls()[0].body.to, '923009998877');
  assert.equal((waCalls()[0].body.template as { name: string }).name, 'order_alert');
  assert.equal((await logFor('email_admin'))?.status, 'sent');
  assert.equal((await logFor('whatsapp_admin'))?.status, 'sent');
  assert.equal((await logFor('email_customer'))?.recipient, 'buyer@test.local');

  console.log('Test 5: a repeated call sends nothing twice...');
  calls = [];
  await notifyNewOrder(NUMBER);
  assert.equal(calls.length, 0, 'a retried checkout must not alert twice');

  console.log('Test 6: force re-sends one channel only...');
  calls = [];
  await notifyNewOrder(NUMBER, { force: true, only: 'whatsapp_admin' });
  assert.equal(waCalls().length, 1);
  assert.equal(resendCalls().length, 0, 'only the requested channel is retried');

  console.log('Test 7: a failed send is logged as failed and can be retried...');
  failNext = true;
  calls = [];
  await notifyNewOrder(NUMBER, { force: true, only: 'email_admin' });
  const failed = await logFor('email_admin');
  assert.equal(failed?.status, 'failed');
  assert.ok(failed?.detail?.includes('500'), `error detail should name the status, got: ${failed?.detail}`);
  failNext = false;
  calls = [];
  await notifyNewOrder(NUMBER); // no force: a failed row is retried automatically
  assert.equal(resendCalls().length, 1, 'only the failed channel is retried');
  assert.equal((await logFor('email_admin'))?.status, 'sent');

  console.log('Test 8: disabled switches send nothing...');
  await saveSettings({ notify_email_enabled: false, notify_whatsapp_enabled: false });
  await db().prepare('DELETE FROM notification_log WHERE order_number = ?').run(NUMBER);
  calls = [];
  await notifyNewOrder(NUMBER);
  assert.equal(calls.length, 0, 'switched off means nothing is sent');
  assert.equal(await logFor('email_admin'), undefined, 'and nothing is logged');

  console.log('Test 9: missing credentials send nothing and never throw...');
  await saveSettings({ notify_email_enabled: true, notify_whatsapp_enabled: true });
  delete process.env.RESEND_API_KEY;
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  calls = [];
  await notifyNewOrder(NUMBER);
  assert.equal(calls.length, 0, 'unconfigured providers are skipped, not called');

  console.log('Test 10: an unknown order is ignored...');
  await notifyNewOrder('NO-SUCH-ORDER'); // must not throw

  // Restore the settings this test overwrote.
  await saveSettings({
    notify_email_enabled: before.notify_email_enabled, notify_email_to: before.notify_email_to,
    notify_whatsapp_enabled: before.notify_whatsapp_enabled, notify_whatsapp_to: before.notify_whatsapp_to,
  });
  await db().prepare('DELETE FROM notification_log WHERE order_number = ?').run(NUMBER);
  await db().prepare('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE number = ?)').run(NUMBER);
  await db().prepare('DELETE FROM orders WHERE number = ?').run(NUMBER);

  console.log('--- All 10 Order Notification Tests Passed (100% OK) ---');
}

runTests().catch((e) => { console.error(e); process.exit(1); });
