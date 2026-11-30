'use client';
import { useActionState, useState } from 'react';
import { useT } from '@/components/i18n/LangProvider';
import { submitReview } from '@/app/actions';
import { StarIcon } from '@/components/icons';

export default function ReviewForm({ order, productId, title }: { order: string; productId: number; title: string }) {
  const t = useT();
  const [state, action, pending] = useActionState(submitReview, null);
  // Radios keep the form working without JavaScript; the state only paints the stars up to the picked one.
  const [rating, setRating] = useState(0);

  if (state?.ok) return <p role="status" className="rounded-2xl bg-soft px-4 py-3 text-[14px] text-ink-2">{t(state.message)}</p>;

  return (
    <form action={action} className="rounded-2xl border border-line bg-white p-4">
      <input type="hidden" name="order" value={order} />
      <input type="hidden" name="product_id" value={productId} />
      <fieldset>
        <legend className="text-[14px] font-semibold text-ink">{t('How was it?')}</legend>
        <p className="mb-2 text-[13px] text-muted">{title}</p>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded p-0.5 focus-within:ring-2 focus-within:ring-gold">
              <input type="radio" name="rating" value={n} required checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <StarIcon className={`h-8 w-8 transition-colors ${n <= rating ? 'text-gold-dark' : 'text-line'}`} />
              <span className="sr-only">{n} {t(n === 1 ? 'star' : 'stars')}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={`rv-${productId}`} className="mt-3 block text-[13px] text-muted">{t('Anything you want to add? (optional)')}</label>
      <textarea id={`rv-${productId}`} name="body" rows={3} maxLength={600} className="field mt-1 text-[15px]" />
      <button disabled={pending} className="mt-3 rounded-full bg-ink px-6 py-3 text-[12px] font-semibold uppercase tracking-[0.18em] text-sand transition-colors hover:bg-gold-dark disabled:opacity-60">
        {t(pending ? 'Sending…' : 'Send review')}
      </button>
      {state && !state.ok && <p role="alert" className="mt-2 text-[14px] text-sale">{t(state.message)}</p>}
      <p className="mt-2 text-[12px] text-muted">{t('We read every review before it appears on the website.')}</p>
    </form>
  );
}
