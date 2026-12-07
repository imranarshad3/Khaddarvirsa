import type { Metadata } from 'next';
import CartPage from './CartPage';

// Server wrapper so the noindex lives in the Metadata API (and in <head>)
// instead of a raw <meta> inside the client component's body, which crawlers
// may not honour. /cart-detail is also Disallow'd in robots.txt.
export const metadata: Metadata = { title: 'Shopping Bag', robots: { index: false } };

export default function CartDetailPage() {
  return <CartPage />;
}
