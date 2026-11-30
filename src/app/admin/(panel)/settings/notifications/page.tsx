import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import {
  adminEmailRecipient,
  adminWhatsAppRecipient,
  emailConfigured,
  emailFrom,
  lastSuccesses,
  recentNotifications,
  type NotificationRow,
} from '@/lib/notify';
import { whatsappConfig, whatsappConfigured } from '@/lib/whatsapp';
import { retryNotification, saveNotificationSettings, testEmailNotification, testWhatsAppNotification } from '../../../actions';
import { Back, BTN, Card, Check, Field, H1, Notice, Save, type SP } from '../../ui';

export const metadata = { title: 'Notifications' };

const CHANNEL_LABELS: Record<string, string> = {
  email_admin: 'Admin email',
  email_customer: 'Customer email',
  whatsapp_admin: 'Admin WhatsApp',
};

const Status = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <p className={`flex items-start gap-2 text-[13px] ${ok ? 'text-emerald-800' : 'text-sale'}`}>
    <span aria-hidden>{ok ? '✓' : '✕'}</span>
    <span>{children}</span>
  </p>
);

function Last({ row }: { row?: NotificationRow }) {
  if (!row) return <p className="text-[12px] text-muted">No successful send recorded yet.</p>;
  return (
    <p className="text-[12px] text-muted">
      Last success: order <strong className="text-ink-2">{row.order_number}</strong> to {row.recipient} on {row.created_at.slice(0, 16)}.
    </p>
  );
}

