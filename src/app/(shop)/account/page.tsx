import { getT } from '@/lib/lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { customerPhone, ordersForPhone } from '@/lib/customer';
import { isAdmin } from '@/lib/auth';
import { getSettings, whatsappLink } from '@/lib/settings';
import { accountSignOut } from '@/app/actions';
import { rs } from '@/lib/pricing';
import { ArrowRight, TruckIcon, UserIcon, WhatsappIcon } from '@/components/icons';
import TrackForm from '../track-order/TrackForm';
import ReorderButton from './ReorderButton';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Placed', cls: 'bg-gold/15 text-gold-dark' },
  confirmed: { label: 'Confirmed', cls: 'bg-ink/10 text-ink' },
  shipped: { label: 'Shipped', cls: 'bg-ink text-sand' },
  delivered: { label: 'Delivered', cls: 'bg-[#2f7d4f]/15 text-[#2f7d4f]' },
  cancelled: { label: 'Cancelled', cls: 'bg-sale/10 text-sale' },
};

const quick = 'inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-[13px] font-semibold text-ink-2 transition-colors hover:border-ink hover:text-ink';

export default async function AccountPage() {
  const t = await getT();
  const [phone, admin, s] = await Promise.all([customerPhone(), isAdmin(), getSettings()]);

  // Shown to a signed-in team member on their own account page, so the admin panel is one tap away from the shop.
  const adminBar = admin ? (
    <Link href="/admin" className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold/5 px-5 py-3.5 transition-colors hover:border-gold">
      <span className="text-[14px] text-ink-2"><strong className="text-ink">{t('Admin panel')}</strong> · {t('Manage orders, products and content')}</span>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.18em] text-gold-dark">{t('Open')} <ArrowRight className="h-4 w-4" /></span>
    </Link>
  ) : null;

  const help = (
    <div className="mt-6 flex flex-wrap gap-2">
      <Link href="/track-order" className={quick}><TruckIcon className="h-4 w-4" /> {t('Track an order')}</Link>
      <Link href="/" className={quick}>{t('Keep shopping')}</Link>
      {s.whatsapp_number && (
        <a href={whatsappLink(s.whatsapp_number)} target="_blank" rel="noopener noreferrer" className={quick}><WhatsappIcon className="h-4 w-4" /> {t('WhatsApp help')}</a>
      )}
    </div>
  );

  if (!phone) {
    return (
      <div className="container-kk py-10 md:py-16">
        <div className="mx-auto max-w-[560px]">
          {adminBar}
          <div className="overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_30px_70px_-40px_rgba(53,34,24,.45)]">
            <div className="border-b border-line bg-paper px-7 py-7 text-center md:px-9">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-sand"><UserIcon className="h-6 w-6" /></span>
              <h1 className="font-display mt-4 text-[28px] leading-tight text-ink md:text-[32px]">{t('See all your orders')}</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-body">{t('No password. Enter your mobile number and any one of your order numbers.')}</p>
            </div>
            <div className="px-7 py-7 md:px-9">
              <TrackForm number="" account />
              <p className="mt-5 text-[13px] leading-relaxed text-muted">{t('Your order number starts with KK and is in your order confirmation message. You stay signed in on this device for 30 days.')}</p>
            </div>
          </div>
          {help}
        </div>
      </div>
    );
  }

  const orders = await ordersForPhone(phone);
  return (
    <div className="container-kk py-10 md:py-16">
      <div className="mx-auto max-w-[880px]">
        {adminBar}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-dark">{t('My account')}</p>
            <h1 className="font-display mt-1 text-[32px] leading-tight text-ink md:text-[40px]">{t('Your orders')}</h1>
            <p className="mt-1 text-[14px] text-muted">{`${phone.slice(0, 4)}•••${phone.slice(-3)}`}</p>
          </div>
          <form action={accountSignOut}>
            <button className="rounded-full border border-line px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-2 transition-colors hover:border-ink hover:text-ink">{t('Sign out')}</button>
          </form>
        </div>
        {help}

        {orders.length === 0 && <p className="mt-8 rounded-[24px] border border-line bg-white p-8 text-center text-body">{t('No orders yet.')}</p>}
        <ul className="mt-8 space-y-4">
          {orders.map((o) => {
            const st = STATUS[o.status] ?? STATUS.pending;
            const placed = new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium' });
            return (
              <li key={o.number} className="rounded-[24px] border border-line bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold tracking-[0.08em] text-ink">{o.number}</p>
                    <p className="text-[13px] text-muted">{placed} · {rs(Number(o.total))}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${st.cls}`}>{t(st.label)}</span>
                </div>
                <ul className="mt-4 space-y-1 text-[14px] text-body">
                  {o.items.map((it, i) => <li key={i}>{it.qty} × {it.title}{it.code ? ` ${it.code}` : ''}</li>)}
                </ul>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <ReorderButton items={o.reorder} />
                  <Link href={`/order/${o.number}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-gold-dark hover:text-ink">{t('View details')} <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
