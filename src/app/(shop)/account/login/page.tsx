import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getT } from '@/lib/lang';
import { customerPhone } from '@/lib/customer';
import { UserIcon } from '@/components/icons';
import TrackForm from '../../track-order/TrackForm';
import AccountHelp from '../AccountHelp';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function AccountLoginPage() {
  if (await customerPhone()) redirect('/account');
  const t = await getT();
  return (
    <div className="container-kk py-10 md:py-16">
      <div className="mx-auto max-w-[560px]">
        <div className="overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_30px_70px_-40px_rgba(53,34,24,.45)]">
          <div className="border-b border-line bg-paper px-7 py-7 text-center md:px-9">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-sand"><UserIcon className="h-6 w-6" /></span>
            <h1 className="font-display mt-4 text-[28px] leading-tight text-ink md:text-[32px]">{t('Sign in to your account')}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-body">{t('No password. Enter your mobile number and any one of your order numbers.')}</p>
          </div>
          <div className="px-7 py-7 md:px-9">
            <TrackForm number="" account />
            <p className="mt-5 text-[13px] leading-relaxed text-muted">{t('Your order number starts with KK and is in your order confirmation message. You stay signed in on this device for 30 days.')}</p>
          </div>
        </div>
        <AccountHelp />
      </div>
    </div>
  );
}
