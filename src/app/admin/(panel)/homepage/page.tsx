import Link from 'next/link';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import { saveHomepage, saveHomepageContent } from '../../actions';
import { Area, Card, Field, H1, Notice, Save, type SP } from '../ui';

export const metadata = { title: 'Homepage' };

export default async function Homepage({ searchParams }: { searchParams: SP }) {
  await requirePermission('settings.view');
  const s = await getSettings();
  const { sliders } = s;
  const featured = (await db().prepare('SELECT id, name, home_order_no FROM sub_categories WHERE featured = 1 ORDER BY home_order_no, name').all()) as { id: number; name: string; home_order_no: number }[];
  return (
    <>
      <H1>Homepage</H1>
      <Notice sp={await searchParams} />
      <Card title="Slider">
        <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          {sliders.map((s, i) => <img key={i} src={s.img} alt={`Slide ${i + 1}`} className="aspect-[2.4] w-full rounded object-cover" loading="lazy" />)}
        </div>
        <form action={saveHomepage} className="grid gap-3">
          <Area label="Slides — one per line: image URL | link (optional)" name="sliders" rows={Math.max(4, sliders.length + 1)}
            defaultValue={sliders.map((s) => `${s.img} | ${s.link}`).join('\n')} hint="Delete a line to remove a slide; reorder lines to reorder slides." />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="new_slide">Add a slide image (wide, about 1920×800)</label>
              <input id="new_slide" type="file" name="new_slide" accept="image/jpeg,image/png,image/webp,image/gif" /></div>
            <Field label="Link for the new slide" name="new_slide_link" placeholder="/main-category/winter-unstitched" />
          </div>
          <div><Save /></div>
        </form>
      </Card>
      <Card title="Homepage text">
        <form action={saveHomepageContent} className="grid gap-3">
          {sliders.length > 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
              Slider images are set above, so the homepage shows the slider instead of these headlines and hero photos. Remove the slides to use this text.
            </p>
          )}
          <Area label="Hero headlines — one per line: headline | smaller text under it" name="home_hero" rows={5}
            defaultValue={s.home_hero.map((h) => `${h.title} | ${h.text}`).join('\n')}
            hint="Used on the big rotating banners when no slider images are set. Leave empty to keep the built-in wording (which is also shown in Urdu)." />
          <Area label="“Why shop with us” strip — one per line: title | small text" name="home_perks" rows={5}
            defaultValue={s.home_perks.map((h) => `${h.title} | ${h.text}`).join('\n')}
            hint="Four lines look best. Leave empty to keep the built-in four." />
          <Field label="“Our craftsmanship” heading" name="home_craft_title" defaultValue={s.home_craft_title} placeholder="A Story of Heritage, Craft & Grace" />
          <Area label="“Our craftsmanship” paragraph" name="home_craft_text" rows={3} defaultValue={s.home_craft_text}
            hint="Leave empty to keep the built-in paragraph." />
          <div className="mb-1 grid grid-cols-3 gap-2">
            {s.home_hero_photos.map((h, i) => <img key={i} src={h.img} alt={`Hero photo ${i + 1}`} className="aspect-[2.4] w-full rounded object-cover" loading="lazy" />)}
          </div>
          <Area label="Hero photos — one per line: image URL | focus % (0–100)" name="home_hero_photos" rows={Math.max(3, s.home_hero_photos.length + 1)}
            defaultValue={s.home_hero_photos.map((h) => `${h.img} | ${h.focus}`).join('\n')}
            hint="Focus % is where the person stands across the photo, so phones crop around them. Leave empty to keep the built-in photos." />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="new_hero_photo">Add hero photos (wide, about 1600×900)</label>
              <input id="new_hero_photo" type="file" name="new_hero_photo" accept="image/jpeg,image/png,image/webp,image/gif" multiple />
              <p className="mt-1 text-[13px] text-muted">Pick several photos at once to add several slides. Up to 8 photos in total. One save must stay under 4&nbsp;MB altogether, so add large photos in small batches.</p></div>
          </div>
          <div><Save /></div>
        </form>
      </Card>
      <Card title="Featured collections">
        <p className="mb-2 text-muted">Shown on the homepage in this order. Change them on each collection (“Feature on homepage” and “Homepage order”).</p>
        <ol className="list-decimal pl-5">
          {featured.map((f) => <li key={f.id}><Link href={`/admin/categories/${f.id}`} className="text-primary">{f.name}</Link> <span className="text-muted">(order {f.home_order_no})</span></li>)}
        </ol>
      </Card>
    </>
  );
}
