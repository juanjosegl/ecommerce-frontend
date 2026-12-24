# Quality assurance — AM Shop

Automated and manual testing for the AM Shop storefront and its API: end-to-end tests with Playwright, API tests with Supertest, load tests with k6, all running in GitHub Actions with published reports, plus a test plan and written defect reports.

| Document | What it answers |
|---|---|
| [Test plan](TEST-PLAN.md) | What is tested, how, with which techniques and tools, and when a build may ship |
| [Test summary report](TEST-SUMMARY-REPORT.md) | What happened in the last test cycle: results, performance numbers, risks, recommendation |
| [Defect log](bugs/README.md) | 10 defects, all fixed, with steps to reproduce, evidence, root-cause analysis and resolution |

**Live reports** (rebuilt by CI on every push to `main`):

- Playwright E2E — https://juanjosegl.github.io/ecommerce-frontend/
- API tests and k6 load test — https://juanjosegl.github.io/ecommerce-backend/

## Test pyramid

```
                 ┌───────────────┐
                 │  E2E (35 × 2) │  Playwright · this repo · e2e/
                 ├───────────────┤
             ┌───┴───────────────┴───┐
             │    API tests (95)     │  Jest + Supertest · backend · test/api/
             ├───────────────────────┤
         ┌───┴───────────────────────┴───┐
         │       Unit tests (11)         │  Jest / node:test · both repos
         └───────────────────────────────┘
   + load tests (k6, 3 profiles) · backend · load-tests/
```

Most checks live at the API level, where they are fast (the whole API suite runs in under a minute) and precise. E2E tests cover only what needs a browser: the journeys a customer actually takes and the UI's own logic (cart, validation, guards, translations).

## How the suites are built

- **Real dependencies.** API tests boot the real Nest application (same validation pipe and guards as production) against PostgreSQL and Redis. E2E tests drive a production build of the storefront against that real API. Nothing is mocked except outgoing email.
- **Each test owns its data.** Tests create their own customer, category, product and stock through the API, tagged with a random id. They never depend on the demo catalog, so they run in parallel and in any order.
- **Page Object Model.** `e2e/pages/*` wrap each screen; specs read as user journeys.
- **Selectors by role and label, text from the app's own translations.** `getByRole("button", { name: t.checkout.placeOrder })` uses `src/messages/es.json`, so a copy change never breaks a test, and a control without an accessible name cannot be selected (an accessibility check for free).
- **Known defects stay visible.** Each open bug has a test marked as an expected failure (`test.fail()` / `it.failing`) and tagged `BUG-xxx`. CI stays green; when the bug is fixed, the test turns red to remind you to remove the marker.
- **Safe by default.** The API suite refuses to run against a non-local database, and the k6 script refuses non-local URLs unless `ALLOW_REMOTE=true`.

## Run everything locally

Prerequisites: Node 24, pnpm 11, Docker. Both repositories side by side:

```
Ecommerce/
├── ecommerce-backend/
└── ecommerce-frontend/
```

**1. Database and API** (in `ecommerce-backend`)

```powershell
docker compose up -d
docker exec ecommerce_postgres psql -U ecommerce_user -d postgres -c "CREATE DATABASE ecommerce_test"
$env:DATABASE_URL = "postgresql://ecommerce_user:ecommerce_pass@localhost:5432/ecommerce_test"
pnpm install; pnpm exec prisma migrate deploy; pnpm exec prisma db seed
```

**2. API tests** — the suite uses `ecommerce_test` by default and writes an HTML report to `reports/api/index.html`.

```powershell
pnpm test:api
```

**3. Start the API for E2E and load tests** (keep it running in its own terminal):

```powershell
$env:THROTTLE_DISABLED = "true"; $env:JWT_SECRET = "local-qa"; $env:RESEND_API_KEY = "re_dummy"; $env:GOOGLE_CLIENT_ID = "x"; $env:GOOGLE_CLIENT_SECRET = "x"; $env:GOOGLE_CALLBACK_URL = "http://localhost:3000/auth/google/callback"
pnpm build; node dist/src/main
```

**4. E2E tests** (in `ecommerce-frontend`). Playwright builds and starts the storefront on port 3001 by itself.

```powershell
pnpm install; pnpm exec playwright install chromium
pnpm test:e2e
```

Useful variants: `pnpm test:e2e:ui` (interactive), `pnpm test:e2e --grep @smoke`, `pnpm test:e2e --project=mobile-chrome`, `pnpm exec playwright show-report`.

**5. Load tests** (in `ecommerce-backend`) — see [load-tests/README.md](https://github.com/juanjosegl/ecommerce-backend/blob/main/load-tests/README.md).

## Continuous integration

| Repository | Workflow | Runs | Publishes |
|---|---|---|---|
| ecommerce-backend | `QA` (`.github/workflows/qa.yml`) | unit + build, API tests, k6 (`smoke` on PRs, `load` on `main`, any profile on demand) | API HTML report + k6 HTML dashboard → GitHub Pages |
| ecommerce-frontend | `E2E` (`.github/workflows/e2e.yml`) | Playwright on desktop and mobile Chromium, against the backend's `main` checked out into the same job; also nightly | Playwright HTML report → GitHub Pages |

Every run writes a short result table to the job summary, and uploads traces, videos and the API log when something fails.

## ISTQB alignment

The plan and reports use ISTQB Foundation Level (CTFL v4.0) vocabulary and techniques: test levels and types, equivalence partitioning, boundary value analysis, decision tables, state transition testing, error guessing, risk-based prioritisation, entry/exit criteria, and severity vs priority.
