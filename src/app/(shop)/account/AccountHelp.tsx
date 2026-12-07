import Link from 'next/link';
import { getT } from '@/lib/lang';
import { getSettings, whatsappLink } from '@/lib/settings';
import { TruckIcon, WhatsappIcon } from '@/components/icons';

const quick = 'inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-[13px] font-semibold text-ink-2 transition-colors hover:border-ink hover:text-ink';

/** The same row of escape hatches on the account page and its sign-in page. */
export default async function AccountHelp() {
  const [t, s] = await Promise.all([getT(), getSettings()]);
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      <Link href="/track-order" className={quick}><TruckIcon className="h-4 w-4" /> {t('Track an order')}</Link>
      <Link href="/" className={quick}>{t('Keep shopping')}</Link>
      {s.whatsapp_number && (
        <a href={whatsappLink(s.whatsapp_number)} target="_blank" rel="noopener noreferrer" className={quick}><WhatsappIcon className="h-4 w-4" /> {t('WhatsApp help')}</a>
      )}
    </div>
  );
}
