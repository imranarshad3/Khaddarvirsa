import assert from 'node:assert/strict';
import {
  PERMISSIONS,
  hasPermissionRule,
} from './rbac';

console.log('--- Running RBAC Unit Tests ---');

// 1. Owner has all permissions
for (const p of PERMISSIONS) {
  assert.equal(
    hasPermissionRule('owner', [], p),
    true,
    `Owner must have permission ${p}`
  );
}

// 2. Staff permissions
assert.equal(hasPermissionRule('staff', [], 'orders.view'), true);
assert.equal(hasPermissionRule('staff', [], 'products.view'), true);
assert.equal(hasPermissionRule('staff', [], 'settings.manage'), false);
assert.equal(hasPermissionRule('staff', [], 'products.delete'), false);
assert.equal(hasPermissionRule('staff', [], 'team.manage'), false);
assert.equal(hasPermissionRule('staff', [], 'team.invite'), false);

// 3. Manager permissions
assert.equal(hasPermissionRule('manager', [], 'orders.edit'), true);
assert.equal(hasPermissionRule('manager', [], 'products.edit'), true);
assert.equal(hasPermissionRule('manager', [], 'analytics.view'), true);
assert.equal(hasPermissionRule('manager', [], 'settings.manage'), false);
assert.equal(hasPermissionRule('manager', [], 'team.manage'), false);

// 4. Admin permissions
assert.equal(hasPermissionRule('admin', [], 'products.create'), true);
assert.equal(hasPermissionRule('admin', [], 'products.delete'), true);
assert.equal(hasPermissionRule('admin', [], 'team.view'), true);
assert.equal(hasPermissionRule('admin', [], 'team.invite'), true);
assert.equal(hasPermissionRule('admin', [], 'settings.manage'), false, 'Admin cannot manage core store credentials/settings');

// 5. Custom permissions
assert.equal(hasPermissionRule('custom', ['products.view', 'products.create'], 'products.view'), true);
assert.equal(hasPermissionRule('custom', ['products.view', 'products.create'], 'products.create'), true);
assert.equal(hasPermissionRule('custom', ['products.view', 'products.create'], 'products.delete'), false);
assert.equal(hasPermissionRule('custom', ['products.view', 'products.create'], 'settings.manage'), false);

// 6. Wildcard override
assert.equal(hasPermissionRule('custom', ['*'], 'settings.manage'), true);

console.log('RBAC Unit Tests Passed: 100% OK');
