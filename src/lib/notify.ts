import 'server-only';
import { db } from './db';
import { orderByNumber, PAYMENT_METHODS } from './orders';
import { getSettings, siteUrl, type Settings } from './settings';
import { sendTemplate, waNumber, waParam, whatsappConfig, whatsappConfigured } from './whatsapp';

type FullOrder = NonNullable<Awaited<ReturnType<typeof orderByNumber>>>;
const rs = (n: number) => 'Rs ' + Number(n).toLocaleString('en-PK');

/* ---------------- Notification log ---------------- */

/** One row per order and channel, so a retried checkout cannot send the same alert twice. */
export type NotificationChannel = 'email_admin' | 'email_customer' | 'whatsapp_admin';
export type NotificationRow = {
  id: number; order_number: string; channel: NotificationChannel;
  status: 'sending' | 'sent' | 'failed'; recipient: string | null; detail: string | null; created_at: string;
};

/**
 * Takes the (order, channel) slot. Returns false when a previous attempt already sent it, or is still in flight.
 * One atomic statement, so two concurrent submits of the same order cannot both win.
 * shortcut: a process killed mid-send leaves the row 'sending' and blocks automatic retries; the admin Retry button (force) clears it.
 */
async function claim(order: string, channel: NotificationChannel, recipient: string, force: boolean): Promise<boolean> {
  const sql = `INSERT INTO notification_log (order_number, channel, status, recipient) VALUES (?, ?, 'sending', ?)
    ON CONFLICT (order_number, channel) DO UPDATE SET status = 'sending', recipient = excluded.recipient,
      detail = NULL, created_at = datetime('now')${force ? '' : " WHERE notification_log.status = 'failed'"}`;
  return (await db().prepare(sql).run(order, channel, recipient)).changes > 0;
}

async function finish(order: string, channel: NotificationChannel, ok: boolean, detail: string) {
  await db().prepare("UPDATE notification_log SET status = ?, detail = ?, created_at = datetime('now') WHERE order_number = ? AND channel = ?")
    .run(ok ? 'sent' : 'failed', detail.slice(0, 500), order, channel);
  if (!ok) console.error('notification failed', order, channel, detail);
}

export async function recentNotifications(limit = 12): Promise<NotificationRow[]> {
  return (await db().prepare('SELECT * FROM notification_log ORDER BY id DESC LIMIT ?').all(limit)) as NotificationRow[];
}

/** Latest successful send per channel, for the "last successful notification" line in the admin panel. */
export async function lastSuccesses(): Promise<Record<string, NotificationRow>> {
  const rows = (await db().prepare("SELECT * FROM notification_log WHERE status = 'sent' ORDER BY id DESC LIMIT 60").all()) as NotificationRow[];
  const out: Record<string, NotificationRow> = {};
  for (const r of rows) out[r.channel] ??= r;
  return out;
}

/* ---------------- Message bodies ---------------- */

/** Builds the plain-text alert for a new order (plain text, so customer input can't inject HTML). */
export function orderAlertText(o: FullOrder, admin: string) {
  return [
    `New order ${o.number}`,
    `${o.name} · ${o.phone}${o.email ? ' · ' + o.email : ''}`,
    `${o.city} — ${o.address}`,
    ...o.items.map((it) => `• ${it.title}${it.code ? ` (${it.code})` : ''} × ${it.qty} = ${rs(it.unit_price * it.qty)}`),
    `Total: ${rs(o.total)} (${o.payment_method})`,
    o.payment_ref ? `Transaction ID: ${o.payment_ref}` : '',
    o.remarks ? `Note: ${o.remarks}` : '',
    admin,
  ].filter(Boolean).join('\n');
}

