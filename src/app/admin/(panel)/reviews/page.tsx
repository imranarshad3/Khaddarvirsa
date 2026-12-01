import Link from 'next/link';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { addReview, approveReview, deleteReview } from '../../actions';
import { Area, Card, Field, H1, Notice, Save, type SP } from '../ui';
import ConfirmButton from '../ConfirmButton';

export const metadata = { title: 'Reviews' };

type Row = { id: number; rating: number; name: string; body: string; approved: number; created_at: string; order_number: string; title: string; alias: string };

export default async function Reviews({ searchParams }: { searchParams: SP }) {
  await requirePermission('products.view');
  const rows = (await db().prepare(`SELECT r.id, r.rating, r.name, r.body, r.approved, r.created_at, r.order_number, p.title, p.alias
    FROM reviews r JOIN products p ON p.id = r.product_id ORDER BY r.approved, r.id DESC`).all()) as Row[];
  const waiting = rows.filter((r) => !r.approved);
  const products = (await db().prepare(`SELECT p.id, p.title, p.code, s.name sub_name FROM products p JOIN sub_categories s ON s.id = p.sub_category_id
    WHERE p.hidden = 0 ORDER BY s.name, p.title COLLATE NOCASE, p.code COLLATE NOCASE`).all()) as { id: number; title: string; code: string | null; sub_name: string }[];

  return (
    <>
      <H1>Reviews ({rows.length}){waiting.length > 0 && <span className="ml-3 rounded-full bg-gold/20 px-3 py-1 font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-gold-dark">{waiting.length} waiting</span>}</H1>
      <Notice sp={await searchParams} />

      <Card title="Add a review you received yourself">
        <p className="mb-4 text-[13px] text-muted">
          For a review a customer gave you on WhatsApp, on the phone or in the shop. It goes live immediately, so only
          enter words a customer really gave you — invented reviews break Google’s rules and can get the shop’s rich
          results removed.
        </p>
        <form action={addReview} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="product_id" className="label">Product</label>
              <select id="product_id" name="product_id" required defaultValue="" className="field">
                <option value="" disabled>Choose a product…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.sub_name} — {p.title}{p.code ? ` (${p.code})` : ''}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="rating" className="label">Rating</label>
              <select id="rating" name="rating" required defaultValue="5" className="field">
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{'★'.repeat(n)}{'☆'.repeat(5 - n)} — {n} star{n > 1 ? 's' : ''}</option>)}
              </select>
            </div>
            <Field label="Customer name" name="name" required maxLength={60} placeholder="Ahmed Raza" hint="Only the first name is shown in the shop." />
            <Field label="Where it came from" name="order_number" required maxLength={60} placeholder="KV-1042, or WhatsApp 0300…"
              hint="The order number if you have one, otherwise how it reached you. Kept for your records only." />
          </div>
          <Area label="What the customer said (optional)" name="body" rows={3} maxLength={2000} hint="Leave empty to record the stars alone." />
          <div><Save>Add review</Save></div>
        </form>
      </Card>

      <Card>
        {rows.length ? (
          <table className="w-full text-left align-top">
            <thead><tr className="border-b text-[12px] uppercase tracking-[0.14em] text-muted">
              <th className="py-2">Stars</th><th>Product</th><th>Customer</th><th>Review</th><th>Date</th><th className="text-right">Action</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-b last:border-0 ${r.approved ? '' : 'bg-gold/5'}`}>
                  <td className="py-2 whitespace-nowrap font-semibold text-ink">{'★'.repeat(r.rating)}<span className="text-line">{'★'.repeat(5 - r.rating)}</span></td>
                  <td className="py-2"><Link href={`/product/${r.alias}`} className="hover:underline">{r.title}</Link></td>
                  <td className="py-2">{r.name}<span className="block text-[12px] text-muted">{r.order_number}</span></td>
                  <td className="max-w-[320px] py-2 text-ink-2">{r.body || <span className="text-muted">— stars only —</span>}</td>
                  <td className="py-2 whitespace-nowrap text-muted">{r.created_at.slice(0, 10)}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    {r.approved
                      ? <span className="text-[13px] text-muted">Shown</span>
                      : <form action={approveReview} className="inline"><input type="hidden" name="id" value={r.id} />
                          <button className="text-[13px] font-semibold text-gold-dark hover:underline">Approve</button></form>}
                    <form action={deleteReview} className="ml-3 inline"><input type="hidden" name="id" value={r.id} />
                      <ConfirmButton message={`Delete this review by ${r.name}?`} className="text-[13px] text-sale hover:underline">Delete</ConfirmButton></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p>No reviews yet. Customers can rate a piece from their order page once it has been dispatched.</p>}
      </Card>
    </>
  );
}
