// Run: npx tsx src/lib/seo.test.ts
import assert from 'node:assert/strict';
import { faqJsonLd, itemListJsonLd, parseFaqBody, truncateMeta } from './seo';
import { GUIDES, guideBySlug } from './guides';

// truncateMeta keeps whole words.
assert.equal(truncateMeta('short text'), 'short text');
assert.ok(truncateMeta('word '.repeat(60), 160).length <= 160);

// FAQPage schema mirrors the visible Q&A.
const faq = faqJsonLd([{ q: 'COD available?', a: 'Yes, across Pakistan.' }]);
assert.equal(faq['@type'], 'FAQPage');
assert.equal(faq.mainEntity[0].acceptedAnswer.text, 'Yes, across Pakistan.');

// ItemList URLs are absolute and ordered.
const list = itemListJsonLd('https://www.khaddarvirsa.store', 'Guides', [
  { name: 'A', path: '/guides/a' }, { name: 'B', path: '/guides/b' },
]);
assert.equal(list.numberOfItems, 2);
assert.equal(list.itemListElement[1].url, 'https://www.khaddarvirsa.store/guides/b');
assert.equal(list.itemListElement[1].position, 2);

// FAQ body parsing: needs "# Question?" headings, at least two pairs.
assert.deepEqual(parseFaqBody('Just a paragraph.\n\nAnother one.'), []);
assert.deepEqual(parseFaqBody('# One question?\n\nOnly one answer.'), []);
const parsed = parseFaqBody('# First?\n\nAnswer one.\n\n# Second?\n\nAnswer two.');
assert.equal(parsed.length, 2);
assert.equal(parsed[0].q, 'First?');

// Guides: unique slugs, real content, FAQs on every guide.
assert.equal(new Set(GUIDES.map((g) => g.slug)).size, GUIDES.length);
for (const g of GUIDES) {
  assert.ok(g.title.length > 10 && g.description.length > 50, g.slug);
  assert.ok(g.sections.length >= 3, g.slug);
  assert.ok(g.faqs.length >= 2, g.slug);
  assert.equal(guideBySlug(g.slug), g);
}
assert.equal(guideBySlug('no-such-guide'), undefined);

console.log('seo.test.ts: all assertions passed');
