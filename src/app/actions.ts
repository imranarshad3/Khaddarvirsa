'use server';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { totals, unitPrice } from '@/lib/pricing';
import { imageUrl, searchProducts, type Product } from '@/lib/catalog';
import { clientIp, hit } from '@/lib/rateLimit';
import { capiPurchase, findDiscount, normalizePhone, orderByNumber, OrderError, placeOrder, type Order, type OrderInput } from '@/lib/orders';
import { capiConfigured, capiContext } from '@/lib/capi';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { notifyNewOrder } from '@/lib/notify';
import { endCustomerSession, startCustomerSession } from '@/lib/customer';
import { reviewRejection } from '@/lib/reviews';

/** Current server prices and totals for the cart, so the customer never sees stale prices at checkout. */
export async function quoteCart(items: { id: number; qty: number }[], code?: string) {
  const s = (await getSettings());
  const list = Array.isArray(items) ? items.slice(0, 100) : [];
  const ids = [...new Set(list.map((it) => Number(it.id)).filter(Number.isInteger))];
  const found = ids.length ? (await db().prepare(`SELECT p.* FROM products p JOIN sub_categories s ON s.id = p.sub_category_id JOIN categories c ON c.id = s.category_id AND c.status = 1
    WHERE p.hidden = 0 AND p.id IN (${ids.map(() => '?').join(',')})`).all(...ids)) as Product[] : [];
  const byId = new Map(found.map((p) => [Number(p.id), p]));
  const lines = list.map((it) => {
    const p = byId.get(Number(it.id));
    const qty = Math.max(1, Math.min(50, Math.floor(Number(it.qty)) || 1));
    if (!p) return { id: Number(it.id), qty, available: false, price: 0, stock: null as number | null };
    return { id: p.id, qty, available: Boolean(p.in_stock), price: unitPrice(p), stock: p.stock,
      title: p.title, code: p.code, alias: p.alias, img: imageUrl(p.img, 'product', '100x100_cover') };
  });
  const subtotal = lines.filter((l) => l.available).reduce((a, l) => a + l.price * l.qty, 0);
  const discount = (await findDiscount(code));
  return {
    lines,
    discountValid: code ? Boolean(discount) : null,
    ...totals(subtotal, { charges: s.shipping_charges, freeOver: s.free_shipping_over }, discount),
    freeShippingOver: s.free_shipping_over,
  };
}

export async function submitOrder(input: OrderInput): Promise<{ ok: true; number: string } | { ok: false; error: string }> {
  try {
    if ((await hit(`order:${await clientIp()}`, 10 * 60)) > 8)
      return { ok: false, error: 'Too many orders from your connection. Please wait a few minutes or order on WhatsApp.' };
    const number = await placeOrder(input);
    after(() => notifyNewOrder(number)); // after the response, so a slow or failed alert never delays or loses the order
    if (capiConfigured()) {
      // Read here, not in after(): the browser's cookies and IP are gone once the response is sent.
      const ctx = await capiContext();
      after(() => capiPurchase(number, ctx)); // same event id as the browser Purchase, so Meta counts one
    }
    return { ok: true, number };
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.message };
    console.error('placeOrder failed', e);
    return { ok: false, error: 'Sorry, we could not place your order. Please try again or contact us on WhatsApp.' };
  }
}

export async function searchSuggest(q: string) {
  if (typeof q !== 'string' || q.trim().length < 2) return { partial: false, hits: [] };
  const { products, partial } = await searchProducts(q.trim().slice(0, 60), 6);
  return {
    partial,
    hits: products.map((p) => ({
      alias: p.alias, title: p.title, code: p.code, img: imageUrl(p.img, 'product', '100x100_cover'),
      price: unitPrice(p), was: unitPrice(p) < p.price ? p.price : null, inStock: Boolean(p.in_stock),
    })),
  };
}

/**
 * A review is accepted only from an order that actually contains the piece. The order number is the proof,
 * exactly as it is for viewing the order itself, so no extra login is needed. Nothing is published here:
 * every review waits for an admin.
 */
export async function submitReview(_: unknown, form: FormData): Promise<{ ok: boolean; message: string }> {
  const number = String(form.get('order') ?? '').trim().toUpperCase();
  const productId = Number(form.get('product_id'));
  const rating = Number(form.get('rating'));
  const body = String(form.get('body') ?? '').trim().slice(0, 600);
  const noMatch = { ok: false, message: 'Sorry, we could not match this to your order.' };
  if (!/^KK[0-9A-F]{10}$/.test(number) || !Number.isInteger(productId) || productId < 1) return noMatch;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, message: 'Please pick a rating from 1 to 5 stars.' };
  if ((await hit(`review:${await clientIp()}`, 60 * 60)) > 20) return { ok: false, message: 'Too many reviews from your connection. Please try again later.' };
  const o = await orderByNumber(number);
  const rejected = reviewRejection(o, productId);
  if (rejected || !o) return { ok: false, message: rejected ?? noMatch.message };
  // UNIQUE (product_id, order_number) makes the second attempt a no-op instead of a duplicate.
  const r = await db().prepare('INSERT OR IGNORE INTO reviews (product_id, order_number, name, rating, body) VALUES (?, ?, ?, ?, ?)')
    .run(productId, number, o.name, rating, body);
  if (!r.changes) return { ok: false, message: 'You have already reviewed this piece. Thank you!' };
  return { ok: true, message: 'Thank you! Your review will appear once we have read it.' };
}

export async function subscribe(_: unknown, form: FormData): Promise<{ ok: boolean; message: string }> {
  const email = String(form.get('email') ?? '').trim().slice(0, 150);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Please enter a valid email address.' };
  if ((await hit(`subscribe:${await clientIp()}`, 60 * 60)) > 10) return { ok: false, message: 'Too many attempts. Please try again later.' };
  await db().prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email);
  return { ok: true, message: 'Thank you for subscribing!' };
}

/** Order tracking: needs the order number and the phone it was placed with, so numbers alone reveal nothing. */
/** Checks an order number + mobile pair (rate-limited per IP). Returns the order or an error message. */
async function provenOrder(form: FormData, bucket: string): Promise<{ error: string } | { order: Order; phone: string }> {
  const raw = String(form.get('number') ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  const number = raw.startsWith('KK') ? raw : `KK${raw}`;
  const phone = normalizePhone(String(form.get('phone') ?? ''));
  if (!/^KK[0-9A-F]{10}$/.test(number)) return { error: 'Please enter the order number from your confirmation, for example KK1A2B3C4D5E.' };
  if (!phone) return { error: 'Please enter the mobile number you ordered with, for example 03001234567.' };
  if ((await hit(`${bucket}:${await clientIp()}`, 10 * 60)) > 20) return { error: 'Too many attempts. Please wait a few minutes or ask us on WhatsApp.' };
  const o = await orderByNumber(number);
  if (!o || normalizePhone(o.phone) !== phone) return { error: 'We could not find an order with that number and mobile number. Please check both and try again.' };
  return { order: o, phone };
}

export async function trackOrder(_: unknown, form: FormData): Promise<{ error: string }> {
  const r = await provenOrder(form, 'track');
  if ('error' in r) return r;
  redirect(`/order/${r.order.number}`);
}

export async function accountSignIn(_: unknown, form: FormData): Promise<{ error: string }> {
  const r = await provenOrder(form, 'account');
  if ('error' in r) return r;
  await startCustomerSession(r.phone);
  redirect('/account');
}

export async function accountSignOut() {
  await endCustomerSession();
  redirect('/account');
}
