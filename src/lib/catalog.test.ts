// What an admin picked for a bundle must never include the bundle itself (which would loop on its own page).
import assert from 'node:assert/strict';
import { bundleChoice, descriptionParts, productMetaDescription, productMetaTitle, type ProductRow } from './catalog';
import { truncateMeta } from './seo';

// The product list posts strings; a bundle being edited is id 7.
assert.deepEqual(bundleChoice(['3', '5'], 7), [3, 5], 'picked pieces are kept in order');
assert.deepEqual(bundleChoice(['3', '3', '5'], 7), [3, 5], 'the same piece twice counts once');
assert.deepEqual(bundleChoice(['3', '7', '5'], 7), [3, 5], 'a bundle can never contain itself');
assert.deepEqual(bundleChoice([], 7), [], 'a normal product has no pieces');
assert.deepEqual(bundleChoice(['', 'x', '0', '-2', '1.5', null, undefined, '4'], 7), [4], 'anything that is not a product id is dropped');
assert.deepEqual(bundleChoice(['3', '5'], null), [3, 5], 'a brand new product has no id to exclude yet');
assert.equal(bundleChoice(Array.from({ length: 40 }, (_, i) => String(i + 1)), 7).length, 12, 'a deal is capped at twelve pieces');
assert.ok(!bundleChoice(Array.from({ length: 40 }, (_, i) => String(i + 1)), 7).includes(7), 'the cap still excludes the bundle itself');

// The description is one box in admin: a "Fabric: Khaddar" line is a details row, where the meterage goes.
const d = descriptionParts([
  'A warm khaddar suit for winter.',
  'Fabric: Khaddar',
  'Fabric length: 2.5 meters',
  '• Unstitched shirt and trouser',
  '- Dry clean only',
  'Note that colours can look slightly different on a screen: that is normal.',
  '',
].join('\n'));
assert.deepEqual(d.specs, [['Fabric', 'Khaddar'], ['Fabric length', '2.5 meters']], 'Key: value lines become the details table');
assert.deepEqual(d.bullets, ['Unstitched shirt and trouser', 'Dry clean only'], 'bullet and dash lines become the list');
assert.deepEqual(d.prose, ['A warm khaddar suit for winter.', 'Note that colours can look slightly different on a screen: that is normal.'],
  'a sentence that happens to contain a colon stays prose');
assert.deepEqual(descriptionParts(''), { prose: [], specs: [], bullets: [] }, 'an empty description shows nothing');
assert.deepEqual(descriptionParts('Fabric:   Khaddar  ').specs, [['Fabric', 'Khaddar']], 'extra spacing is trimmed');
assert.deepEqual(descriptionParts('Fabric:').specs, [], 'a key with nothing after it is not a details row');

// Real catalogue descriptions write the cutting as a bulleted "Length: 4 Meters" line, sometimes two to a line.
const real = descriptionParts([
  'Premium Khaddi by Kamalia Khaddar, a combination of elegance and simplicity.',
  '• Perfect for summer season',
  '•\tFabric: Premium Wash & Wear',
  '• Length: 4.25 Meters',
  'Length : 7 Meters & Width: 1 Yard',
  'Measurement: 7 Meters | Width: 36 Inches',
  '• Comes in branded box packaging',
].join('\n'));
assert.deepEqual(real.specs, [
  ['Fabric', 'Premium Wash & Wear'], ['Length', '4.25 Meters'],
  ['Length', '7 Meters'], ['Width', '1 Yard'], ['Measurement', '7 Meters'], ['Width', '36 Inches'],
], 'a bulleted detail is still a detail, and two details on one line become two rows');
assert.deepEqual(real.bullets, ['Perfect for summer season', 'Comes in branded box packaging'], 'bullets without a key stay bullets');
assert.equal(real.prose.length, 1, 'only the opening paragraph stays prose');
assert.deepEqual(descriptionParts('Fabric: Wash & Wear').specs, [['Fabric', 'Wash & Wear']], 'an "&" inside a value is not a second detail');

// SEO: the product meta description must be a full sentence, never the first bullet fragment.
const kk626: ProductRow = {
  id: 1, sub_category_id: 1, alias: 'cotton-khaddi-kk-626', title: 'Cotton Khaddi', description: [
    '• 100% Cotton Made', '• High Quality Khaddar', '• Free Shipping & Allowed to open parcel',
    'Fabric: 100% Cotton Khaddar', 'Length: 7 Meters', 'Width: 33 Inches',
  ].join('\n'), price: 3400, sale_price: 1699, img: 'kk-626.jpg', code: 'KK-626', in_stock: 1, stock: null,
  on_sale: 1, youtube_link: null, hidden: 0, premium: 1, meta_title: null, meta_description: null,
  created_at: '2026-12-02', updated_at: '2026-12-02', sub_name: 'Cotton Khaddi', sub_alias: 'cotton-khaddi',
  cat_name: 'Cotton Khaddi', cat_alias: 'cotton-khaddi',
};
assert.equal(productMetaDescription(kk626, 1699, 'Khaddar Virsa'),
  'Buy Cotton Khaddi KK-626 — men\'s unstitched khaddar suit in 100% Cotton Khaddar, 7 Meters. Rs 1,699 at Khaddar Virsa. Cash on Delivery across Pakistan.',
  'KK-626 gets fabric, length, real price and COD instead of "• 100% Cotton Made"');
assert.ok(productMetaDescription(kk626, 1699, 'Khaddar Virsa').length <= 160, 'meta description fits the 160-character cap');
assert.equal(productMetaTitle(kk626), 'Cotton Khaddi KK-626 — Men\'s Unstitched Khaddar Suit', 'khaddar pieces get the keyword phrase in the meta title');
assert.equal(productMetaDescription({ ...kk626, description: '', code: 'KK-999', alias: 'cotton-khaddi-kk-999' }, 1699, 'Khaddar Virsa'),
  'Buy Cotton Khaddi KK-999 — men\'s unstitched khaddar suit. Rs 1,699 at Khaddar Virsa. Cash on Delivery across Pakistan.',
  'a product with no details at all still gets a complete sentence, with no invented fabric or length');
assert.equal(productMetaDescription({ ...kk626, meta_description: 'Admin wrote this one.' }, 1699, 'Khaddar Virsa'),
  'Admin wrote this one.', 'an admin-set meta description always wins');
assert.equal(productMetaTitle({ ...kk626, cat_name: 'Accessories', sub_name: 'Shawls', title: 'Wool Shawl', code: null }),
  'Wool Shawl', 'a non-khaddar piece never gets the khaddar-suit phrase in its title');
assert.equal(truncateMeta('word '.repeat(50).trim(), 160).length <= 160, true, 'long meta text is capped');
assert.ok(!truncateMeta('word '.repeat(50).trim(), 160).endsWith('wor'), 'truncation never cuts a word in half');

console.log('catalog ok');
