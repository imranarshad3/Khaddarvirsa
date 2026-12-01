// What an admin picked for a bundle must never include the bundle itself (which would loop on its own page).
import assert from 'node:assert/strict';
import { bundleChoice, descriptionParts } from './catalog';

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

console.log('catalog ok');
