# AM Shop — Test Summary Report

| | |
|---|---|
| Identifier | AMS-TSR-001 (for plan [AMS-TP-001](TEST-PLAN.md)) |
| Test cycle | 2026-12-01 |
| Builds | backend `main@8f50ee0` · frontend `main@0599520` (plus the test code added in this cycle) |
| Environment | Local: Windows 11, Node 24, Docker Postgres 16 + Redis 7, storefront as a production build (`next start`). The same suites run in GitHub Actions on every push. |
| Author | Juan Jose Gutierrez |

> **Update, 2026-12-24: all 10 defects are fixed.** The re-test ran on the fix branches: 95 of 95 API tests and 66 of 66 E2E tests passed (4 more skipped by design, admin on mobile), with no expected failures left. The re-test also found and fixed a layout problem: on phones, a long product name pushed the checkout form off the screen. Load tests were not repeated. The rest of this report describes the 2026-12-01 cycle as it was.

## 1. Summary

The critical journeys — register, log in, browse, add to cart, check out, and see the order — **work end to end**, and the API held up well under load (0 errors across ~15,600 requests, p95 under 250 ms even at 170 concurrent users).

Testing found **10 defects**: 2 High, 5 Medium, 3 Low. The two High ones should block a release of a real shop:

- **[BUG-004](bugs/BUG-004.md)** — the checkout can show a total that differs from the amount charged.
- **[BUG-001](bugs/BUG-001.md)** — a deactivated user keeps full access, including an ex-admin.

**Recommendation:** fix BUG-001 and BUG-004 before the next release; schedule the Medium defects for the following sprint. One global Prisma exception filter would close BUG-005, BUG-006 and the backend half of BUG-007 at once.

## 2. Execution results

| Suite | Tool | Tests | Passed | Expected failures (known bugs) | Failed | Skipped | Duration |
|---|---|---|---|---|---|---|---|
| Backend unit | Jest | 10 | 10 | 0 | 0 | 0 | 3 s |
| Frontend unit | node:test | 1 file | ✓ | 0 | 0 | 0 | < 1 s |
| API (integration) | Jest + Supertest | 89 | 78 | 11 | 0 | 0 | 11–45 s |
| E2E desktop + mobile | Playwright | 60 | 53 | 5 | 0 | 2 ¹ | 1 min 49 s |
| Load (`smoke`, `load`, `stress`) | k6 | 3 runs | 3 | — | 0 | — | 7 min |

¹ The two admin-panel scenarios are run on desktop only by design.

**Stability:** the E2E suite was run four extra times back to back (`--repeat-each=2`, twice; 224 executions) with no flaky results. Each test creates its own users, products and stock, so tests run in parallel in any order.

### 2.1 Coverage by area

| Area | API tests | E2E scenarios ² | Defects found |
|---|---|---|---|
| Authentication and sessions | 22 | 12 | BUG-001, BUG-002, BUG-010 |
| Catalog, products and categories | 25 | 4 | BUG-005, BUG-006, BUG-009 |
| Cart | — | 7 | — |
| Checkout and orders | 27 | 5 | BUG-004 |
| Admin (users, inventory; category UI) | 15 | 2 | BUG-003, BUG-007, BUG-008 |

² Each scenario runs on desktop and mobile Chromium (admin: desktop only).

## 3. Performance results (k6)

Scenarios run in parallel: **browse** (catalog list, categories, product detail, with think time) and **checkout** (log in, place an order with a shipping address, list my orders). All checkouts buy the *same* product, to stress the row lock that prevents overselling.

| Profile | Virtual users (browse + checkout) | Requests | Error rate | p95 all | p95 catalog | p95 `POST /orders` | p99 all | Orders placed |
|---|---|---|---|---|---|---|---|---|
| smoke | 2 + 1, 30 s | 88 | 0 % | 83 ms | 67 ms | 45 ms | 101 ms | 7 |
| load | 30 + 5, 3 min | 3,592 | 0 % | 62 ms | 57 ms | 69 ms | 84 ms | 169 |
| stress | 150 + 20, 3.5 min | 11,938 | 0 % | 225 ms | 232 ms | 205 ms | 942 ms | 515 |

All SLO thresholds passed in every profile (errors < 1 %, catalog p95 < 500 ms, order p95 < 1 s, checks > 99 %). No oversell: stock decreased by exactly the number of orders.

**Observations**

- Latency stays flat up to the expected load. Under stress the **tail** grows faster than the median (p99 ≈ 4× p95, max 2.2 s): the first thing to saturate is the catalog request, which returns 100 products with all variants and images in one response (`GET /products?limit=100`). Server-side search and pagination (already noted as a `shortcut:` in `src/lib/api/products.ts`) would cut both payload and tail latency.
- These numbers come from a developer laptop and **are not a forecast for production**: the live API runs on Render's free tier (0.1 CPU, sleeps when idle). The profiles are ready to run against a dedicated staging environment (`ALLOW_REMOTE=true`).

## 4. Defects

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | — |
| High | 2 | BUG-001, BUG-004 |
| Medium | 5 | BUG-002, BUG-003, BUG-005, BUG-007, BUG-009 |
| Low | 3 | BUG-006, BUG-008, BUG-010 |

Full reports, with steps, evidence and root-cause analysis: [defect log](bugs/README.md).

**Patterns worth fixing at the root rather than one by one**

1. **Rules enforced only in the browser** (BUG-003, BUG-004, and the admin-panel safeguards in general). Every business rule needs to live in the API.
2. **Database errors leak as 500** (BUG-005, BUG-006, BUG-007, BUG-008). A global exception filter mapping Prisma `P2002 → 409`, `P2003 → 400/409`, plus `ParseIntPipe` on numeric query params.
3. **Authentication ignores account state and email normalisation** (BUG-001, BUG-002).

## 5. Other observations (not filed as defects)

- **Accessibility:** icon-only buttons without an accessible name in the admin tables (edit/delete in Categories). Customer-facing pages did well: every control the E2E suite uses is reachable by role and label, which is how the tests select elements.
- **Test environments:** the global rate limit (30 requests/min per IP, 5/min for login and register) made the API unusable for any automated suite. A `THROTTLE_DISABLED` switch was added for test environments only; the limit itself stays covered by a dedicated test (6th login attempt → 429).
- **Deployment risk to review:** Express does not trust proxy headers here, so behind Render's proxy all visitors may share the same rate-limit bucket. Not verified, to avoid sending test traffic to production; worth checking with `app.set('trust proxy', 1)` on staging.

## 6. Residual risks

- Google sign-in, email delivery and Cloudinary uploads are not covered by automation (see the plan's out-of-scope list).
- Only Chromium was automated. Adding Firefox and WebKit is a configuration change in `playwright.config.ts`.
- Performance was measured on local hardware, not on a production-like environment.

## 7. Approval

| Role | Name | Decision |
|---|---|---|
| QA (2026-12-01) | Juan Jose Gutierrez | Conditional pass: release after BUG-001 and BUG-004 are fixed |
| QA (2026-12-24) | Juan Jose Gutierrez | Pass: all 10 defects fixed and re-tested |
