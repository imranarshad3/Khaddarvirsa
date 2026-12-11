'use server';
// Every action re-checks the admin session on the server: the panel layout check alone does not protect actions.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db, tx } from '@/lib/db';
import { clearLoginThrottle, endSession, loginThrottled, recordLoginFailure, requirePermission, startMemberSession } from '@/lib/auth';
import { saveImage } from '@/lib/uploads';
import { getSettings, homePhotoRows, homeTextRows, saveSettings, type Settings } from '@/lib/settings';
import { applyOrderUpdate, deleteOrderById, normalizePhone } from '@/lib/orders';
import { parseCsv } from '@/lib/csv';
import { bundleChoice } from '@/lib/catalog';
import { slugify } from '@/lib/slug';
import { clientIp, hit } from '@/lib/rateLimit';
import {
  createInvitation,
  resendInvitation,
  revokeInvitation,
  deleteInvitation,
  updateMemberRole,
  setMemberStatus,
  deleteMember,
  acceptInvitation,
  authenticateTeamMember,
  resetPasswordWithToken,
  sendPasswordReset,
  logTeamAction,
  INVITE_COOKIE,
} from '@/lib/team';
import type { Role } from '@/lib/rbac';
import { notifyNewOrder, sendTestEmail, sendTestWhatsApp, type NotificationChannel } from '@/lib/notify';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const optStr = (f: FormData, k: string) => str(f, k) || null;
const int = (f: FormData, k: string) => { const v = str(f, k); return v === '' ? null : Math.round(Number(v)); };
const bool = (f: FormData, k: string) => (f.get(k) ? 1 : 0);
const lines = (f: FormData, k: string) => str(f, k).split('\n').map((l) => l.trim()).filter(Boolean);
const pipes = (f: FormData, k: string) => lines(f, k).map((l) => l.split('|').map((x) => x.trim()));

function fail(path: string, msg: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(msg)}`);
}
function isUnique(e: unknown) { return e instanceof Error && /UNIQUE/.test(e.message); }

/**
 * An invitation link is a credential: whoever opens it becomes a team member. It is handed to the next
 * page render in a short-lived httpOnly cookie instead of the query string, which would leave the token in
 * browser history, server access logs and the Referer header of anything the page loads.
 */
async function stashInviteLink(data: { token: string; email: string; emailed: boolean }) {
  (await cookies()).set(INVITE_COOKIE, JSON.stringify(data), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/admin/team',
    maxAge: 10 * 60,
  });
}
function isNextRedirect(e: unknown): boolean {
  return Boolean(
    e &&
    typeof e === 'object' &&
    'digest' in e &&
    typeof (e as { digest: unknown }).digest === 'string' &&
    (e as { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

export async function logout() {
  await endSession();
  redirect('/admin/login?out=1');
}

/* ---------------- products ---------------- */
export async function saveProduct(form: FormData) {
  const id = int(form, 'id');
  await requirePermission(id ? 'products.edit' : 'products.create');
  const back = id ? `/admin/products/${id}` : '/admin/products/new';
  const title = str(form, 'title');
  const code = optStr(form, 'code');
  const price = int(form, 'price');
  const sale = int(form, 'sale_price');
  const stock = int(form, 'stock');
  const sub = int(form, 'sub_category_id');
  if (!title) fail(back, 'Title is required.');
  if (!price || price <= 0) fail(back, 'Price must be a positive number.');
  if (sale !== null && (sale <= 0 || sale >= price)) fail(back, 'Sale price must be lower than the price (leave empty for no sale).');
  if (stock !== null && stock < 0) fail(back, 'Stock cannot be negative.');
  if (!sub || !(await db().prepare('SELECT 1 FROM sub_categories WHERE id = ?').get(sub))) fail(back, 'Choose a collection.');
  const alias = slugify(str(form, 'alias') || `${title} ${code ?? ''}`);
  if (!alias) fail(back, 'URL alias is required.');

  let img: string | null;
  try { img = (await saveImage(form.get('image'))) ?? optStr(form, 'img'); } catch (e) { fail(back, (e as Error).message); }
  // A tracked stock of 0 means out of stock; otherwise the manual availability switch decides.
  const inStock = stock === 0 ? 0 : bool(form, 'in_stock');
  const vals = [sub, alias, title, str(form, 'description'), price, sale, img, code, inStock, stock, bool(form, 'on_sale'),
    optStr(form, 'youtube_link'), bool(form, 'hidden'), bool(form, 'premium') ? Math.max(1, Math.floor(Number(str(form, 'premium_position')) || 1)) : 0, optStr(form, 'meta_title'), optStr(form, 'meta_description')];
  let newId = id;
  try {
    if (id) {
      (await db().prepare(`UPDATE products SET sub_category_id=?, alias=?, title=?, description=?, price=?, sale_price=?, img=?, code=?, in_stock=?, stock=?,
        on_sale=?, youtube_link=?, hidden=?, premium=?, meta_title=?, meta_description=?, updated_at=datetime('now') WHERE id=?`).run(...vals, id));
    } else {
      newId = Number((await db().prepare(`INSERT INTO products (sub_category_id, alias, title, description, price, sale_price, img, code, in_stock, stock,
        on_sale, youtube_link, hidden, premium, meta_title, meta_description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...vals)).lastInsertRowid);
    }
  } catch (e) {
    if (isUnique(e)) fail(back, `Another product already uses the alias "${alias}".`);
    throw e;
  }
  // A bundle is this same product plus the pieces it contains; replaced in one transaction so a failure
  // can never leave a bundle half empty.
  const inside = bundleChoice(form.getAll('bundle_items'), newId);
  await tx(async (d) => {
    await d.prepare('DELETE FROM bundle_items WHERE bundle_id = ?').run(newId);
    for (const pid of inside) await d.prepare('INSERT OR IGNORE INTO bundle_items (bundle_id, product_id) VALUES (?, ?)').run(newId, pid);
  });
  redirect(`/admin/products/${newId}?saved=1`);
}

