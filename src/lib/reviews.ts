import { db } from './db';

export type Review = {
  id: number; product_id: number; order_number: string;
  name: string; rating: number; body: string; approved: number; created_at: string;
};

/** Approved reviews only: nothing a customer wrote reaches the shop before an admin has read it. */
export async function productReviews(productId: number) {
  return (await db().prepare('SELECT * FROM reviews WHERE product_id = ? AND approved = 1 ORDER BY id DESC LIMIT 50').all(productId)) as Review[];
}

/** Count and average for the stars and the rich-result rating; null while a product has no review. */
export function reviewStars(rows: Review[]) {
  if (!rows.length) return null;
  return { n: rows.length, avg: Math.round((rows.reduce((a, r) => a + r.rating, 0) / rows.length) * 10) / 10 };
}

/**
 * Why this order may not review this product, or null when it may. The order number is the proof of
 * purchase, so the order must really contain the piece and must already be on its way.
 */
export function reviewRejection(
  o: { status: string; items: { product_id: number | null }[] } | null | undefined,
  productId: number,
) {
  if (!o || !o.items.some((i) => Number(i.product_id) === productId)) return 'Sorry, we could not match this to your order.';
  if (o.status !== 'shipped' && o.status !== 'delivered') return 'You can review a piece once it has been dispatched.';
  return null;
}

/** First name only, so a public review never carries a customer's full name. */
export const reviewerName = (name: string) => name.trim().split(/\s+/)[0] || 'Customer';
