import Link from 'next/link';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { approveReview, deleteReview } from '../../actions';
import { Card, H1, Notice, type SP } from '../ui';
import ConfirmButton from '../ConfirmButton';

export const metadata = { title: 'Reviews' };

type Row = { id: number; rating: number; name: string; body: string; approved: number; created_at: string; order_number: string; title: string; alias: string };

export default async function Reviews({ searchParams }: { searchParams: SP }) {
  await requirePermission('products.view');
  const rows = (await db().prepare(`SELECT r.id, r.rating, r.name, r.body, r.approved, r.created_at, r.order_number, p.title, p.alias
    FROM reviews r JOIN products p ON p.id = r.product_id ORDER BY r.approved, r.id DESC`).all()) as Row[];
  const waiting = rows.filter((r) => !r.approved);

  return (
    <>
      <H1>Reviews ({rows.length}){waiting.length > 0 && <span className="ml-3 rounded-full bg-gold/20 px-3 py-1 font-sans text-[12px] font-semibold uppercase tracking-[0.14em] text-gold-dark">{waiting.length} waiting</span>}</H1>
      <Notice sp={await searchParams} />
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
