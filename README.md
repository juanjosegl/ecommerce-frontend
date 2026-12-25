# AM Shop — E-Commerce Storefront & Admin Panel

![AM Shop: "Si el precio cambia, te enteras antes de comprar". Un celular muestra el carrito con el aviso de que una camiseta pasó de $50.000 a $65.000, junto al catálogo de la tienda.](docs/cover.jpg)

## La historia en un minuto

Imagina que agregas una camiseta de $50.000 al carrito y te vas a almorzar. Mientras comes, la tienda le sube el precio. Vuelves, tu pantalla sigue diciendo $50.000, confirmas... y el pedido queda en $65.000.

Eso pasaba en esta tienda, y la construí yo. Lo descubrí cuando dejé de usarla como su creador y empecé a probarla como un cliente distraído. Así aparecieron [10 fallas](docs/qa/bugs/README.md), y las 10 están corregidas.

Ahora, si algo cambia mientras no miras, la tienda te lo dice, te muestra el nuevo total y espera a que decidas.

### ¿Qué es AM Shop?

Una tienda de ropa y accesorios que funciona de verdad: buscas, eliges talla y color, armas el carrito y haces el pedido. Detrás hay un panel donde el dueño maneja productos, inventario y pedidos.

Es un proyecto de portafolio, así que puedes comprar sin miedo: no se cobra ni se envía nada.

### Tres cosas que cuida

- **No vende lo que no hay.** Si dos personas quieren la última camiseta al mismo tiempo, solo una se la lleva.
- **No cambia el precio en silencio.** Si subió o bajó, te enteras antes de confirmar.
- **Se revisa sola.** Cada vez que actualizo la tienda, un programa la recorre como lo haría un cliente: 35 situaciones distintas, en computador y en celular. Otras 95 pruebas revisan la parte que no se ve.

### Pruébala

