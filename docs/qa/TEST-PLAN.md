# AM Shop — Test Plan

| | |
|---|---|
| Identifier | AMS-TP-001 |
| Version | 1.0 — 2026-12-01 |
| Author | Juan Jose Gutierrez |
| Systems under test | [ecommerce-frontend](https://github.com/juanjosegl/ecommerce-frontend) (Next.js 16) and [ecommerce-backend](https://github.com/juanjosegl/ecommerce-backend) (NestJS 11, Prisma, PostgreSQL, Redis) |
| Structure | Based on ISO/IEC/IEEE 29119-3 and ISTQB Foundation terminology |

## 1. Introduction

AM Shop is a bilingual (es/en) clothing shop with a customer storefront and an admin panel. This plan defines what is tested, how, with which tools, and when a build is good enough to release. It covers the automated suites added on 2026-12-01 and the exploratory sessions that produced the [defect log](bugs/README.md).

## 2. Scope

### 2.1 In scope

| Area | Features |
|---|---|
| Authentication | Register, login, logout, password visibility, client and server validation, protected routes and return-to-page, role-based redirects, profile, password recovery messages, brute-force rate limit |
| Catalog | Product list, search (accent-insensitive), not-found product, variant detail, English locale |
| Cart | Add, quantity limits by stock, totals, remove, persistence across reloads, guest checkout gate |
| Checkout and orders | Shipping form validation (Colombian mobile, departments), order creation, stock decrement, concurrent purchase of the last unit, out-of-stock at payment time, order history and ownership |
| Admin | Products, variants, categories, inventory movements, users and roles, order status transitions and restocking on cancel |
| Non-functional | API latency and error rate under expected and stress load; basic accessibility checks through role/label-based selectors |

### 2.2 Out of scope (and why)

| Item | Reason |
|---|---|
| Google OAuth round trip | Needs real Google credentials; the backend linking logic is covered by code review only. |
| Email delivery (Resend) | Third-party; the service is stubbed in API tests. |
| Image upload to Cloudinary | Third-party; the endpoint is out of the critical buy path. |
| Payments | The shop is cash-on-delivery by design; there is no payment gateway. |
| Production environment | Tests create users, products and orders. Production is never a test target; the load-test script refuses non-local URLs. |
| Browsers other than Chromium | Chromium desktop and mobile cover most of the target audience; Firefox/WebKit can be added as Playwright projects at no code cost. |

## 3. Test approach

### 3.1 Test levels and tools

| Level | What | Tool | Where |
|---|---|---|---|
| Unit | Order service rules, price/variant helpers | Jest, `node --test` | both repos (pre-existing) |
| API / integration | Every public and admin endpoint, through the real Nest pipeline (validation, guards, Prisma, Redis) | Jest + Supertest | `ecommerce-backend/test/api` |
| End-to-end (system) | Critical user journeys in a production build of the storefront against the real API | Playwright, Page Object Model | `ecommerce-frontend/e2e` |
| Performance | Catalog browsing and authenticated checkout under concurrent users | k6 | `ecommerce-backend/load-tests` |
| Exploratory | Session-based, charter per area (admin edge cases, error handling, copy) | Manual | findings in `docs/qa/bugs` |

### 3.2 Test design techniques

- **Equivalence partitioning and boundary values:** password policy (7/8 characters, letters only, digits only), order quantity (0, 1, 100, 101, 1.5), stock (exactly the stock, one more), pagination (`limit` 0, -5, 1, non-numeric).
- **State transition testing:** order lifecycle `PENDING → CONFIRMED → PROCESSING → SHIPPED → DELIVERED`, cancellation from each non-final state, final states, double cancellation.
- **Decision tables:** access control matrix (anonymous / customer / admin × endpoint) → 401 / 403 / 2xx.
- **Error guessing and negative testing:** mass assignment (`role` in register, `price` in order lines), unknown ids, malformed tokens, case variations of emails, concurrent purchase of the last unit.
- **Use-case testing:** the E2E journeys guest → login → checkout, register → shop, admin manages categories.

### 3.3 Test data

Every test creates its own data through the API with a unique tag (`QA-xxxxxxxx`, `E2E-xxxxxxxx`): its own category, product, stock and customer. No test depends on, or drains, the demo catalog, so tests run in parallel and in any order. The only shared data is the seeded admin account. Load tests create one product with very deep stock and 20 customers in `setup()`.

### 3.4 Known defects in the suites

A confirmed defect gets an expected-failure test (`it.failing` / `test.fail()`) tagged `BUG-xxx`. The suite stays green, the defect stays visible in every report, and the fix is detected automatically.

## 4. Risk analysis (risk-based prioritisation)

| Risk | Likelihood | Impact | Mitigation in tests |
|---|---|---|---|
| Customer charged a wrong amount | Medium | High | Server-side pricing, client-sent price rejected, checkout total vs charged total (found BUG-004) |
| Overselling stock under concurrency | Medium | High | Parallel orders for the last unit; k6 checkout on one hot product |
| Broken access control (IDOR, role escalation) | Medium | High | 401/403 matrix, order ownership, self-assigned role, deactivated users (found BUG-001, BUG-003) |
| Login/checkout broken after a release | Medium | High | `@smoke` E2E journeys on every push and nightly |
| API slow under traffic peaks | Low | Medium | k6 load and stress profiles with SLO thresholds |
| Unhandled errors (500) on bad input | High | Low | Negative API tests (found BUG-005, 006, 007, 008) |

## 5. Entry and exit criteria

**Entry:** the build compiles; migrations apply on an empty database; `GET /health` answers `200`.

**Exit (release gate):**

- 100 % of API and E2E tests pass (expected failures included as passing).
- No open defect of severity **Critical**; every **High** defect has an owner and a decision (fix or accept).
- k6 `load` profile meets the SLOs: error rate < 1 %, p95 < 500 ms for catalog requests, p95 < 1 s for `POST /orders`, checks > 99 %.

**Suspension:** testing stops and the build is rejected if the health check fails, migrations fail, or more than 20 % of E2E tests fail (a sign of an environment problem, not of individual defects).

## 6. Environments

| Environment | Composition | Used for |
|---|---|---|
| Local | Docker Postgres 16 + Redis 7 (`docker compose up -d`), backend `node dist/src/main`, storefront `next start` | Development and reproduction |
| CI | GitHub Actions `ubuntu-latest`, Postgres and Redis service containers, fresh database migrated and seeded on every run | All automated suites |

Configuration for test environments: `THROTTLE_DISABLED=true` (all test traffic comes from one IP; the rate limit itself is covered by a dedicated API test), dummy keys for Resend and Google, and a database guard that refuses to run the API suite against a non-local host.

## 7. Schedule and triggers

| Suite | Pull request | Push to `main` | Nightly | Manual |
|---|---|---|---|---|
| Unit + build (backend) | ✓ | ✓ | | ✓ |
| API (Supertest) | ✓ | ✓ | | ✓ |
| k6 | `smoke` | `load` | | any profile |
| E2E (Playwright) | ✓ | ✓ | ✓ 07:00 UTC, against the latest backend `main` | ✓ |

## 8. Deliverables

- This plan, the [test summary report](TEST-SUMMARY-REPORT.md) and the [defect log](bugs/README.md).
- Automated suites in both repositories.
- Published reports (GitHub Pages, refreshed on every push to `main`):
  - Playwright: https://juanjosegl.github.io/ecommerce-frontend/
  - API tests and k6: https://juanjosegl.github.io/ecommerce-backend/

## 9. Traceability (requirement → tests)

| Requirement | API tests | E2E tests |
|---|---|---|
| R1 Customers register with a strong password | `auth` › register: valid, duplicate, weak password, invalid email and name, unknown fields | `auth` › Registration |
| R2 Customers log in; errors don't reveal which emails exist | `auth` › login, same 401 message | `auth` › Login, incl. `BUG-010` |
| R3 Brute force is rate-limited | `auth` › 6th attempt → 429 | — |
| R4 Only admins manage catalog, inventory, users, orders | 401/403 cases in every admin suite | `auth` › customer cannot open admin |
| R5 Deactivated users lose access | `[BUG-001]` login and token | — |
| R6 Prices come from the server; stock never oversold | `orders` › DB pricing, client price rejected, race for last unit | `checkout` › happy path, stock check, `BUG-004` |
| R7 Shipping address is validated | `orders` › invalid address cases | `checkout` › invalid shipping data |
| R8 Order status follows the allowed transitions; cancel restocks once | `orders` › status transitions | — |
| R9 Cart respects stock and persists | — | `cart` |
| R10 Catalog is searchable and bilingual | `products` › list, filter, pagination | `catalog` |
| R11 Admin feedback is accurate | `[BUG-005]` to `[BUG-008]` | `admin`, incl. `BUG-007` |
| R12 API meets latency/error SLOs under load | — | k6 `load` / `stress` |
