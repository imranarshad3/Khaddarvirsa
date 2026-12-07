import { getT } from '@/lib/lang';
import type { Metadata } from 'next';
import Link from 'next/link';
import { customerPhone, ordersForPhone } from '@/lib/customer';
import { isAdmin } from '@/lib/auth';
import { accountSignOut } from '@/app/actions';
import { PAYMENT_METHODS } from '@/lib/orders';
import { rs } from '@/lib/pricing';
import { ArrowRight, CheckIcon, TruckIcon, UserIcon } from '@/components/icons';
import AccountHelp from './AccountHelp';
import ReorderButton from './ReorderButton';

export const metadata: Metadata = { title: 'My account', robots: { index: false } };

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Placed', cls: 'bg-gold/15 text-gold-dark' },
  confirmed: { label: 'Confirmed', cls: 'bg-ink/10 text-ink' },
  shipped: { label: 'Shipped', cls: 'bg-ink text-sand' },
  delivered: { label: 'Delivered', cls: 'bg-[#2f7d4f]/15 text-[#2f7d4f]' },
  cancelled: { label: 'Cancelled', cls: 'bg-sale/10 text-sale' },
};

const eyebrow = 'text-[11px] font-semibold uppercase tracking-[0.24em] text-gold-dark';
const placedOn = (v: string) => new Date(v.replace(' ', 'T') + 'Z').toLocaleDateString('en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium' });

