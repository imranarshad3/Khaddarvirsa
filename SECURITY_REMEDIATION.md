# Security Remediation Changelog

This document details the architectural vulnerabilities identified during the November 2026 security audit, the remediation steps implemented, and the verification proofs.

---

### 1. SEC-01: Admin Assistant Broken Access Control & Privilege Escalation

- **Severity:** High (CVSS 8.8)
- **Vulnerable Files:** `src/app/admin/assistant-actions.ts`, `src/lib/assistant.ts`
- **Issue:**
  The admin assistant evaluated requests using only `isAdmin()`. Any team member with a valid session could invoke read and write tools for areas they lacked permissions for (e.g. `update_settings` to alter bank account details, or `delete_product` to remove products).
- **Remediation:**
  - In `src/lib/assistant.ts`, implemented `toolPermission(tool, args)` mapping each tool to its required permission (`settings.manage`, `products.delete`, `orders.edit`, etc.).
  - In `src/app/admin/assistant-actions.ts`, `askAssistant()` verifies permissions for each tool call using `hasPermissionRule()`. If denied, it feeds back an explicit permission denial to the AI model.
  - In `confirmAssistantAction()`, `requirePermission(perm)` is verified on the server before `runWrite()`, stopping forged client submissions.

---

### 2. SEC-02: Product Copy AI Assistant Broken Access Control

- **Severity:** Medium (CVSS 6.5)
- **Vulnerable Files:** `src/app/admin/ai-actions.ts`
- **Issue:**
  `suggestProductCopy()` checked only `isAdmin()`, allowing any active team member to generate product copy and consume API rate limits.
- **Remediation:**
  - Added checks requiring `products.create` or `products.edit` via `hasPermission()`.

---

### 3. SEC-03: Client IP Spoofing in Rate Limiter

- **Severity:** Medium (CVSS 6.3)
- **Vulnerable Files:** `src/lib/rateLimit.ts`
- **Issue:**
  `clientIp()` relied on the first entry of `x-forwarded-for`, which could be spoofed by sending custom client headers.
- **Remediation:**
  - Prioritized trusted platform headers: `x-vercel-forwarded-for` and `x-real-ip`.
  - Added `isValidIp()` to validate IP structure before using it as a rate limit database key.

---

### 4. SEC-04: Rate Limit Counter Lockout State

- **Severity:** Medium (CVSS 5.3)
- **Vulnerable Files:** `src/lib/rateLimit.ts`, `src/lib/auth.ts`, `src/app/admin/actions.ts`, `src/app/admin/login/page.tsx`
- **Issue:**
  Failed authentication attempts accumulated in `rate_limits` without being cleared upon a successful login, causing premature 15-minute lockouts for users who entered an earlier typo.
- **Remediation:**
  - Exported `clearRateLimit(key)` in `rateLimit.ts` and `clearLoginThrottle(ip)` in `auth.ts`.
  - Invoked `clearLoginThrottle(ip)` upon valid owner password sign-in, valid Clerk sign-in, valid team member login, and password reset.

---

### 5. SEC-05: Missing Production Security Headers

- **Severity:** Medium (CVSS 5.0)
- **Vulnerable Files:** `next.config.ts`
- **Issue:**
  Missing Strict-Transport-Security (HSTS), Cross-Origin-Opener-Policy (COOP), and X-DNS-Prefetch-Control headers.
- **Remediation:**
  - Added `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
  - Added `Cross-Origin-Opener-Policy: same-origin-allow-popups`
  - Added `X-DNS-Prefetch-Control: on`

---

### 6. SEC-06: Missing `nosniff` on Uploads

- **Severity:** Low (CVSS 3.7)
- **Vulnerable Files:** `src/app/uploads/[file]/route.ts`
- **Issue:**
  Dynamic uploaded files served without explicit `X-Content-Type-Options: nosniff` header.
- **Remediation:**
  - Added `'X-Content-Type-Options': 'nosniff'` to the image response headers.
