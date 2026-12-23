import { T } from '@/components/i18n/LangProvider';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { imageUrl, subCategoryByAlias, subCategoryProducts, type Sort } from '@/lib/catalog';
import { itemListJsonLd, truncateMeta } from '@/lib/seo';
import { getSettings, siteUrl } from '@/lib/settings';
import PageBanner, { JsonLd, SectionBar, breadcrumbJsonLd } from '@/components/layout/PageBanner';
import { ProductGrid } from '@/components/product/ProductCard';
import FilterBar from '@/components/product/FilterBar';

type Props = { params: Promise<{ alias: string }>; searchParams: Promise<{ sort?: string; stock?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sc = (await subCategoryByAlias((await params).alias));
  if (!sc) return {};
  const store = (await getSettings()).store_name;
  // Admin-set meta wins; a real admin description is kept (trimmed); otherwise
  // a full sentence with the category keywords, instead of a bare category name.
  const description = sc.meta_description?.trim()
    || (sc.description?.trim() && sc.description.trim().length >= 40 ? truncateMeta(sc.description, 160) : '')
    || `Shop ${sc.name} (${sc.cat_name}) — men's unstitched khaddar suits in Kamalia khaddar at ${store}. Cash on Delivery across Pakistan.`;
  // An empty category page is thin content: keep it crawlable for users who land
  // there, but noindex it until products are assigned (it also leaves the sitemap).
  const products = (await subCategoryProducts(sc.id));
  return {
    title: sc.meta_title || `${sc.name} — Men's Khaddar Suits`,
    description,
    ...(sc.img ? { openGraph: { images: [imageUrl(sc.img, 'sub_cat')] } } : {}),
    alternates: { canonical: `/product-category/${sc.alias}` },
    ...(products.length === 0 ? { robots: { index: false } } : {}),
  };
}

export default async function SubCategoryPage({ params, searchParams }: Props) {
  const sc = (await subCategoryByAlias((await params).alias));
  if (!sc) notFound();
  const { sort = 'price-asc', stock } = await searchParams;
  const s = (await getSettings());
  const products = (await subCategoryProducts(sc.id, sort as Sort, stock === 'in'));
  const sale = { title: s.sale_title, color: s.sale_color };
  // Default sort lists Premium products first; show them as their own section on top.
  const premium = sort === 'price-asc' ? products.filter((p) => p.premium > 0) : [];
  const rest = premium.length ? products.filter((p) => !p.premium) : products;
  const crumbs = [{ name: sc.cat_name, href: `/main-category/${sc.cat_alias}` }, { name: sc.name, href: `/product-category/${sc.alias}` }];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(siteUrl(), crumbs)} />
      {products.length > 0 && <JsonLd data={itemListJsonLd(siteUrl(), `${sc.name} — men's khaddar suits`,
        products.map((p) => ({ name: `${p.title} ${p.code ?? ''}`.trim(), path: `/product/${p.alias}` })))} />}
      <PageBanner title={sc.name} crumbs={crumbs} />
      <div className="container-kk mt-6">
        <FilterBar count={products.length} sort={sort} inStockOnly={stock === 'in'} />
        {premium.length > 0 && (
          <section className="mb-10">
            <SectionBar title="Premium picks" />
            <ProductGrid products={premium} sale={sale} eager={4} />
          </section>
        )}
        {rest.length ? <ProductGrid products={rest} sale={sale} eager={premium.length ? 0 : 4} />
          : !premium.length && <p className="py-10 text-center"><T>No products found.</T></p>}
      </div>
    </>
  );
}