**[Entra a la tienda](https://ecommerce-frontend-ivory-nu.vercel.app/es)** y agrega algo al carrito. Para hacer un pedido, usa la [cuenta de cliente de prueba](#demo-accounts). Si llevaba rato sin visitas, puede tardar cerca de un minuto en despertar.

---

## Technical overview

A fully bilingual, light/dark-mode e-commerce frontend built with Next.js 16 and a Base UI–based design system, consuming a real NestJS backend (transactions, RBAC, caching, background jobs). Built as a portfolio piece to demonstrate production-level frontend architecture, not just static UI.

**Live site:** https://ecommerce-frontend-ivory-nu.vercel.app
**Backend repo:** [ecommerce-backend](https://github.com/juanjosegl/ecommerce-backend)
**Backend API docs:** https://am-shop-backend.onrender.com/api-docs
**Quality assurance:** [test plan, defect reports and test results](docs/qa/README.md) · [E2E report](https://juanjosegl.github.io/ecommerce-frontend/) · [API & load-test reports](https://juanjosegl.github.io/ecommerce-backend/)

> **Note:** the backend runs on Render's free tier and may take 30–50 seconds to wake up on the first request. The storefront tells visitors when that happens instead of showing an empty page.

### Demo accounts

```
Admin:     admin@ecommerce.com / CambiaEstaClave123!
Customer:  test@example.com / 123456
```

Or register a new account, or sign in with Google.

---

## What's implemented

**Storefront**
- Catalog with accent-insensitive search, sorting, and category filters that include subcategories
- Product page with image gallery and a variant picker that keeps compatible choices (changing size keeps the color when that combination exists) and marks sold-out combinations
- Cart that re-checks price and stock with the API and explains any change before the customer confirms
- Cart with persisted state (`localStorage` via Zustand), product thumbnails, and quantities capped by stock (including what is already in the cart)
- Checkout with validated Colombian shipping details (10-digit mobile starting with 3, department list) that creates a real transactional order
- Order history with a status progress bar, line totals, shipping address and a confirmation banner after purchase
- Hydration-safe rendering of persisted state, skip link, labelled controls, reduced-motion support

**Auth**
- Email/password and Google OAuth, with automatic account linking on the backend
- Shared password policy on client and server (8+ characters, a letter and a number), confirmation field, show/hide toggle
- Returns the user to where they were (e.g. checkout) after signing in, with an open-redirect guard
- One-click demo account fill on the login page
- Password recovery flow (request → emailed link → reset)
- Self-service profile editing

**Admin panel** (role-gated, separate layout with sidebar)
- Dashboard with live metrics (product/order/user counts, low-stock alerts, recent orders)
- Category management (hierarchical, with parent/child relationships)
- Product management: create/edit, dynamic variant fields, real image uploads to Cloudinary
- Inventory management: register stock movements (IN/OUT) with required reason, view movement history per variant
- Order management: expandable rows with items and shipping address; only valid status transitions are offered, and cancelling asks for confirmation because it restocks inventory
- User management: create staff/admin accounts, change roles, deactivate and reactivate users (with safeguards so an admin can't demote or deactivate themselves)

**Platform features**
- Full i18n (Spanish/English) via `next-intl`, including a locale-prefixed route structure (`/es/...`, `/en/...`)
- Light/dark theme via `next-themes`, with an indigo-on-limewash color system ("Ciudad Blanca") defined as Tailwind v4 tokens
- Fully responsive, mobile-first layouts across storefront and admin panel

---

## Tech stack

| Layer | Technology |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| UI components | [shadcn/ui](https://ui.shadcn.com) on [Base UI](https://base-ui.com) primitives (Nova preset) |
| State | [Zustand](https://github.com/pmndrs/zustand) (auth + cart, persisted) |
| Forms | `react-hook-form` + `zod` validation |
| i18n | `next-intl` |
| Theming | `next-themes` |
| HTTP client | `axios` (with request/response interceptors for auth) |
| Fonts | Young Serif (headings) + Schibsted Grotesk (body) |

---

## Architecture notes

### Route structure

```
src/app/[locale]/
├── (auth)/              route group — login, register, forgot/reset password
├── auth/callback/         Google OAuth redirect handler (kept OUTSIDE the (auth)
│                            group deliberately — it must resolve to the literal
│                            path /auth/callback to match the backend's redirect URL)
├── admin/                  role-gated layout with its own sidebar navigation
│   ├── products/[id]/         product edit page (variants + image manager)
│   └── ...
├── products/[id]/            public product detail page
├── cart/, checkout/, orders/, profile/
└── page.tsx                    storefront home (hero + catalog)
```

### State & data layer

- `src/lib/api/*` — one file per domain (`auth`, `products`, `orders`, etc.), each exporting typed functions that wrap `axios` calls. Components never call `axios` directly.
- `src/lib/api-client.ts` — a single Axios instance with an interceptor that injects the JWT from the Zustand auth store into every request, and another that clears the session on a `401`.
- `src/stores/auth-store.ts` / `cart-store.ts` — Zustand stores with `persist` middleware. Both guards (`AuthGuard`, `AdminGuard`) wait for a `hasHydrated` flag before making any redirect decision, to avoid a race condition where localStorage hasn't finished rehydrating yet on a hard refresh.

### Composition pattern with Base UI

This project uses shadcn's newer **Base UI**–backed components (not Radix). Base UI does not support the `asChild` prop pattern — composition is done via a `render` prop instead:

```tsx
// A button that opens a dropdown menu
<DropdownMenuTrigger render={<Button variant="ghost" size="icon" />}>
  <Menu className="h-5 w-5" />
</DropdownMenuTrigger>

// A link that should LOOK like a button (never wrap a <Link> in <Button>)
<Link href="/cart" className={buttonVariants({ variant: "ghost" })}>
  ...
</Link>
```

---

## Getting started locally

### Prerequisites

- Node.js 20+, pnpm
- The [backend](https://github.com/juanjosegl/ecommerce-backend) running locally (or point `NEXT_PUBLIC_API_URL` at the deployed one)

### Setup

```bash
git clone https://github.com/juanjosegl/ecommerce-frontend.git
cd ecommerce-frontend
pnpm install

# Point the frontend at your backend
echo "NEXT_PUBLIC_API_URL=http://localhost:3000" > .env.local

pnpm dev
```

Visit `http://localhost:3001/es` or `http://localhost:3001/en`.

---

## Deployment

Deployed on [Vercel](https://vercel.com) with a single environment variable (`NEXT_PUBLIC_API_URL` pointing at the Render-hosted backend). Vercel auto-detects the Next.js build and redeploys on every push to `main`.

---

## Quality assurance

[![E2E](https://github.com/juanjosegl/ecommerce-frontend/actions/workflows/e2e.yml/badge.svg)](https://github.com/juanjosegl/ecommerce-frontend/actions/workflows/e2e.yml)
[![QA (API + load)](https://github.com/juanjosegl/ecommerce-backend/actions/workflows/qa.yml/badge.svg)](https://github.com/juanjosegl/ecommerce-backend/actions/workflows/qa.yml)

- **End-to-end (Playwright):** 35 scenarios on desktop and mobile Chromium covering login, registration, protected routes, catalog search, cart, checkout and the admin panel, against a production build and the real API. Page Object Model, role/label selectors, text taken from the app's own translations. `pnpm test:e2e`
- **API (Jest + Supertest):** 95 tests in the backend repo, through the real Nest pipeline against PostgreSQL and Redis.
- **Load (k6):** catalog browsing + checkout with `smoke`, `load` and `stress` profiles and SLO thresholds.
- **CI:** GitHub Actions runs everything on each PR, push and nightly, and publishes the HTML reports to GitHub Pages.
- **Documentation:** [test plan](docs/qa/TEST-PLAN.md) (ISO 29119 / ISTQB structure), [test summary report](docs/qa/TEST-SUMMARY-REPORT.md) and a [defect log](docs/qa/bugs/README.md) with 10 bugs found, each with steps, evidence, root cause and a regression test.

---

## What I'd add with more time

- Product search (currently category filtering only)
- Pagination / infinite scroll on the catalog
- Optimistic UI on more mutations (already used for order status changes)

---

## License

MIT — built as a portfolio project by [Juan Jose Gutierrez](https://github.com/juanjosegl).