export async function deleteProduct(form: FormData) {
  await requirePermission('products.delete');
  await db().prepare('DELETE FROM products WHERE id = ?').run(int(form, 'id'));
  redirect('/admin/products?saved=1');
}

/** Bulk price / stock edits from the product list. */
export async function quickUpdateProducts(form: FormData) {
  await requirePermission('products.edit');
  const ids = form.getAll('ids').map(Number).filter(Number.isInteger);
  const errors: string[] = [];
  await tx(async (d) => {
    const upd = d.prepare(`UPDATE products SET price=?, sale_price=?, in_stock=?, stock=?, hidden=?, updated_at=datetime('now') WHERE id=?`);
    for (const id of ids) {
      const price = int(form, `price_${id}`), sale = int(form, `sale_${id}`), stock = int(form, `stock_${id}`);
      if (!price || price <= 0 || (sale !== null && (sale <= 0 || sale >= price)) || (stock !== null && stock < 0)) { errors.push(String(id)); continue; }
      (await upd.run(price, sale, stock === 0 ? 0 : bool(form, `instock_${id}`), stock, bool(form, `hidden_${id}`), id));
    }
  });
  const back = str(form, 'back') || '/admin/products';
  if (errors.length) fail(back, `Not saved for product IDs ${errors.join(', ')}: check price, sale price and stock.`);
  redirect(`${back}${back.includes('?') ? '&' : '?'}saved=1`);
}

const CSV_COLS = ['id', 'price', 'sale_price', 'stock', 'in_stock', 'hidden', 'on_sale'];
/** Uploads the products CSV (from Download CSV) back: updates price, sale, stock and flags of existing products. All rows or none. */
export async function importProducts(form: FormData) {
  await requirePermission('products.edit');
  const back = '/admin/products';
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) fail(back, 'Choose a CSV file first.');
  if (file.size > 2_000_000) fail(back, 'That file is too big (max 2 MB).');
  const rows = parseCsv(await file.text());
  const missing = CSV_COLS.filter((c) => rows[0] && !(c in rows[0]));
  if (!rows.length || missing.length) fail(back, `The file needs these columns: ${CSV_COLS.join(', ')}. Download the CSV from this page, edit it, and upload it back.`);
  const whole = (v: string) => {
    if (v === '' || v == null) return null;
    const clean = String(v).replace(/,/g, '').replace(/^(rs\.?|pkr)\s*/i, '').trim();
    return /^\d+$/.test(clean) ? Number(clean) : NaN;
  };
  const flag = (v: string) => {
    const clean = String(v ?? '').trim();
    return /^(1|yes|y|true)$/i.test(clean) ? 1 : /^(0|no|n|false|)$/i.test(clean) ? 0 : NaN;
  };
  const errors: string[] = [];
  const updates = rows.map((r, i) => {
    const [id, price, sale, stock] = [whole(r.id), whole(r.price), whole(r.sale_price), whole(r.stock)];
    const [inStock, hidden, onSale] = [flag(r.in_stock), flag(r.hidden), flag(r.on_sale)];
    const ok = id && price && !Number.isNaN(sale) && !Number.isNaN(stock) && (sale === null || (sale > 0 && sale < price))
      && ![inStock, hidden, onSale].some(Number.isNaN);
    if (!ok) errors.push(`row ${i + 2}${r.id ? ` (id ${r.id})` : ''}`);
    return [price, sale, stock === 0 ? 0 : inStock, stock, hidden, onSale, id] as (number | null)[];
  });
  if (errors.length) fail(back, `Nothing was changed. Check price, sale price (lower than price), stock and the 1/0 columns in ${errors.slice(0, 5).join(', ')}${errors.length > 5 ? ` and ${errors.length - 5} more` : ''}.`);
  let changed = 0;
  await tx(async (d) => {
    const upd = d.prepare(`UPDATE products SET price=?, sale_price=?, in_stock=?, stock=?, hidden=?, on_sale=?, updated_at=datetime('now') WHERE id=?`);
    for (const u of updates) changed += (await upd.run(...u)).changes;
  });
  const skipped = updates.length - changed;
  redirect(`${back}?saved=${encodeURIComponent(`Updated ${changed} product${changed === 1 ? '' : 's'} from the CSV.${skipped ? ` ${skipped} row${skipped === 1 ? '' : 's'} had an id that is not in the store and ${skipped === 1 ? 'was' : 'were'} skipped.` : ''}`)}`);
}

