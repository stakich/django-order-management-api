# Storefront Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the React storefront into the approved coffee-brown resell-store look without changing any behaviour.

**Architecture:** Keep every page, hook, context and API call. Add a Tailwind theme, self-hosted fonts, a few presentational components (ticker, header, footer, garment art) and two small pure helpers with unit tests. Pages swap their markup classes onto the new components.

**Tech Stack:** React 19, TypeScript, Tailwind 3, Vite, `node --test`, `@fontsource/instrument-serif`, `@fontsource/space-grotesk`.

**Spec:** `docs/superpowers/specs/2026-12-11-storefront-redesign-design.md`

## Global Constraints

- Visible store name is exactly `Store name` (logo, `<title>`, footer wordmark `(store name)`).
- No `MayBell`/`maybell` and no `second-hand` wording in any rendered text, alt text, aria-label or `<title>`.
- Colours: brown `#4A2E05`, on-brown `#F6EFE4`, tan `#EFE6D8`, line `#DCCFBD`, ink `#2B1B06`, muted `#6B5640`, card `#F6F1EA`, accent `#D23F24`.
- Fonts: Instrument Serif (headings), Space Grotesk 400/500/600 (UI), loaded from `@fontsource` only; no request to fonts.googleapis.com (CSP `font-src 'self'`).
- No API, auth, Stripe or cart-reducer behaviour change; `npm run lint`, `npm run build`, `npm test` pass after every task.
- Touch targets ≥ 44px, visible focus ring, labels on every input.

## Review Focus

- Product with no `image_url`: card shows the drawn garment for its category, never a broken image. (Task 2 test `garmentFor`.)
- Category name that matches no garment keyword (e.g. "Accessories", "Uncategorized"): falls back to `tee`. (Task 2 test.)
- Visitor with a cart saved under the old storage key `maybell-cart-v1`: cart still loads after the rename. (Task 2 test.)
- Sort changes while on page 3: page resets to 1 so results are not empty. (Task 4 browser check.)
- Product sold while it sits in a visitor's cart: card shows Sold; cart page still lets them remove it and the order API returns its existing error. (Task 6 browser check.)

---

### Task 1: Theme, fonts and document shell

**Files:**
- Modify: `frontend/package.json` (add the two `@fontsource` packages), `frontend/tailwind.config.cjs`, `frontend/src/index.css`, `frontend/index.html`

- [ ] **Step 1:** `npm install @fontsource/instrument-serif @fontsource/space-grotesk` in `frontend/`.
- [ ] **Step 2:** In `tailwind.config.cjs` extend `colors` with `brown, onbrown, tan, line, ink, muted, card, accent` (Global Constraints values) and `fontFamily` with `serif: ["Instrument Serif", "Georgia", "serif"]`, `sans: ["Space Grotesk", "system-ui", "sans-serif"]`.
- [ ] **Step 3:** In `index.css` import `@fontsource/instrument-serif/400.css`, `@fontsource/instrument-serif/400-italic.css`, `@fontsource/space-grotesk/{400,500,600}.css`; body uses `font-sans text-ink bg-white`; global `:focus-visible` ring in `accent`; ticker keyframes disabled under `prefers-reduced-motion`.
- [ ] **Step 4:** `index.html` `<title>Store name</title>`.
- [ ] **Step 5:** Run `npm run lint && npm run build && npm test`. Expected: all pass; `grep -r googleapis dist` prints nothing.
- [ ] **Step 6:** Commit `feat(frontend): add storefront theme and self-hosted fonts`.

### Task 2: Pure helpers (garment art choice, "new" badge, sort query, cart key rename)

**Files:**
- Create: `frontend/src/catalog/catalog.ts`
- Modify: `frontend/src/api/products.ts`, `frontend/src/cart/cart.ts`
- Test: `frontend/tests/catalog.test.mjs`, `frontend/tests/cart.test.mjs`

