import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { requirePermission } from '@/lib/auth';
import { saveStoreSettings } from '../../actions';
import { Area, BTN, Card, Field, H1, Notice, Save, type SP } from '../ui';

export const metadata = { title: 'Settings & SEO' };

export default async function SettingsPage({ searchParams }: { searchParams: SP }) {
  await requirePermission('settings.view');
  const s = (await getSettings());
  return (
    <>
      <H1>
        Settings &amp; SEO
        <Link href="/admin/settings/notifications" className={BTN}>Order notifications</Link>
      </H1>
      <Notice sp={await searchParams} />
      <form action={saveStoreSettings}>
        <Card title="Store">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Store name" name="store_name" defaultValue={s.store_name} />
            <Field label="WhatsApp number" name="whatsapp_number" defaultValue={s.whatsapp_number} placeholder="03XXXXXXXXX" />
            <div className="sm:col-span-2"><Area label="Top bulletin — one message per line, e.g. “FLAT 50% OFF”. Several take turns on phones." name="top_bar_text" rows={3} defaultValue={s.top_bar_text.join('\n')} /></div>
          </div>
        </Card>
        <Card title="Delivery">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Delivery charges (Rs)" name="shipping_charges" type="number" min={0} defaultValue={s.shipping_charges} />
            <Field label="Free delivery on orders from (Rs)" name="free_shipping_over" type="number" min={0} defaultValue={s.free_shipping_over} hint="0 = never free." />
          </div>
        </Card>
        <Card title="Contact">
          <div className="grid gap-3 sm:grid-cols-3">
            <Area label="Address lines" name="address" defaultValue={s.contact.address.join('\n')} />
            <Area label="Phone numbers, one per line" name="phone" defaultValue={s.contact.phone.join('\n')} />
            <Area label="Emails, one per line" name="email" defaultValue={s.contact.email.join('\n')} />
          </div>
          <div className="mt-3"><Area label="Social links — one per line: icon | label | URL" name="social" defaultValue={s.social.map((x) => `${x.key} | ${x.name} | ${x.link}`).join('\n')}
            hint="Icons: facebook, instagram, youtube, tiktok, twitter, linkedin." /></div>
        </Card>
        <Card title="Bank transfer & Easypaisa">
          <div className="grid gap-3">
            <Area label="Accounts — one per line: bank | account title | account number | IBAN" name="bank_details"
              defaultValue={s.bank_details.map((b) => `${b.bank} | ${b.account_title} | ${b.account_number} | ${b.iban}`).join('\n')}
              hint="Shown at checkout and on the order page when the customer picks bank transfer." />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Easypaisa account title" name="easypaisa_title" defaultValue={s.easypaisa.title} placeholder="Muhammad Rameez" />
              <Field label="Easypaisa mobile number" name="easypaisa_number" defaultValue={s.easypaisa.number} placeholder="03XXXXXXXXX"
                hint="Leave empty to hide Easypaisa at checkout." />
            </div>
            <Area label="Note for bank transfer / Easypaisa customers" name="bank_note" rows={2} defaultValue={s.bank_note} />
          </div>
        </Card>
        <Card title="Search engines (homepage)">
          <div className="grid gap-3">
            <Field label="Site title" name="seo_title" defaultValue={s.seo_title} maxLength={70} />
            <Area label="Site description" name="seo_description" rows={2} defaultValue={s.seo_description} maxLength={170} />
          </div>
        </Card>
        <Save>Save settings</Save>
      </form>
    </>
  );
}
