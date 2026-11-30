// One-off: fold the price-named winter collections into a single "Winter Collection".
import { createClient } from '@libsql/client';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const KEEP = 2, FOLD = [3, 4];
const c = createClient(process.env.MW_URL.startsWith('file:')
  ? { url: process.env.MW_URL }
  : { url: process.env.MW_URL, authToken: process.env.MW_TOKEN });

// The merge deletes collection rows and moves products, so write an undo file first.
if (process.env.MW_BACKUP) {
  const ids = [KEEP, ...FOLD], marks = ids.map(() => '?').join(',');
  const subs = await c.execute({ sql: `SELECT * FROM sub_categories WHERE id IN (${marks})`, args: ids });
  const prods = await c.execute({ sql: `SELECT id, sub_category_id FROM products WHERE sub_category_id IN (${marks})`, args: ids });
  fs.writeFileSync(process.env.MW_BACKUP, JSON.stringify({ at: new Date().toISOString(), sub_categories: subs.rows, products: prods.rows }, null, 1));
  console.log('undo data written to', process.env.MW_BACKUP);
}

const before = await c.execute('SELECT id, name, alias, (SELECT COUNT(*) FROM products p WHERE p.sub_category_id = s.id) n FROM sub_categories s WHERE id IN (1,2,3,4) ORDER BY id');
console.log('before:', before.rows.map(r => `${r.id} ${r.name} (${r.alias}) n=${r.n}`).join(' | '));
const total = before.rows.filter(r => Number(r.id) !== 1).reduce((a, r) => a + Number(r.n), 0);

await c.batch([
  { sql: `UPDATE products SET sub_category_id = ?, updated_at = datetime('now') WHERE sub_category_id IN (${FOLD.map(() => '?').join(',')})`, args: [KEEP, ...FOLD] },
  { sql: `UPDATE sub_categories SET name = 'Winter Collection', alias = 'winter-collection' WHERE id = ?`, args: [KEEP] },
  { sql: `DELETE FROM sub_categories WHERE id IN (${FOLD.map(() => '?').join(',')})`, args: FOLD },
], 'write');

const after = await c.execute('SELECT id, name, alias, (SELECT COUNT(*) FROM products p WHERE p.sub_category_id = s.id) n FROM sub_categories s ORDER BY id');
console.log('after: ', after.rows.map(r => `${r.id} ${r.name} (${r.alias}) n=${r.n}`).join(' | '));
const kept = after.rows.find(r => Number(r.id) === KEEP);
assert.equal(Number(kept.n), total, 'every product of the three collections must land in the kept one');
assert.equal(kept.alias, 'winter-collection', 'kept collection must carry the clean alias');
assert.ok(!after.rows.some(r => FOLD.includes(Number(r.id))), 'folded collections must be gone');
const orphan = await c.execute('SELECT COUNT(*) n FROM products WHERE sub_category_id NOT IN (SELECT id FROM sub_categories)');
assert.equal(Number(orphan.rows[0].n), 0, 'no product may be left without a collection');
console.log('MERGE OK —', total, 'products in Winter Collection, no orphans');