const BULK: Record<string, string> = {
  hide: 'hidden = 1', show: 'hidden = 0',
  in: 'in_stock = CASE WHEN stock = 0 THEN 0 ELSE 1 END', out: 'in_stock = 0', // a tracked stock of 0 stays out of stock
  sale_on: 'on_sale = 1', sale_off: 'on_sale = 0', premium_off: 'premium = 0',
  sale_clear: 'sale_price = NULL, on_sale = 0',
};

/** One action on every ticked product in the list: hide/show, stock, sale, premium, delete. */
export async function bulkProducts(form: FormData) {
  const op = str(form, 'bulk');
  if (op === 'delete') {
    await requirePermission('products.delete');
  } else {
    await requirePermission('products.edit');
  }
  const raw = str(form, 'back');
  const back = raw.startsWith('/admin/') ? raw : '/admin/products';
  const ids = [...new Set(form.getAll('sel').map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (!ids.length) fail(back, 'Tick at least one product first.');
  if (!op) fail(back, 'Choose what to do with the selected products.');
  const marks = ids.map(() => '?').join(',');
  if (op === 'delete') await db().prepare(`DELETE FROM products WHERE id IN (${marks})`).run(...ids);
  else if (op === 'premium_on') await tx(async (d) => {
    // New premium products go after the existing ones, in list order; already-premium keep their position.
    let next = Number(((await d.prepare('SELECT IFNULL(MAX(premium), 0) n FROM products').get()) as { n: number }).n);
    const upd = d.prepare(`UPDATE products SET premium = ?, updated_at = datetime('now') WHERE id = ? AND premium = 0`);
    for (const id of ids) if ((await upd.run(next + 1, id)).changes) next++;
  });
  else if (op === 'sale_pct') {
    const pct = Number(str(form, 'bulk_pct'));
    if (!Number.isInteger(pct) || pct < 1 || pct > 90) fail(back, 'Type a discount between 1 and 90 percent in the "% off" box, then apply.');
    // MAX(1, ...) so a big discount can never price a product at zero or below.
    await db().prepare(`UPDATE products SET sale_price = MAX(1, CAST(ROUND(price * (100 - ?) / 100.0) AS INTEGER)), on_sale = 1, updated_at = datetime('now') WHERE id IN (${marks})`).run(pct, ...ids);
  }
  else if (op === 'description') {
    // Every piece of one article shares its fabric, cutting and width, so the details are written once here
    // rather than retyped on each colour.
    const text = str(form, 'bulk_text');
    if (!text) fail(back, 'Type the description in the box below the action, then apply.');
    await db().prepare(`UPDATE products SET description = ?, updated_at = datetime('now') WHERE id IN (${marks})`).run(text.slice(0, 4000), ...ids);
  }
  else if (BULK[op]) await db().prepare(`UPDATE products SET ${BULK[op]}, updated_at = datetime('now') WHERE id IN (${marks})`).run(...ids);
  else fail(back, 'Unknown action.');
  redirect(`${back}${back.includes('?') ? '&' : '?'}saved=1`);
}

/* ---------------- categories & collections ---------------- */
export async function saveCategory(form: FormData) {
  await requirePermission('categories.manage');
  const id = int(form, 'id');
  const name = str(form, 'name');
  const alias = slugify(str(form, 'alias') || name);
  if (!name || !alias) fail('/admin/categories', 'Category name is required.');
  const vals = [name, alias, optStr(form, 'meta_title'), optStr(form, 'meta_description'), bool(form, 'status'), int(form, 'order_no') ?? 0];
  try {
    if (id) (await db().prepare('UPDATE categories SET name=?, alias=?, meta_title=?, meta_description=?, status=?, order_no=? WHERE id=?').run(...vals, id));
    else (await db().prepare('INSERT INTO categories (name, alias, meta_title, meta_description, status, order_no) VALUES (?,?,?,?,?,?)').run(...vals));
  } catch (e) {
    if (isUnique(e)) fail('/admin/categories', `Alias "${alias}" is already used.`);
    throw e;
  }
  redirect('/admin/categories?saved=1');
}

export async function deleteCategory(form: FormData) {
  await requirePermission('categories.manage');
  const id = int(form, 'id');
  if (!id) fail('/admin/categories', 'Category ID is required.');
  const subs = ((await db().prepare('SELECT COUNT(*) n FROM sub_categories WHERE category_id = ?').get(id)) as { n: number }).n;
  if (subs) fail('/admin/categories', `Move or delete its ${subs} collection${subs === 1 ? '' : 's'} first.`);
  await db().prepare('DELETE FROM categories WHERE id = ?').run(id);
  redirect('/admin/categories?saved=1');
}

export async function saveSubCategory(form: FormData) {
  await requirePermission('categories.manage');
  const id = int(form, 'id');
  const back = id ? `/admin/categories/${id}` : '/admin/categories/new';
  const name = str(form, 'name');
  const alias = slugify(str(form, 'alias') || name);
  const cat = int(form, 'category_id');
  if (!name || !alias) fail(back, 'Collection name is required.');
  if (!cat || !(await db().prepare('SELECT 1 FROM categories WHERE id = ?').get(cat))) fail(back, 'Choose a main category.');
  let img: string | null;
  try { img = (await saveImage(form.get('image'))) ?? optStr(form, 'img'); } catch (e) { fail(back, (e as Error).message); }
  const vals = [cat, name, alias, optStr(form, 'description'), img, optStr(form, 'meta_title'), optStr(form, 'meta_description'),
    bool(form, 'status'), bool(form, 'featured'), int(form, 'order_no') ?? 0, int(form, 'home_order_no') ?? 0];
  try {
    if (id) (await db().prepare(`UPDATE sub_categories SET category_id=?, name=?, alias=?, description=?, img=?, meta_title=?, meta_description=?,
      status=?, featured=?, order_no=?, home_order_no=? WHERE id=?`).run(...vals, id));
    else (await db().prepare(`INSERT INTO sub_categories (category_id, name, alias, description, img, meta_title, meta_description, status, featured, order_no, home_order_no)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(...vals));
  } catch (e) {
    if (isUnique(e)) fail(back, `Alias "${alias}" is already used.`);
    throw e;
  }
  redirect(`/admin/categories?saved=1`);
}

export async function deleteSubCategory(form: FormData) {
  await requirePermission('categories.manage');
  const id = int(form, 'id');
  const n = ((await db().prepare('SELECT COUNT(*) n FROM products WHERE sub_category_id = ?').get(id)) as { n: number }).n;
  if (n) fail(`/admin/categories/${id}`, `Move or delete its ${n} products first.`);
  await db().prepare('DELETE FROM sub_categories WHERE id = ?').run(id);
  redirect('/admin/categories?saved=1');
}

/* ---------------- orders ---------------- */
export async function updateOrder(form: FormData) {
  await requirePermission('orders.edit');
  const id = int(form, 'id') ?? 0;
  const err = await applyOrderUpdate(id, { status: str(form, 'status'), admin_note: optStr(form, 'admin_note'), courier: optStr(form, 'courier'), tracking: optStr(form, 'tracking') });
  if (err) fail(err === 'Order not found.' ? '/admin/orders' : `/admin/orders/${id}`, err);
  redirect(`/admin/orders/${id}?saved=1`);
}

/** Permanently deletes an order and its items. Owner and admin roles only (orders.delete); managers and staff never see the button and the action refuses them. */
export async function deleteOrder(form: FormData) {
  await requirePermission('orders.delete');
  const id = int(form, 'id') ?? 0;
  const err = await deleteOrderById(id);
  if (err) fail('/admin/orders', err);
  redirect('/admin/orders?saved=1');
}

/* ---------------- discounts ---------------- */
export async function saveDiscount(form: FormData) {
  await requirePermission('discounts.manage');
  const id = int(form, 'id');
  const code = str(form, 'code').toUpperCase();
  const type = str(form, 'type');
  const value = int(form, 'value');
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) fail('/admin/discounts', 'Code must be 3–30 letters, numbers, - or _.');
  if (type !== 'percent' && type !== 'fixed') fail('/admin/discounts', 'Choose percent or fixed.');
  if (!value || value <= 0 || (type === 'percent' && value > 100)) fail('/admin/discounts', 'Enter a valid discount value.');
  const vals = [code, type, value, int(form, 'min_subtotal') ?? 0, bool(form, 'active'), optStr(form, 'expires_at')];
  try {
    if (id) (await db().prepare('UPDATE discounts SET code=?, type=?, value=?, min_subtotal=?, active=?, expires_at=? WHERE id=?').run(...vals, id));
    else (await db().prepare('INSERT INTO discounts (code, type, value, min_subtotal, active, expires_at) VALUES (?,?,?,?,?,?)').run(...vals));
  } catch (e) {
    if (isUnique(e)) fail('/admin/discounts', `Code ${code} already exists.`);
    throw e;
  }
  redirect('/admin/discounts?saved=1');
}

export async function deleteDiscount(form: FormData) {
  await requirePermission('discounts.manage');
  await db().prepare('DELETE FROM discounts WHERE id = ?').run(int(form, 'id'));
  redirect('/admin/discounts?saved=1');
}

/* ---------------- settings, homepage, pages ---------------- */
export async function saveStoreSettings(form: FormData) {
  await requirePermission('settings.manage');
  const epNumber = str(form, 'easypaisa_number');
  const epNormalized = epNumber ? normalizePhone(epNumber) : '';
  if (epNumber && !epNormalized) fail('/admin/settings', 'Easypaisa number must be a Pakistani mobile, e.g. 03001234567.');
  const patch: Partial<Settings> = {
    store_name: str(form, 'store_name') || 'Khaddar Virsa',
    top_bar_text: lines(form, 'top_bar_text'),
    shipping_charges: Math.max(0, int(form, 'shipping_charges') ?? 0),
    free_shipping_over: Math.max(0, int(form, 'free_shipping_over') ?? 0),
    contact: { address: lines(form, 'address'), email: lines(form, 'email'), phone: lines(form, 'phone') },
    whatsapp_number: str(form, 'whatsapp_number'),
    social: pipes(form, 'social').filter((p) => p.length >= 3 && /^https?:\/\//.test(p[2])).map(([key, name, link]) => ({ key: key.toLowerCase(), name, link })),
    bank_details: pipes(form, 'bank_details').filter((p) => p.length >= 4).map(([bank, account_title, account_number, iban]) => ({ bank, account_title, account_number, iban })),
    bank_note: str(form, 'bank_note'),
    easypaisa: { title: str(form, 'easypaisa_title'), number: epNormalized || '' },
    seo_title: str(form, 'seo_title'),
    seo_description: str(form, 'seo_description'),
  };
  await saveSettings(patch);
  redirect('/admin/settings?saved=1');
}

export async function saveSalePage(form: FormData) {
  await requirePermission('settings.manage');
  const color = str(form, 'sale_color');
  const ends = str(form, 'sale_ends_at'); // datetime-local, entered in Pakistan time
  let banner = form.get('remove_banner') ? '' : str(form, 'sale_banner');
  try { banner = (await saveImage(form.get('banner'))) ?? banner; } catch (e) { fail('/admin/sale', (e as Error).message); }
  await saveSettings({
    sale_enabled: !!form.get('sale_enabled'),
    sale_title: str(form, 'sale_title') || 'Sale',
    sale_color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#B70000',
    sale_headline: str(form, 'sale_headline').slice(0, 120),
    sale_text: str(form, 'sale_text').slice(0, 400),
    sale_banner: banner,
    sale_ends_at: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(ends) ? `${ends}:00+05:00` : '',
    sale_bar: !!form.get('sale_bar'),
  });
  redirect('/admin/sale?saved=1');
}

export async function saveHomepage(form: FormData) {
  await requirePermission('settings.manage');
  const sliders = pipes(form, 'sliders').filter((p) => p[0]).map(([img, link = '']) => ({ img, link }));
  let added: string | null;
  try { added = await saveImage(form.get('new_slide')); } catch (e) { fail('/admin/homepage', (e as Error).message); }
  if (added) sliders.push({ img: added, link: str(form, 'new_slide_link') });
  await saveSettings({ sliders });
  redirect('/admin/homepage?saved=1');
}

/** Homepage copy and hero photos. Separate from the slider form so saving one cannot wipe the other. */
export async function saveHomepageContent(form: FormData) {
  await requirePermission('settings.manage');
  // Several photos can be picked at once; adding them to the rows before homePhotoRows keeps the 8-photo cap on the total.
  const added: string[] = [];
  try {
    for (const f of form.getAll('new_hero_photo')) {
      const url = await saveImage(f);
      if (url) added.push(url);
    }
  } catch (e) { fail('/admin/homepage', (e as Error).message); }
  const home_hero_photos = homePhotoRows([...pipes(form, 'home_hero_photos'), ...added.map((img) => [img, '50'])]);
  await saveSettings({
    home_hero: homeTextRows(pipes(form, 'home_hero')),
    home_perks: homeTextRows(pipes(form, 'home_perks'), 60, 120),
    home_craft_title: str(form, 'home_craft_title').slice(0, 120),
    home_craft_text: str(form, 'home_craft_text').slice(0, 2000),
    home_hero_photos,
  });
  redirect('/admin/homepage?saved=1');
}

export async function savePage(form: FormData) {
  await requirePermission('pages.manage');
  const slug = slugify(str(form, 'slug'));
  const title = str(form, 'title');
  if (!slug || !title) fail('/admin/pages', 'Page slug and title are required.');
  const reserved = ['admin', 'product', 'product-category', 'main-category', 'today-sale', 'cart-detail', 'checkout', 'order', 'search', 'contact', 'uploads', 'brand'];
  if (reserved.includes(slug)) fail('/admin/pages', `"${slug}" is a reserved URL.`);
  (await db().prepare(`INSERT INTO pages (slug, title, body, meta_description, updated_at) VALUES (?,?,?,?,datetime('now'))
    ON CONFLICT(slug) DO UPDATE SET title=excluded.title, body=excluded.body, meta_description=excluded.meta_description, updated_at=excluded.updated_at`)
    .run(slug, title, str(form, 'body'), optStr(form, 'meta_description')));
  const menu = (await getSettings()).menu_pages.filter((x) => x !== slug);
  await saveSettings({ menu_pages: form.get('in_menu') ? [...menu, slug] : menu });
  redirect(`/admin/pages?saved=1&edit=${slug}`);
}

export async function deletePage(form: FormData) {
  await requirePermission('pages.manage');
  const slug = str(form, 'slug');
  await db().prepare('DELETE FROM pages WHERE slug = ?').run(slug);
  await saveSettings({ menu_pages: (await getSettings()).menu_pages.filter((x) => x !== slug) });
  redirect('/admin/pages?saved=1');
}

/**
 * A review the shop really received off-site — WhatsApp, a phone call, in the shop — typed in by an admin
 * and shown straight away, because the admin is the one vouching for it. "Where it came from" takes the
 * place of the order number a customer review carries, so every shown review still records its source.
 */
export async function addReview(form: FormData) {
  await requirePermission('products.edit');
  const productId = int(form, 'product_id');
  const rating = int(form, 'rating');
  const name = str(form, 'name');
  const source = str(form, 'order_number');
  if (!productId || !name || !source) fail('/admin/reviews', 'Pick a product, and fill in the customer name and where the review came from.');
  if (rating === null || rating < 1 || rating > 5) fail('/admin/reviews', 'Choose a rating of 1 to 5 stars.');
  try {
    await db().prepare('INSERT INTO reviews (product_id, order_number, name, rating, body, approved) VALUES (?,?,?,?,?,1)')
      .run(productId, source, name, rating, str(form, 'body').slice(0, 2000));
  } catch (e) {
    if (isUnique(e)) fail('/admin/reviews', `A review for this piece from “${source}” is already recorded.`);
    throw e;
  }
  redirect('/admin/reviews?saved=Review added. It is live on the product page.');
}

// Reviews are content about a product, so whoever may edit products may moderate them; no new permission.
export async function approveReview(form: FormData) {
  await requirePermission('products.edit');
  await db().prepare('UPDATE reviews SET approved = 1 WHERE id = ?').run(int(form, 'id'));
  redirect('/admin/reviews?saved=1');
}

export async function deleteReview(form: FormData) {
  await requirePermission('products.edit');
  await db().prepare('DELETE FROM reviews WHERE id = ?').run(int(form, 'id'));
  redirect('/admin/reviews?saved=1');
}

export async function deleteSubscriber(form: FormData) {
  await requirePermission('settings.manage');
  await db().prepare('DELETE FROM subscribers WHERE id = ?').run(int(form, 'id'));
  redirect('/admin/subscribers?saved=1');
}

/** Copies a product as a hidden draft, so a similar article can be listed without retyping. */
export async function deleteProductRow(id: number) { const f = new FormData(); f.set('id', String(id)); return deleteProduct(f); }
export async function duplicateProductRow(id: number) { const f = new FormData(); f.set('id', String(id)); return duplicateProduct(f); }

export async function duplicateProduct(form: FormData) {
  await requirePermission('products.create');
  const id = int(form, 'id');
  const p = (await db().prepare('SELECT * FROM products WHERE id = ?').get(id)) as Record<string, string | number | null> | undefined;
  if (!p) fail('/admin/products', 'Product not found.');
  let alias = `${p.alias}-copy`;
  for (let n = 2; (await db().prepare('SELECT 1 FROM products WHERE alias = ?').get(alias)); n++) alias = `${p.alias}-copy-${n}`;
  const newId = Number((await db().prepare(`INSERT INTO products (sub_category_id, alias, title, description, price, sale_price, img, code, in_stock, stock,
    on_sale, youtube_link, hidden, meta_title, meta_description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)`)
    .run(p.sub_category_id, alias, `${p.title} (copy)`, p.description, p.price, p.sale_price, p.img, null, p.in_stock, p.stock,
      p.on_sale, p.youtube_link, p.meta_title, p.meta_description)).lastInsertRowid);
  redirect(`/admin/products/${newId}?saved=1`);
}

/* ---------------- team management ---------------- */

export async function inviteTeamMember(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.invite');
    const email = str(form, 'email');
    const role = str(form, 'role') as Role;
    const permissions = form.getAll('permissions').map(String);

    if (!email) fail(back, 'Email address is required.');
    if (!['owner', 'admin', 'manager', 'staff', 'custom'].includes(role)) fail(back, 'Invalid role selected.');

    // Security check: only owners can invite another owner
    if (role === 'owner' && actor.role !== 'owner') {
      fail(back, 'Only store owners can invite another owner.');
    }

    const ip = await clientIp();
    const res = await createInvitation({
      email,
      role,
      permissions,
      actorId: actor.id,
      actorEmail: actor.email,
      clientIp: ip,
    });

    if (!res.ok) fail(back, res.error);
    await stashInviteLink({ token: res.rawToken, email, emailed: res.emailed });
    redirect('/admin/team?invite=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('inviteTeamMember failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to send invitation. Please try again.');
  }
}

export async function resendInvitationAction(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.invite');
    const id = int(form, 'id');
    if (!id) fail(back, 'Invitation ID required.');
    const ip = await clientIp();
    const res = await resendInvitation(id, {
      actorId: actor.id,
      actorEmail: actor.email,
      clientIp: ip,
    });
    if (!res.ok) fail(back, res.error);
    await stashInviteLink({ token: res.rawToken, email: res.email, emailed: res.emailed });
    redirect('/admin/team?invite=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('resendInvitationAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to resend invitation.');
  }
}

export async function revokeInvitationAction(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.manage');
    const id = int(form, 'id');
    if (!id) fail(back, 'Invitation ID required.');
    const ip = await clientIp();
    const res = await revokeInvitation(id, {
      actorId: actor.id,
      actorEmail: actor.email,
      clientIp: ip,
    });
    if (!res.ok) fail(back, res.error);
    redirect('/admin/team?saved=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('revokeInvitationAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to revoke invitation.');
  }
}

export async function updateMemberRoleAction(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.manage');
    const id = int(form, 'id');
    const role = str(form, 'role') as Role;
    const permissions = form.getAll('permissions').map(String);

    if (!id) fail(back, 'Member ID required.');
    if (!['owner', 'admin', 'manager', 'staff', 'custom'].includes(role)) fail(back, 'Invalid role.');

    // Security check: non-owners cannot promote someone to owner or modify an owner
    if (role === 'owner' && actor.role !== 'owner') {
      fail(back, 'Only owners can assign the owner role.');
    }

    const ip = await clientIp();
    const res = await updateMemberRole(id, {
      role,
      permissions,
      actorId: actor.id,
      actorEmail: actor.email,
      clientIp: ip,
    });

    if (!res.ok) fail(back, res.error);
    redirect('/admin/team?saved=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('updateMemberRoleAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to update member role.');
  }
}

export async function toggleMemberStatusAction(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.manage');
    const id = int(form, 'id');
    const status = str(form, 'status') as 'active' | 'suspended';

    if (!id) fail(back, 'Member ID required.');
    if (status !== 'active' && status !== 'suspended') fail(back, 'Invalid status.');

    const ip = await clientIp();
    const res = await setMemberStatus(id, status, {
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      clientIp: ip,
    });

    if (!res.ok) fail(back, res.error);
    redirect('/admin/team?saved=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('toggleMemberStatusAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to update member status.');
  }
}

export async function deleteMemberAction(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.manage');
    const id = int(form, 'id');
    if (!id) fail(back, 'Member ID required.');

    const ip = await clientIp();
    const res = await deleteMember(id, {
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      clientIp: ip,
    });

    if (!res.ok) fail(back, res.error);
    redirect('/admin/team?saved=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('deleteMemberAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to delete member.');
  }
}

export async function deleteInvitationAction(form: FormData) {
  const back = '/admin/team';
  try {
    const actor = await requirePermission('team.manage');
    const id = int(form, 'id');
    if (!id) fail(back, 'Invitation ID required.');

    const ip = await clientIp();
    const res = await deleteInvitation(id, {
      actorId: actor.id,
      actorEmail: actor.email,
      clientIp: ip,
    });

    if (!res.ok) fail(back, res.error);
    redirect('/admin/team?saved=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('deleteInvitationAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to delete invitation.');
  }
}

export async function acceptInvitationAction(form: FormData) {
  const token = str(form, 'token');
  const name = str(form, 'name');
  const password = str(form, 'password');
  const confirm = str(form, 'confirm_password');
  const back = `/admin/invitation/${token}`;

  try {
    if (!token) fail('/admin/login', 'Invitation token is missing.');
    if (!name || name.length < 2) fail(back, 'Please enter your full name.');
    if (!password || password.length < 8) fail(back, 'Password must be at least 8 characters long.');
    if (password !== confirm) fail(back, 'Passwords do not match.');

    const ip = await clientIp();
    const res = await acceptInvitation(token, { name, password, clientIp: ip });
    if (!res.ok) fail(back, res.error);

    // Automatically start member session upon accepting invitation
    await startMemberSession(res.member.id);
    redirect('/admin?welcome=1');
  } catch (err) {
    if (isNextRedirect(err)) throw err;
    console.error('acceptInvitationAction failed:', err);
    fail(back, err instanceof Error ? err.message : 'Failed to accept invitation. Please try again.');
  }
}

export async function teamMemberLogin(form: FormData) {
  const email = str(form, 'email');
  const password = str(form, 'password');
  // Keeps the typed email in the form when sign-in fails.
  const back = `/admin/login?email=${encodeURIComponent(email)}`;

  if (!email || !password) fail(back, 'Email and password are required.');

  const ip = await clientIp();
  if (await loginThrottled(ip)) fail(back, 'Too many attempts. Try again in 15 minutes.');

  const res = await authenticateTeamMember(email, password);
  if (!res.ok) {
    await recordLoginFailure(ip);
    fail(back, res.error);
  }

  await clearLoginThrottle(ip);
  await startMemberSession(res.member.id);
  redirect('/admin');
}

export async function requestPasswordReset(form: FormData) {
  const email = str(form, 'email');
  if (!email) fail('/admin/forgot-password', 'Enter the email address you sign in with.');

  const ip = await clientIp();
  // 5 reset emails per hour per IP, so the form cannot be used to flood an inbox.
  if ((await hit(`reset:${ip}`, 60 * 60)) > 5) fail('/admin/forgot-password', 'Too many reset requests. Try again in an hour.');

  await sendPasswordReset(email);
  // Always the same answer, whether or not the address belongs to a team member.
  redirect('/admin/forgot-password?sent=1');
}

export async function resetPasswordAction(form: FormData) {
  const token = str(form, 'token');
  const password = str(form, 'password');
  const confirm = str(form, 'confirm_password');
  const back = `/admin/reset-password/${token}`;

  if (!token) fail('/admin/forgot-password', 'This reset link is incomplete. Request a new one.');
  if (password !== confirm) fail(back, 'The two passwords do not match.');

  const ip = await clientIp();
  const res = await resetPasswordWithToken(token, password, { clientIp: ip });
  if (!res.ok) fail(back, res.error);

  await clearLoginThrottle(ip);
  await startMemberSession(res.member.id);
  redirect('/admin');
}

/* ---------------- Order notifications ---------------- */

const NOTIFY_PAGE = '/admin/settings/notifications';

/** Validates and stores the notification form. Shared by Save and by the two test buttons, so a test
 *  always uses the recipient the admin is looking at rather than the last saved one. */
async function persistNotificationSettings(form: FormData, actor: { id: string | number; email: string }) {
  const email = str(form, 'notify_email_to').slice(0, 150);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(NOTIFY_PAGE, 'Enter a valid admin recipient email address.');
  const whatsapp = str(form, 'notify_whatsapp_to').slice(0, 25);
  const digits = whatsapp.replace(/\D/g, '');
  if (whatsapp && (digits.length < 8 || digits.length > 15))
    fail(NOTIFY_PAGE, 'Enter the WhatsApp number in full international format, e.g. 923001234567.');
  await saveSettings({
    notify_email_enabled: Boolean(form.get('notify_email_enabled')),
    notify_email_to: email,
    notify_whatsapp_enabled: Boolean(form.get('notify_whatsapp_enabled')),
    notify_whatsapp_to: whatsapp,
  });
  // Who changed the recipients and when, in the panel's existing audit log.
  await logTeamAction({
    actorId: actor.id, actorEmail: actor.email, action: 'notification_settings_updated', targetEmail: email || '(unchanged)',
    details: { email_enabled: Boolean(form.get('notify_email_enabled')), whatsapp_enabled: Boolean(form.get('notify_whatsapp_enabled')), whatsapp_to: whatsapp },
    ipAddress: await clientIp(),
  });
}

export async function saveNotificationSettings(form: FormData) {
  const user = await requirePermission('settings.manage');
  await persistNotificationSettings(form, user);
  redirect(`${NOTIFY_PAGE}?saved=1`);
}

/** Test sends cost money and quota, so they are capped per admin IP as well as permission-gated. */
async function guardTest() {
  const user = await requirePermission('settings.manage');
  if ((await hit(`notifytest:${await clientIp()}`, 60 * 60)) > 12)
    fail(NOTIFY_PAGE, 'Too many test messages in the last hour. Please wait before testing again.');
  return user;
}

const backWith = (r: { ok: boolean; message: string }): never =>
  redirect(`${NOTIFY_PAGE}?${r.ok ? 'saved' : 'error'}=${encodeURIComponent(r.message)}`);

export async function testEmailNotification(form: FormData) {
  await persistNotificationSettings(form, await guardTest());
  backWith(await sendTestEmail());
}

export async function testWhatsAppNotification(form: FormData) {
  await persistNotificationSettings(form, await guardTest());
  backWith(await sendTestWhatsApp());
}

/** Re-sends one logged notification that failed (force: it ignores the duplicate guard for that row only). */
export async function retryNotification(form: FormData) {
  await requirePermission('settings.manage');
  const number = str(form, 'order_number');
  const channel = str(form, 'channel') as NotificationChannel;
  if (!number || !['email_admin', 'email_customer', 'whatsapp_admin'].includes(channel)) fail(NOTIFY_PAGE, 'Unknown notification.');
  await notifyNewOrder(number, { force: true, only: channel });
  redirect(`${NOTIFY_PAGE}?saved=${encodeURIComponent(`Retried ${channel.replace('_', ' ')} for order ${number}. See the log below for the result.`)}`);
}
