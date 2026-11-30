// Run: npx tsx --conditions=react-server src/lib/settings.test.ts
import assert from 'node:assert/strict';
import { homePhotoRows, homeTextRows } from './settings';

// Blank rows are dropped, a missing second column becomes an empty string, and whitespace is trimmed.
assert.deepEqual(homeTextRows([['  Hello  ', '  there  '], ['', 'orphan'], ['  ', ''], ['Solo']]), [
  { title: 'Hello', text: 'there' },
  { title: 'Solo', text: '' },
]);
// Caps: one long paste cannot wreck the layout.
assert.deepEqual(homeTextRows([['x'.repeat(200), 'y'.repeat(400)]]), [{ title: 'x'.repeat(120), text: 'y'.repeat(240) }]);
assert.deepEqual(homeTextRows([['x'.repeat(200), 'y'.repeat(400)]], 60, 120), [{ title: 'x'.repeat(60), text: 'y'.repeat(120) }]);
// At most 8 rows.
assert.equal(homeTextRows(Array.from({ length: 12 }, (_, i) => [`t${i}`, 'd'])).length, 8);

assert.deepEqual(homePhotoRows([[' /a.webp ', ' 66 ']]), [{ img: '/a.webp', focus: 66 }]);
assert.deepEqual(homePhotoRows([['/a.webp', '0']]), [{ img: '/a.webp', focus: 0 }]); // a real 0 must survive
assert.deepEqual(homePhotoRows([['/a.webp', '']]), [{ img: '/a.webp', focus: 50 }]);
assert.deepEqual(homePhotoRows([['/a.webp', 'left']]), [{ img: '/a.webp', focus: 50 }]);
assert.deepEqual(homePhotoRows([['/a.webp', '-20'], ['/b.webp', '480']]), [{ img: '/a.webp', focus: 0 }, { img: '/b.webp', focus: 100 }]);
assert.deepEqual(homePhotoRows([['', '50']]), []);
assert.equal(homePhotoRows(Array.from({ length: 12 }, (_, i) => [`/p${i}.webp`, '50'])).length, 8);

console.log('settings ok');