/** Escapes customer-supplied text for the HTML email. */
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Branded HTML version of the admin alert, in the shop's own colours. */
export function orderAlertHtml(o: FullOrder, storeName: string) {
  const ink = '#352218', gold = '#916b43', line = '#e8dfd2', soft = '#f4ede3';
  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#7a6a5c;font-size:13px;white-space:nowrap">${esc(label)}</td>
      <td style="padding:6px 0 6px 16px;color:${ink};font-size:14px;font-weight:600">${value}</td></tr>`;
  const item = (it: FullOrder['items'][number]) =>
    `<tr>
      <td style="padding:10px 0;border-bottom:1px solid ${line};color:${ink};font-size:14px">
        ${esc(it.title)}${it.code ? `<span style="color:#9b8a7b;font-size:12px"> (${esc(it.code)})</span>` : ''}
      </td>
      <td style="padding:10px 0;border-bottom:1px solid ${line};text-align:center;color:#7a6a5c;font-size:14px">× ${esc(it.qty)}</td>
      <td style="padding:10px 0;border-bottom:1px solid ${line};text-align:right;color:${ink};font-size:14px;white-space:nowrap">${esc(rs(it.unit_price * it.qty))}</td>
    </tr>`;

  return `<!doctype html>
<html><body style="margin:0;padding:24px 12px;background:${soft};font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#fff;border:1px solid ${line};border-radius:14px;overflow:hidden">
  <tr><td style="background:${ink};padding:22px 28px">
    <div style="color:${gold};font-size:11px;letter-spacing:.24em;text-transform:uppercase;font-weight:600">${esc(storeName)}</div>
    <div style="color:#fff;font-size:21px;margin-top:6px">New order ${esc(o.number)}</div>
  </td></tr>
  <tr><td style="padding:24px 28px">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
      ${row('Customer', esc(o.name))}
      ${row('Phone', `<a href="tel:${esc(o.phone)}" style="color:${gold};text-decoration:none">${esc(o.phone)}</a>`)}
      ${o.email ? row('Email', `<a href="mailto:${esc(o.email)}" style="color:${gold};text-decoration:none">${esc(o.email)}</a>`) : ''}
      ${row('Address', `${esc(o.address)}, ${esc(o.city)}`)}
      ${row('Order date', esc(o.created_at.slice(0, 16)))}
      ${row('Payment', esc(PAYMENT_METHODS[o.payment_method] ?? o.payment_method))}
      ${o.payment_ref ? row('Transaction ID', esc(o.payment_ref)) : ''}
      ${row('Status', esc(o.status))}
      ${o.remarks ? row('Note', esc(o.remarks)) : ''}
    </table>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin-top:22px">
      <tr><th colspan="3" style="text-align:left;padding-bottom:6px;border-bottom:2px solid ${ink};color:${ink};font-size:11px;letter-spacing:.14em;text-transform:uppercase">Items</th></tr>
      ${o.items.map(item).join('')}
      <tr><td colspan="2" style="padding:12px 0;color:#7a6a5c;font-size:13px">Subtotal</td><td style="padding:12px 0;text-align:right;font-size:13px">${esc(rs(o.subtotal))}</td></tr>
      ${o.discount ? `<tr><td colspan="2" style="padding:2px 0;color:#7a6a5c;font-size:13px">Discount${o.discount_code ? ` (${esc(o.discount_code)})` : ''}</td><td style="padding:2px 0;text-align:right;font-size:13px">−${esc(rs(o.discount))}</td></tr>` : ''}
      <tr><td colspan="2" style="padding:2px 0;color:#7a6a5c;font-size:13px">Delivery</td><td style="padding:2px 0;text-align:right;font-size:13px">${esc(rs(o.shipping))}</td></tr>
      <tr><td colspan="2" style="padding:10px 0 0;color:${ink};font-size:16px;font-weight:700">Total</td><td style="padding:10px 0 0;text-align:right;color:${ink};font-size:16px;font-weight:700">${esc(rs(o.total))}</td></tr>
    </table>
    <a href="${esc(siteUrl())}/admin/orders" style="display:inline-block;margin-top:24px;background:${ink};color:#fff;padding:13px 26px;border-radius:999px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;text-decoration:none">Open in admin</a>
  </td></tr>
</table>
</body></html>`;
}

/** Builds the plain-text customer order confirmation email. */
export function customerConfirmationEmail(o: FullOrder, storeName: string) {
  const paymentText = PAYMENT_METHODS[o.payment_method] + (o.payment_method === 'cod' ? ' (Pay when parcel arrives)' : '');
  return [
    `Salam ${o.name},`,
    '',
    `Thank you for ordering with ${storeName}! Your order has been received and is being prepared for dispatch.`,
    '',
    `Order Number: ${o.number}`,
    `Payment Method: ${paymentText}`,
    ...(o.payment_ref ? [`Transaction ID: ${o.payment_ref} (we will verify it before dispatch)`] : []),
    `Total Amount: ${rs(o.total)}`,
    '',
    `Delivery Address:`,
    `${o.address}, ${o.city}`,
    `Mobile: ${o.phone}`,
    '',
    `Items Ordered:`,
    ...o.items.map((it) => `• ${it.title}${it.code ? ` (${it.code})` : ''} × ${it.qty} = ${rs(it.unit_price * it.qty)}`),
    '',
    `We will call you on ${o.phone} to confirm before courier dispatch.`,
    `Track your parcel anytime: ${siteUrl()}/order/${o.number}`,
    '',
    `If you need any help, reply to this email or message us on WhatsApp: wa.me/923424307737`,
    '',
    `Warm regards,`,
    `${storeName} Team`,
  ].join('\n');
}

/** The six parameters the order-alert WhatsApp template expects, in order. */
export function orderTemplateParams(o: FullOrder): string[] {
  const items = o.items.map((it) => `${it.title} x${it.qty}`).join(', ');
  return [o.number, o.name, o.phone, rs(o.total), items, o.status].map(waParam);
}

/* ---------------- Sending ---------------- */

export const emailFrom = (storeName: string) =>
  process.env.RESEND_FROM_EMAIL || process.env.ORDER_EMAIL_FROM || `${storeName} <onboarding@resend.dev>`;

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);

/** Posts one email to Resend. Never throws. */
export async function sendEmail(msg: { to: string; subject: string; text: string; html?: string; from: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!process.env.RESEND_API_KEY) return { ok: false, error: 'RESEND_API_KEY is not set on the server.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(msg.to)) return { ok: false, error: `"${msg.to}" is not a valid email address.` };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(msg),
    });
    const body = await res.text();
    if (!res.ok) {
      let m = body.slice(0, 300);
      try { m = JSON.parse(body)?.message || m; } catch { /* keep the raw body */ }
      return { ok: false, error: `Resend ${res.status}: ${m}` };
    }
    return { ok: true, id: JSON.parse(body)?.id || 'sent' };
  } catch (e) {
    return { ok: false, error: `Resend network error: ${(e as Error).message}` };
  }
}

/** Where the admin alerts go: the notifications page overrides the first contact email. */
export const adminEmailRecipient = (s: Settings) => (s.notify_email_to || s.contact.email[0] || '').trim();
export const adminWhatsAppRecipient = (s: Settings) => waNumber(s.notify_whatsapp_to || s.whatsapp_number);

/**
 * Alerts the store (email + WhatsApp) and emails the customer their receipt.
 * Never throws and never blocks the order: a failed alert is logged, the order stays placed.
 */
export async function notifyNewOrder(number: string, opts: { force?: boolean; only?: NotificationChannel } = {}) {
  try {
    const [o, s] = await Promise.all([orderByNumber(number), getSettings()]);
    if (!o) return;
    const force = Boolean(opts.force);
    const wants = (c: NotificationChannel) => !opts.only || opts.only === c;
    const from = emailFrom(s.store_name);
    const jobs: Promise<unknown>[] = [];

    const adminEmail = adminEmailRecipient(s);
    if (wants('email_admin') && s.notify_email_enabled && adminEmail && emailConfigured() && (await claim(number, 'email_admin', adminEmail, force))) {
      jobs.push(sendEmail({
        from, to: adminEmail,
        subject: `New order ${o.number} · ${rs(o.total)}`,
        text: orderAlertText(o, `${siteUrl()}/admin/orders`),
        html: orderAlertHtml(o, s.store_name),
      }).then((r) => finish(number, 'email_admin', r.ok, r.ok ? r.id : r.error)));
    }

    if (wants('email_customer') && s.notify_email_enabled && o.email && emailConfigured() && (await claim(number, 'email_customer', o.email, force))) {
      jobs.push(sendEmail({
        from, to: o.email,
        subject: `Order Confirmation: ${o.number} · ${s.store_name}`,
        text: customerConfirmationEmail(o, s.store_name),
      }).then((r) => finish(number, 'email_customer', r.ok, r.ok ? r.id : r.error)));
    }

    const adminWa = adminWhatsAppRecipient(s);
    if (wants('whatsapp_admin') && s.notify_whatsapp_enabled && adminWa && whatsappConfigured() && (await claim(number, 'whatsapp_admin', adminWa, force))) {
      const c = whatsappConfig();
      jobs.push(sendTemplate(adminWa, c.template, c.language, orderTemplateParams(o))
        .then((r) => finish(number, 'whatsapp_admin', r.ok, r.ok ? r.id : r.error)));
    }

    await Promise.allSettled(jobs);
  } catch (e) {
    console.error('notifyNewOrder failed', number, e);
  }
}

/* ---------------- Test sends (admin panel buttons) ---------------- */

export async function sendTestEmail(): Promise<{ ok: boolean; message: string }> {
  const s = await getSettings();
  const to = adminEmailRecipient(s);
  if (!to) return { ok: false, message: 'Save an admin recipient email first.' };
  const r = await sendEmail({
    from: emailFrom(s.store_name), to,
    subject: `${s.store_name} — notification test`,
    text: `This is a test from ${siteUrl()}/admin/settings/notifications.\n\nIf you can read this, order emails will reach ${to}.`,
    html: `<p style="font-family:sans-serif">This is a test from the ${esc(s.store_name)} admin panel.<br>If you can read this, order emails will reach <strong>${esc(to)}</strong>.</p>`,
  });
  return r.ok ? { ok: true, message: `Test email sent to ${to} (id ${r.id}).` } : { ok: false, message: r.error };
}

export async function sendTestWhatsApp(): Promise<{ ok: boolean; message: string }> {
  const s = await getSettings();
  const to = adminWhatsAppRecipient(s);
  if (!to) return { ok: false, message: 'Save an admin WhatsApp number first (full international format, e.g. 923001234567).' };
  const c = whatsappConfig();
  // Without an approved order template, fall back to Meta's own 'hello_world' so the credentials and
  // the recipient can still be proven end to end.
  const useFallback = !c.template;
  const r = useFallback
    ? await sendTemplate(to, 'hello_world', 'en_US', [])
    : await sendTemplate(to, c.template, c.language, [waParam('TEST-0000'), waParam('Test Customer'), waParam('03000000000'), waParam(rs(1234)), waParam('Test item x1'), waParam('pending')]);
  if (!r.ok) return { ok: false, message: r.error };
  return {
    ok: true,
    message: useFallback
      ? `Sent Meta's sample "hello_world" template to ${to} (id ${r.id}). WHATSAPP_TEMPLATE_NAME is not set, so this only proves the credentials and recipient work — not your order template.`
      : `Test "${c.template}" sent to ${to} (id ${r.id}).`,
  };
}
