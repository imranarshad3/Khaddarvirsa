import assert from 'node:assert/strict';
import { toolPermission } from './assistant';
import { hasPermissionRule } from './rbac';
import { hit, peek, clearRateLimit } from './rateLimit';

async function run() {
  console.log('--- Running Application Security & RBAC Regression Test Suite ---');

  // Test 1: Tool permission mapping completeness
  console.log('Test 1: Assistant Tool permission mapping completeness...');
  assert.equal(toolPermission('store_overview'), 'dashboard.view');
  assert.equal(toolPermission('get_settings'), 'settings.view');
  assert.equal(toolPermission('search_products'), 'products.view');
  assert.equal(toolPermission('get_product'), 'products.view');
  assert.equal(toolPermission('find_orders'), 'orders.view');
  assert.equal(toolPermission('list_categories'), 'categories.view');
  assert.equal(toolPermission('list_discounts'), 'discounts.view');
  assert.equal(toolPermission('list_pages'), 'pages.manage');

  // Write tools
  assert.equal(toolPermission('update_order'), 'orders.edit');
  assert.equal(toolPermission('save_product', { id: 123 }), 'products.edit');
  assert.equal(toolPermission('save_product', {}), 'products.create');
  assert.equal(toolPermission('delete_product'), 'products.delete');
  assert.equal(toolPermission('duplicate_product'), 'products.create');
  assert.equal(toolPermission('bulk_products', { action: 'delete' }), 'products.delete');
  assert.equal(toolPermission('bulk_products', { action: 'hide' }), 'products.edit');
  assert.equal(toolPermission('save_category'), 'categories.manage');
  assert.equal(toolPermission('save_collection'), 'categories.manage');
  assert.equal(toolPermission('delete_collection'), 'categories.manage');
  assert.equal(toolPermission('save_discount'), 'discounts.manage');
  assert.equal(toolPermission('delete_discount'), 'discounts.manage');
  assert.equal(toolPermission('save_page'), 'pages.manage');
  assert.equal(toolPermission('delete_page'), 'pages.manage');
  assert.equal(toolPermission('update_settings'), 'settings.manage');

  // Test 2: Assistant Privilege Escalation Defense: Bank details & Store settings
  console.log('Test 2: Defending against Bank Account manipulation by non-owners via Assistant...');
  const settingsPerm = toolPermission('update_settings');
  assert.equal(hasPermissionRule('staff', [], settingsPerm), false, 'Staff must NOT be able to modify store settings or bank details');
  assert.equal(hasPermissionRule('manager', [], settingsPerm), false, 'Manager must NOT be able to modify store settings or bank details');
  assert.equal(hasPermissionRule('admin', [], settingsPerm), false, 'Admin must NOT be able to modify store settings or bank details');
  assert.equal(hasPermissionRule('owner', [], settingsPerm), true, 'Owner is permitted to modify store settings');

  // Test 3: Assistant Product Deletion Defense
  console.log('Test 3: Defending against unauthorized Product Deletion via Assistant...');
  const delProductPerm = toolPermission('delete_product');
  const bulkDelPerm = toolPermission('bulk_products', { action: 'delete' });
  assert.equal(hasPermissionRule('staff', [], delProductPerm), false, 'Staff cannot delete products');
  assert.equal(hasPermissionRule('manager', [], delProductPerm), false, 'Manager cannot delete products');
  assert.equal(hasPermissionRule('admin', [], delProductPerm), true, 'Admin can delete products');
  assert.equal(hasPermissionRule('owner', [], delProductPerm), true, 'Owner can delete products');
  assert.equal(hasPermissionRule('staff', [], bulkDelPerm), false, 'Staff cannot bulk delete products');
  assert.equal(hasPermissionRule('manager', [], bulkDelPerm), false, 'Manager cannot bulk delete products');

  // Test 4: Rate limit hit, peek, and clear operations
  console.log('Test 4: Rate limit counters and clearance on successful auth...');
  const testKey = 'test_security_throttle:127.0.0.1';
  await clearRateLimit(testKey);
  assert.equal(await peek(testKey), 0, 'Initial count should be 0');

  const c1 = await hit(testKey, 60);
  assert.equal(c1, 1, 'First hit should be 1');
  const c2 = await hit(testKey, 60);
  assert.equal(c2, 2, 'Second hit should be 2');
  assert.equal(await peek(testKey), 2, 'Peek should report 2');

  await clearRateLimit(testKey);
  assert.equal(await peek(testKey), 0, 'Count should be reset to 0 after clearRateLimit');

  // Clean up
  await clearRateLimit(testKey);

  console.log('--- All Security & RBAC Regression Tests Passed (100% OK) ---');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