**Interfaces:**
- Produces: `type Garment = "hoodie" | "tee" | "jacket" | "pants"`; `garmentFor(categoryName: string): Garment`; `isNewProduct(createdAt: string, now?: Date): boolean` (true when within 14 days, false for unparsable dates); `type ProductOrdering = "-created_at" | "price" | "-price"`; `buildProductQuery(search: string, page: number, categoryId: number | null, ordering: ProductOrdering): URLSearchParams`; `getProducts(search, page, categoryId, ordering, signal)`.
- Cart: `CART_STORAGE_KEY = "store-cart-v1"`; `readCart` falls back to legacy key `"maybell-cart-v1"` when the new key is absent.

- [ ] **Step 1: Write failing tests** in `tests/catalog.test.mjs`:
  - `garmentFor("Hoodies") === "hoodie"`, `garmentFor("Zip hoodie") === "hoodie"`, `garmentFor("T-shirts") === "tee"`, `garmentFor("Tees") === "tee"`, `garmentFor("Jackets") === "jacket"`, `garmentFor("Coats") === "jacket"`, `garmentFor("Pants") === "pants"`, `garmentFor("Jeans") === "pants"`, `garmentFor("Accessories") === "tee"`, `garmentFor("") === "tee"`.
  - `isNewProduct("2026-12-01T00:00:00Z", new Date("2026-12-10T00:00:00Z")) === true`; 20 days earlier → `false`; `isNewProduct("nope") === false`.
  - `buildProductQuery("  hood ", 2, 5, "price").toString() === "page=2&ordering=price&search=hood&category=5"`; `buildProductQuery("", 1, null, "-created_at").toString() === "page=1&ordering=-created_at"`.
- [ ] **Step 2:** Add to `tests/cart.test.mjs`: a fake `localStorage` holding only `maybell-cart-v1` with one valid item → `readCart()` returns that item.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (module/exports missing).
- [ ] **Step 4:** Implement the interfaces above. `garmentFor` matches lower-cased keywords: `hood|sweat` → hoodie, `jacket|coat|bomber|fleece` → jacket, `pant|jean|trouser|cargo|short` → pants, else tee. `getProducts` uses `buildProductQuery`.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(frontend): add catalog helpers, product ordering and cart key rename`.

### Task 3: Shell components (ticker, header, footer, garment art)

**Files:**
- Create: `frontend/src/components/GarmentArt.tsx`, `frontend/src/components/Ticker.tsx`, `frontend/src/components/Footer.tsx`
- Modify: `frontend/src/components/Header.tsx`

**Interfaces:**
- Consumes: `Garment`, `garmentFor` (Task 2).
- Produces: `<GarmentArt garment={Garment} color?={string} className?={string} />` (inline SVG, `aria-hidden`); `<Ticker />`; `<Footer />`; `Header` props become `{ search?: string; onSearchChange?: (v: string) => void; categories?: Category[]; categoryId?: number | null; onCategoryChange?: (id: number | null) => void }`.

- [ ] **Step 1:** `GarmentArt`: the four garment paths from the mock-up (`.playwright-mcp/store-design.html` `<symbol>`s) as one component.
- [ ] **Step 2:** `Ticker`: brown band, four store notes from the mock-up, duplicated for the loop, second copy `aria-hidden`.
- [ ] **Step 3:** `Header`: sticky; text logo `Store name` linking `/`; when `categories` given, "Shop all" plus each category as `aria-pressed` buttons; search toggle button (aria-expanded) revealing a labelled input when `onSearchChange` given; account links kept exactly (My orders, username → /account, Logout / Sign in, Register); bag link to `/cart` with count badge.
- [ ] **Step 4:** `Footer`: links (Shop, My orders, Account), test-mode note, wordmark `(store name)` `aria-hidden`.
- [ ] **Step 5:** Run `npm run lint && npm run build && npm test`. Expected: PASS.
- [ ] **Step 6:** Commit `feat(frontend): add storefront header, ticker, footer and garment art`.

### Task 4: Home page and product card

**Files:**
- Modify: `frontend/src/App.tsx`, `frontend/src/components/ProductCard.tsx`

**Interfaces:**
- Consumes: Task 2 helpers, Task 3 components, `useCart().items`.
- Produces: `ProductCard` props `{ product: Product; onAdd: () => void; addingDisabled: boolean; inCart: boolean }`.

- [ ] **Step 1:** `App.tsx`: Ticker, Header (with categories/search), hero (serif headline "Your next favourite piece already has a story", sub-line "Streetwear for him and her, picked one piece at a time. No restocks, no duplicates.", hanging rail of `GarmentArt`), tiles for the first three active categories (click sets category and scrolls to `#products`), section title = selected category name or "Just dropped", sort `<select>` (Newest first / Price, low to high / Price, high to low) that resets page to 1, grid, existing pagination restyled, "How one-of-one shopping works" band (3 steps from the mock-up), Footer. Loading, error and empty states kept; error text drops the `127.0.0.1` hint and says "Could not load products. Try again in a moment."
- [ ] **Step 2:** `ProductCard`: 4:5 image box; `image_url` → `<img alt={name}>`, else `GarmentArt` from `garmentFor(category_name)`; badges Sold (`stock === 0`) or New (`isNewProduct`); price `en-IE` EUR; button text `Sold out` / `In your bag ✓` (disabled, tan) / `Add to bag`.
- [ ] **Step 3:** Run `npm run lint && npm run build && npm test`. Expected: PASS.
- [ ] **Step 4:** Commit `feat(frontend): redesign home page and product card`.