export default async function NotificationsPage({ searchParams }: { searchParams: SP }) {
  await requirePermission('settings.view');
  const [s, log, last] = await Promise.all([getSettings(), recentNotifications(12), lastSuccesses()]);
  const wa = whatsappConfig();
  const emailReady = emailConfigured();
  const waReady = whatsappConfigured();

  return (
    <>
      <Back href="/admin/settings">Settings &amp; SEO</Back>
      <H1>Notifications</H1>
      <Notice sp={await searchParams} />

      <form action={saveNotificationSettings}>
        <Card title="Email notifications (Resend)">
          <Check
            label="Email me when a new order arrives"
            name="notify_email_enabled"
            defaultChecked={s.notify_email_enabled}
            hint="Also sends the customer their order confirmation."
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field
              label="Admin recipient email"
              name="notify_email_to"
              type="email"
              defaultValue={s.notify_email_to}
              placeholder={s.contact.email[0] || 'orders@example.com'}
              hint={s.notify_email_to ? undefined : `Empty: falls back to the first contact email (${s.contact.email[0] || 'none set'}).`}
            />
          </div>
          <div className="mt-4 space-y-1.5 rounded-xl bg-soft/60 p-4">
            <Status ok={emailReady}>
              {emailReady ? 'RESEND_API_KEY is set on the server.' : 'RESEND_API_KEY is missing — no email can be sent.'}
            </Status>
            <Status ok={Boolean(adminEmailRecipient(s))}>
              {adminEmailRecipient(s) ? `Alerts go to ${adminEmailRecipient(s)}.` : 'No recipient saved.'}
            </Status>
            <p className="text-[12px] text-muted">Sent from <code>{emailFrom(s.store_name)}</code> (set with RESEND_FROM_EMAIL).</p>
            <Last row={last.email_admin} />
          </div>
          <div className="mt-4">
            <button formAction={testEmailNotification} className={BTN}>Send test email</button>
          </div>
        </Card>

        <Card title="WhatsApp notifications (Meta Cloud API)">
          <Check
            label="Send me a WhatsApp message when a new order arrives"
            name="notify_whatsapp_enabled"
            defaultChecked={s.notify_whatsapp_enabled}
            hint="Needs an approved WhatsApp template — see the setup note below."
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field
              label="Admin WhatsApp number"
              name="notify_whatsapp_to"
              inputMode="tel"
              defaultValue={s.notify_whatsapp_to}
              placeholder="923001234567"
              hint="Full international number, country code first, no + or spaces. 03xx numbers are converted to 923xx."
            />
          </div>
          <div className="mt-4 space-y-1.5 rounded-xl bg-soft/60 p-4">
            <Status ok={waReady}>
              {waReady
                ? `Credentials set (phone number ID ${wa.phoneId}, Graph ${wa.version}).`
                : 'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing — no WhatsApp message can be sent.'}
            </Status>
            <Status ok={Boolean(wa.template)}>
              {wa.template
                ? `Template "${wa.template}" (${wa.language}).`
                : 'WHATSAPP_TEMPLATE_NAME is not set. A test can still send Meta’s sample template, but order alerts will not go out.'}
            </Status>
            <Status ok={Boolean(adminWhatsAppRecipient(s))}>
              {adminWhatsAppRecipient(s) ? `Alerts go to ${adminWhatsAppRecipient(s)}.` : 'No recipient saved.'}
            </Status>
            <Last row={last.whatsapp_admin} />
          </div>
          <div className="mt-4">
            <button formAction={testWhatsAppNotification} className={BTN}>Send test WhatsApp</button>
          </div>
        </Card>

        <Save>Save settings</Save>
      </form>

      <Card title="Recent notifications" className="mt-5">
        {log.length === 0 ? (
          <p className="text-[13px] text-muted">Nothing sent yet. Place a test order, or use the test buttons above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead className="border-b border-line text-[11px] uppercase tracking-[0.14em] text-muted">
                <tr><th className="py-2">Order</th><th>Channel</th><th>Status</th><th>Recipient</th><th>When</th><th>Detail</th></tr>
              </thead>
              <tbody>
                {log.map((r) => (
                  <tr key={r.id} className="border-b border-line/70 text-[13px] last:border-0">
                    <td className="py-2 font-semibold text-ink-2">{r.order_number}</td>
                    <td>{CHANNEL_LABELS[r.channel] ?? r.channel}</td>
                    <td className={r.status === 'sent' ? 'text-emerald-700' : r.status === 'failed' ? 'text-sale' : 'text-muted'}>{r.status}</td>
                    <td className="max-w-[180px] truncate" title={r.recipient ?? ''}>{r.recipient}</td>
                    <td className="whitespace-nowrap text-muted">{r.created_at.slice(0, 16)}</td>
                    <td className="max-w-[260px]">
                      <span className="block truncate text-muted" title={r.detail ?? ''}>{r.status === 'failed' ? r.detail : ''}</span>
                      {r.status === 'failed' && (
                        <form action={retryNotification} className="mt-1">
                          <input type="hidden" name="order_number" value={r.order_number} />
                          <input type="hidden" name="channel" value={r.channel} />
                          <button className="text-[12px] font-semibold uppercase tracking-[0.12em] text-gold-dark hover:underline">Retry</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Setting up the WhatsApp template">
        <ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-ink-2">
          <li>In Meta Business Manager open <strong>WhatsApp Manager → Message templates → Create template</strong>, category <strong>Utility</strong>.</li>
          <li>Body: <code className="block whitespace-pre-wrap rounded bg-soft/70 p-2 text-[12px]">New order {'{{1}}'} from {'{{2}}'} ({'{{3}}'}). Total {'{{4}}'}. Items: {'{{5}}'}. Status: {'{{6}}'}.</code></li>
          <li>After Meta approves it, set <code>WHATSAPP_TEMPLATE_NAME</code> and <code>WHATSAPP_TEMPLATE_LANGUAGE</code> in the server environment and redeploy.</li>
          <li>API credentials are never entered here — they stay in server environment variables.</li>
        </ol>
        <p className="mt-3 text-[12px] text-muted">
          A failed notification never cancels an order. Each order is alerted once per channel; use Retry above to send again.
          See also <Link href="/admin/settings" className="text-gold-dark hover:underline">Settings &amp; SEO</Link> for the store contact details.
        </p>
      </Card>
    </>
  );
}
