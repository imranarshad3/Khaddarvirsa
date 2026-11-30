// Role-Based Access Control (RBAC) definition and permission checks for Khaddar Virsa
export const PERMISSIONS = [
  'dashboard.view',
  'products.view',
  'products.create',
  'products.edit',
  'products.delete',
  'orders.view',
  'orders.create',
  'orders.edit',
  'orders.delete',
  'customers.view',
  'customers.edit',
  'categories.view',
  'categories.manage',
  'discounts.view',
  'discounts.manage',
  'analytics.view',
  'pages.manage',
  'subscribers.view',
  'team.view',
  'team.invite',
  'team.manage',
  'settings.view',
  'settings.manage',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_GROUPS: { name: string; permissions: { key: Permission; label: string }[] }[] = [
  {
    name: 'Dashboard & Reports',
    permissions: [
      { key: 'dashboard.view', label: 'View Dashboard' },
      { key: 'analytics.view', label: 'View Analytics & Reports' },
    ],
  },
  {
    name: 'Products & Catalogue',
    permissions: [
      { key: 'products.view', label: 'View Products' },
      { key: 'products.create', label: 'Create Products' },
      { key: 'products.edit', label: 'Edit Products & Inventory' },
      { key: 'products.delete', label: 'Delete Products' },
      { key: 'categories.view', label: 'View Categories & Collections' },
      { key: 'categories.manage', label: 'Manage Categories & Collections' },
    ],
  },
  {
    name: 'Orders & Customers',
    permissions: [
      { key: 'orders.view', label: 'View Orders' },
      { key: 'orders.create', label: 'Create Manual Orders' },
      { key: 'orders.edit', label: 'Update Order Status & Tracking' },
      { key: 'orders.delete', label: 'Cancel & Delete Orders' },
      { key: 'customers.view', label: 'View Customers' },
      { key: 'customers.edit', label: 'Edit Customers' },
    ],
  },
  {
    name: 'Discounts & Marketing',
    permissions: [
      { key: 'discounts.view', label: 'View Discount Codes' },
      { key: 'discounts.manage', label: 'Create & Edit Discounts' },
      { key: 'subscribers.view', label: 'View Newsletter Subscribers' },
      { key: 'pages.manage', label: 'Manage Content Pages' },
    ],
  },
  {
    name: 'Team & Store Settings',
    permissions: [
      { key: 'team.view', label: 'View Team Members' },
      { key: 'team.invite', label: 'Invite Team Members' },
      { key: 'team.manage', label: 'Manage Team Roles & Permissions' },
      { key: 'settings.view', label: 'View Store Settings' },
      { key: 'settings.manage', label: 'Manage Store & Payment Settings' },
    ],
  },
];

export const ROLES = ['owner', 'admin', 'manager', 'staff', 'custom'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner / Super Admin',
  admin: 'Administrator',
  manager: 'Operations Manager',
  staff: 'Store Staff',
  custom: 'Custom Role',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  owner: 'Full access to all modules, team management, billing and store settings.',
  admin: 'Manage catalogue, orders, discounts and customer operations. Cannot remove owner or alter store ownership.',
  manager: 'Manage orders, fulfillment, stock levels and view analytical reports.',
  staff: 'View and process orders, check stock and view products.',
  custom: 'Custom granular permissions configured per team member.',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<Exclude<Role, 'custom'>, Permission[]> = {
  owner: [...PERMISSIONS],
  admin: [
    'dashboard.view',
    'products.view',
    'products.create',
    'products.edit',
    'products.delete',
    'orders.view',
    'orders.create',
    'orders.edit',
    'orders.delete',
    'customers.view',
    'customers.edit',
    'categories.view',
    'categories.manage',
    'discounts.view',
    'discounts.manage',
    'analytics.view',
    'pages.manage',
    'subscribers.view',
    'team.view',
    'team.invite',
    'settings.view',
  ],
  manager: [
    'dashboard.view',
    'products.view',
    'products.edit',
    'orders.view',
    'orders.edit',
    'customers.view',
    'categories.view',
    'discounts.view',
    'analytics.view',
    'subscribers.view',
  ],
  staff: [
    'dashboard.view',
    'products.view',
    'orders.view',
    'orders.edit',
    'customers.view',
  ],
};

/** Checks whether a role + custom permissions grant the requested permission. */
export function hasPermissionRule(
  role: string,
  userPermissions: string[] | null | undefined,
  required: Permission | string
): boolean {
  if (role === 'owner') return true;
  const list = new Set<string>();
  if (role in DEFAULT_ROLE_PERMISSIONS) {
    for (const p of DEFAULT_ROLE_PERMISSIONS[role as Exclude<Role, 'custom'>]) list.add(p);
  }
  if (Array.isArray(userPermissions)) {
    for (const p of userPermissions) list.add(p);
  }
  return list.has('*') || list.has(required);
}
