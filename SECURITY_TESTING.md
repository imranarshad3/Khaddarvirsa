# Security Testing & Penetration Guide

This document explains how to run security tests and verify the defensive posture of Khaddar Virsa.

## 1. Running Automated Security Regression Tests

The repository includes automated unit, integration, and security tests. Run them locally:

```bash
npm test
```

This executes:
1. `src/lib/rbac.test.ts`: Role-Based Access Control matrix verification.
2. `src/lib/security.test.ts`:
   - Assistant tool permission completeness (ensuring all 21 tools map to strict permissions).
   - Privilege escalation defense (ensuring non-owners cannot alter store settings or bank credentials).
   - Unauthorized inventory tampering and deletion defenses.
   - Rate limit hit, peek, and throttle clearing mechanics.
3. `src/lib/team.test.ts`:
   - Member invitation, acceptance, token hashing, role elevation blocks, and SuperAdmin revocation.
4. `src/lib/orders.test.ts`:
   - Server-side price recalculation, discount validation, and payment reference checks.
5. `src/lib/notify.test.ts`:
   - Notification sanitization and HTML escaping in email alerts.

## 2. Type & Lint Integrity

Ensure that no implicit `any` or unsanitized inputs pass the build:

```bash
npm run typecheck
npm run lint
```

## 3. Production Build & Header Verification

Build the production bundle locally:

```bash
npm run build
```

Verify live headers on the production domain:

```bash
curl -I https://www.khaddarvirsa.store
```

Expected security headers:
- `content-security-policy`
- `cross-origin-opener-policy: same-origin-allow-popups`
- `strict-transport-security: max-age=63072000; includeSubDomains; preload`
- `x-content-type-options: nosniff`
- `x-dns-prefetch-control: on`
- `x-frame-options: SAMEORIGIN`
- `permissions-policy: camera=(), microphone=(), geolocation=()`
