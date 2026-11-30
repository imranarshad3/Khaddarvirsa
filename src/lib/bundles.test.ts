// What an admin picked for a bundle must never include the bundle itself (which would loop on its own page).
import assert from 'node:assert/strict';
import { bundleChoice } from './catalog';

// The product list posts strings; a bundle being edited is id 7.
assert.deepEqual(bundleChoice(['3', '5'], 7), [3, 5], 'picked pieces are kept in order');
assert.deepEqual(bundleChoice(['3', '3', '5'], 7), [3, 5], 'the same piece twice counts once');
assert.deepEqual(bundleChoice(['3', '7', '5'], 7), [3, 5], 'a bundle can never contain itself');
assert.deepEqual(bundleChoice([], 7), [], 'a normal product has no pieces');
assert.deepEqual(bundleChoice(['', 'x', '0', '-2', '1.5', null, undefined, '4'], 7), [4], 'anything that is not a product id is dropped');
assert.deepEqual(bundleChoice(['3', '5'], null), [3, 5], 'a brand new product has no id to exclude yet');
assert.equal(bundleChoice(Array.from({ length: 40 }, (_, i) => String(i + 1)), 7).length, 12, 'a deal is capped at twelve pieces');
assert.ok(!bundleChoice(Array.from({ length: 40 }, (_, i) => String(i + 1)), 7).includes(7), 'the cap still excludes the bundle itself');

console.log('bundles ok');
