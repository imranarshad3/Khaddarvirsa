import { T } from '@/components/i18n/LangProvider';
import type { Metadata } from 'next';
import { allProducts, type Sort } from '@/lib/catalog';
import { getSettings, siteUrl } from '@/lib/settings';
import PageBanner, { JsonLd, breadcrumbJsonLd } from '@/components/layout/PageBanner';
import { ProductGrid } from '@/components/product/ProductCard';
import FilterBar from '@/components/product/FilterBar';
import { itemListJsonLd } from '@/lib/seo';

const CRUMBS = [{ name: 'All products', href: '/collection' }];

export async function generateMetadata(): Promise<Metadata> {
  const s = (await getSettings());
  const title = "Men's Khaddar Suits — All Products A to Z";
  const description = `Every Kamalia khaddar suit, shawl and wash & wear piece at ${s.store_name} on one page, A to Z. Cash on Delivery across Pakistan.`;
  return {
    title,
    description,
    alternates: { canonical: '/collection' },
    openGraph: { title: `${title} | ${s.store_name}`, description },
  };
}

/** The whole catalogue on one page, A to Z, with no category sections to click through. */
export default async function CollectionPage({ searchParams }: { searchParams: Promise<{ sort?: string; stock?: string }> }) {
  const { sort = 'a-z', stock } = await searchParams;
  const s = (await getSettings());
  const products = (await allProducts(sort as Sort, stock === 'in'));
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(siteUrl(), CRUMBS)} />
      <JsonLd data={itemListJsonLd(siteUrl(), `All men's khaddar suits at ${s.store_name}`,
        products.map((p) => ({ name: `${p.title} ${p.code ?? ''}`.trim(), path: `/product/${p.alias}` })))} />
      <PageBanner title="All products" crumbs={CRUMBS} subtitle="Every piece we sell on one page, A to Z." />
      <div className="container-kk mt-6">
        <FilterBar count={products.length} sort={sort} inStockOnly={stock === 'in'} defaultSort="a-z" />
        {products.length
          ? <ProductGrid products={products} sale={{ title: s.sale_title, color: s.sale_color }} eager={4} />
          : <p className="py-10 text-center"><T>No products found.</T></p>}
      </div>
    </>
  );
}