export default async function AccountPage() {
  const t = await getT();
  const [phone, admin] = await Promise.all([customerPhone(), isAdmin()]);

  // Shown to a signed-in team member on their own account page, so the admin panel is one tap away from the shop.
  const adminBar = admin ? (
    <Link href="/admin" className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-gold/5 px-5 py-3.5 transition-colors hover:border-gold">
      <span className="text-[14px] text-ink-2"><strong className="text-ink">{t('Admin panel')}</strong> · {t('Manage orders, products and content')}</span>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.18em] text-gold-dark">{t('Open')} <ArrowRight className="h-4 w-4" /></span>
    </Link>
  ) : null;

  if (!phone) {
    return (
      <div className="container-kk py-10 md:py-16">
        <div className="mx-auto max-w-[560px]">
          {adminBar}
          <div className="rounded-[28px] border border-line bg-white p-8 text-center shadow-[0_30px_70px_-40px_rgba(53,34,24,.45)] md:p-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-sand"><UserIcon className="h-6 w-6" /></span>
            <h1 className="font-display mt-4 text-[28px] leading-tight text-ink md:text-[32px]">{t('My account')}</h1>
            <p className="mx-auto mt-2 max-w-[380px] text-[15px] leading-relaxed text-body">{t('Sign in to see every order you have placed, its status and its full details.')}</p>
            <Link href="/account/login" className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-8 text-[12px] font-semibold uppercase tracking-[0.22em] text-white transition-colors hover:bg-gold-dark">
              {t('Log in')} <ArrowRight className="h-4 w-4" />
            </Link>
            <p className="mt-4 text-[13px] text-muted">{t('No password needed — your mobile number and one order number is enough.')}</p>
          </div>
          <AccountHelp />
        </div>
      </div>
    );
  }

  const orders = await ordersForPhone(phone);
  // Cancelled orders are still listed, but they never cost the customer anything.
  const spent = orders.filter((o) => o.status !== 'cancelled').reduce((a, o) => a + Number(o.total), 0);
  const stats = [
    { label: 'Orders', value: String(orders.length) },
    { label: 'Spent', value: rs(spent), wide: true },
    { label: 'Delivered', value: String(orders.filter((o) => o.status === 'delivered').length) },
  ];

  return (
    <div className="bg-cream/40 pb-16">
      <section className="border-b border-line bg-ink text-sand">
        <div className="container-kk py-10 md:py-12">
          <div className="mx-auto flex max-w-[880px] flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-gold">{t('My account')}</p>
              <h1 className="font-display mt-2 text-[30px] leading-tight text-white md:text-[40px]">{t('Your orders')}</h1>
              <p className="mt-1 text-[14px] text-sand/70">{`${phone.slice(0, 4)}•••${phone.slice(-3)}`}</p>
            </div>
            <form action={accountSignOut}>
              <button className="rounded-full border border-sand/30 px-5 py-2.5 text-[12px] font-semibold uppercase tracking-[0.18em] text-sand transition-colors hover:border-sand hover:text-white">{t('Sign out')}</button>
            </form>
          </div>
          {/* Spent takes the full width on phones: a lifetime total like Rs. 125,400 does not fit a third of a 320px screen. */}
          <dl className="mx-auto mt-7 grid max-w-[880px] grid-cols-2 gap-3 sm:grid-cols-3">
            {stats.map((x) => (
              <div key={x.label} className={`rounded-2xl border border-sand/15 bg-white/5 px-3 py-4 text-center sm:px-4 ${x.wide ? 'order-first col-span-2 sm:order-none sm:col-span-1' : ''}`}>
                <dd className="font-display whitespace-nowrap text-[20px] leading-none text-white md:text-[26px]">{x.value}</dd>
                <dt className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-sand/60">{t(x.label)}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="container-kk">
        <div className="mx-auto max-w-[880px] pt-8">
          {adminBar}
          <AccountHelp />

          {orders.length === 0 && <p className="mt-8 rounded-[24px] border border-line bg-white p-8 text-center text-body">{t('No orders yet.')}</p>}

          <ul className="mt-8 space-y-5">
            {orders.map((o) => {
              const st = STATUS[o.status] ?? STATUS.pending;
              return (
                <li key={o.number} className="overflow-hidden rounded-[24px] border border-line bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-paper px-6 py-4">
                    <div>
                      <p className="font-semibold tracking-[0.08em] text-ink">{o.number}</p>
                      <p className="text-[13px] text-muted">{placedOn(o.created_at)} · {o.items.reduce((a, i) => a + i.qty, 0)} {t('items')}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${st.cls}`}>{t(st.label)}</span>
                  </div>

                  <div className="grid gap-6 p-6 md:grid-cols-[1.3fr_1fr]">
                    <ul className="divide-y divide-line">
                      {o.items.map((i, n) => (
                        <li key={n} className="flex items-center gap-3 py-3 first:pt-0">
                          <span className="relative shrink-0">
                            <img src={i.img ?? '/brand/favicon.svg'} alt="" width={48} height={60} className="h-[60px] w-12 rounded-xl object-cover" />
                            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-semibold text-sand">{i.qty}</span>
                          </span>
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="line-clamp-2 text-[14px] font-semibold text-ink">{i.title}</span>
                            {i.code && <span className="text-[12px] text-muted">{i.code}</span>}
                          </span>
                          <span className="text-[14px] font-semibold text-ink">{rs(i.unit_price * i.qty)}</span>
                        </li>
                      ))}
                    </ul>

                    <div>
                      <dl className="space-y-2 text-[14px]">
                        <div className="flex justify-between"><dt className="text-muted">{t('Subtotal')}</dt><dd>{rs(Number(o.subtotal))}</dd></div>
                        {Number(o.discount) > 0 && <div className="flex justify-between text-sale"><dt>{t('Discount')} {o.discount_code && `(${o.discount_code})`}</dt><dd>− {rs(Number(o.discount))}</dd></div>}
                        <div className="flex justify-between"><dt className="text-muted">{t('Shipping')}</dt><dd>{Number(o.shipping) ? rs(Number(o.shipping)) : t('Free')}</dd></div>
                        <div className="flex items-baseline justify-between border-t border-line pt-2.5"><dt className="font-semibold text-ink">{t('Total')}</dt><dd className="font-display text-[22px] text-ink">{rs(Number(o.total))}</dd></div>
                      </dl>
                      <div className="mt-4 space-y-2 border-t border-line pt-4 text-[13px]">
                        <p className={eyebrow}>{t('Delivery')}</p>
                        <p className="flex items-start gap-2 text-muted"><TruckIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" /><span>{o.city} · {t(PAYMENT_METHODS[o.payment_method])}</span></p>
                        {o.tracking && o.status !== 'cancelled' && (
                          <p className="flex items-start gap-2 text-muted"><CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-gold-dark" /><span>{o.courier || t('Courier')}: <span className="select-all font-semibold text-ink">{o.tracking}</span></span></p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-4">
                    <ReorderButton items={o.reorder} />
                    <Link href={`/order/${o.number}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-gold-dark hover:text-ink">{t('Full order page')} <ArrowRight className="h-4 w-4" /></Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