### Task 5: Cart page without quantity stepper

**Files:**
- Modify: `frontend/src/pages/CartPage.tsx`

- [ ] **Step 1:** Wrap in Ticker/Header/Footer; each line: image or `GarmentArt`, name, category, price, Remove button (calls existing `remove`). Delete the −/+ controls and their `setQuantity` calls. Subtotal and the existing place-order flow, messages and disabled states unchanged; primary button styled `bg-ink text-white`.
- [ ] **Step 2:** Run `npm run lint && npm run build && npm test`. Expected: PASS.
- [ ] **Step 3:** Commit `feat(frontend): restyle cart for single-piece items`.

### Task 6: Remaining pages

**Files:**
- Modify: `frontend/src/pages/LoginPage.tsx`, `RegisterPage.tsx`, `AccountPage.tsx`, `OrdersPage.tsx`, `OrderPage.tsx`, `CheckoutResultPage.tsx`, `README.md` (storefront description line: drop "MayBell-inspired")

- [ ] **Step 1:** Every page renders Ticker, Header, Footer around a `max-w-[1240px]` content area; headings `font-serif`; inputs `h-12 border-line rounded-md`; primary buttons `bg-ink text-white`, secondary outlined; status colours keep their meaning (error stays red text with `role="alert"`). No logic, route or API call changes.
- [ ] **Step 2:** Run `grep -rniE "maybell|second.?hand|furniture" frontend/src frontend/index.html`. Expected: only the legacy key constant in `cart.ts`.
- [ ] **Step 3:** Run `npm run lint && npm run build && npm test`. Expected: PASS.
- [ ] **Step 4:** Commit `feat(frontend): restyle account, auth, orders and checkout pages`.

### Task 7: Browser verification against the real backend

- [ ] **Step 1:** Start Postgres (running), Django (`manage.py runserver`) and `npm run dev`; create a customer and products in two categories, one with stock 0 and one with an image.
- [ ] **Step 2:** At 1280px and 390px: browse, search, category nav, tiles, sort (from page 2 → back to page 1), pagination, add to bag, Sold card, register, login, place order, order detail, cancel order, orders list, account password change, checkout redirect error with test keys absent. Expected: every flow works as before; no console errors; no layout overflow at 390px.
- [ ] **Step 3:** Fix any defect in the owning task's files, rerun lint/build/test, commit `fix(frontend): …`.
