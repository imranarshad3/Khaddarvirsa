import assert from 'node:assert/strict';
import { db } from './db';
import { getSettings, saveSettings } from './settings';
import { applyOrderUpdate, OrderError, orderByNumber, placeOrder } from './orders';

const ALIAS = 'test-order-ref-product';
const CODE = 'KV-TEST-REF';
const BUYER = { name: 'Test Buyer', phone: '03001234567', city: 'Lahore', address: '12 Mall Road, Lahore' };
const placed: string[] = [];

async function seedProduct() {
  const sub = (await db().prepare('SELECT id FROM sub_categories ORDER BY id LIMIT 1').get()) as { id: number } | undefined;
  assert.ok(sub, 'the test database needs at least one sub-category; run the app once to seed it');
  await db().prepare('DELETE FROM products WHERE alias = ?').run(ALIAS);
  await db().prepare(`INSERT INTO products (sub_category_id, alias, title, price, code, in_stock, stock)
    VALUES (?, ?, 'Test Suit', 2500, ?, 1, NULL)`).run(sub.id, ALIAS, CODE);
  return Number(((await db().prepare('SELECT id FROM products WHERE alias = ?').get(ALIAS)) as { id: number }).id);
}

async function order(id: number, payment_method: string, payment_ref?: string) {
  const number = await placeOrder({ ...BUYER, payment_method, payment_ref, items: [{ id, qty: 1 }] });
  placed.push(number);
  return (await orderByNumber(number))!;
}

async function runTests() {
  console.log('--- Running Order Payment Reference Test Suite ---');
  const before = await getSettings();
  await saveSettings({ easypaisa: { title: 'Test Wallet', number: '03424307737' } });
  const id = await seedProduct();

  console.log('Test 1: a prepaid order without a transaction ID is refused...');
  await assert.rejects(() => order(id, 'easypaisa'), (e: Error) => e instanceof OrderError && /Transaction ID/.test(e.message),
    'the customer must pay first and enter the TID');

  console.log('Test 2: a too-short or malformed transaction ID is refused...');
  await assert.rejects(() => order(id, 'easypaisa', 'ab'), OrderError, 'a 2-character reference is not a TID');
  await assert.rejects(() => order(id, 'easypaisa', '<script>x</script>'), OrderError, 'punctuation that is not in a receipt ID is refused');

  console.log('Test 3: a valid transaction ID is stored, trimmed...');
  const paid = await order(id, 'easypaisa', '  TID-99887766  ');
  assert.equal(paid.payment_ref, 'TID-99887766', 'the reference is trimmed before it is stored');
  assert.equal(paid.payment_method, 'easypaisa');

  console.log('Test 4: an over-long transaction ID is cut to the column width...');
  const long = await order(id, 'easypaisa', '9'.repeat(60));
  assert.equal(long.payment_ref, '9'.repeat(40), 'a 60-character reference is stored as 40 characters');

  console.log('Test 5: cash on delivery still needs no transaction ID...');
  const cod = await order(id, 'cod');
  assert.equal(cod.payment_ref, null, 'COD orders carry no payment reference');

  console.log('Test 6: marking an order delivered still succeeds when the Conversions API is configured...');
  // The delivered hook runs in after(), which does not exist outside a request. Tracking must never
  // cost the admin their status update, so this must come back clean rather than throw.
  process.env.META_CAPI_TOKEN = 'test-token';
  const err = await applyOrderUpdate(cod.id, { status: 'delivered', admin_note: null, courier: null, tracking: null });
  assert.equal(err, null, err ?? '');
  assert.equal((await orderByNumber(cod.number))!.status, 'delivered');
  delete process.env.META_CAPI_TOKEN;

  // Clean up everything this test wrote.
  for (const number of placed) {
    await db().prepare('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE number = ?)').run(number);
    await db().prepare('DELETE FROM orders WHERE number = ?').run(number);
  }
  await db().prepare('DELETE FROM products WHERE alias = ?').run(ALIAS);
  await saveSettings({ easypaisa: before.easypaisa });

  console.log('--- All 6 Order Payment Reference Tests Passed (100% OK) ---');
}

runTests().catch((e) => { console.error(e); process.exit(1); });
