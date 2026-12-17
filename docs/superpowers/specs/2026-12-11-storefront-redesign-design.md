# Storefront redesign

## Intent

The React storefront still wears a free furniture template ("MayBell", purple and yellow, a sofa hero). The shop is a resell clothing store for teenagers, men's and women's pieces from any brand, and every product exists as a single item. The redesign gives it its own look, modelled on the approved mock-up (`.playwright-mcp/store-design.html`, artifact "Resell store design"), without changing behaviour.

## Goals

- Coffee-brown and white editorial look: Instrument Serif headings, Space Grotesk UI, tomato accent.
- Ticker bar, header with category navigation, search and bag count.
- Home: hanging-rail hero, category tiles, product grid with sort, "how it works" band, giant wordmark footer.
- Product card: real product image, or a drawn garment chosen from the category name when there is none. "New" and "Sold" badges; "In your bag" state.
- Cart: no quantity stepper (every product has stock 1), only Remove.
- Login, register, account, orders, order detail and checkout result pages restyled; login and register get the header.
- The store is called "Store name" everywhere until the owner chooses a name.

## Non-goals

- Slide-out bag drawer, quick-look dialog, product sizes (needs a backend field).
- Any API, cart-logic, auth or Stripe change.

## Anti-goals

- No "MayBell" and no "second-hand" wording anywhere.
- No regression in existing flows: browse, search, filter, paginate, add to cart, place order, checkout redirect, cancel order, orders list, account, password change.
- Nothing that breaks the new CSP (`font-src 'self'`, `style-src 'self' 'unsafe-inline'`): fonts are self-hosted with `@fontsource`.

## Approaches

1. **Restyle in place (chosen).** Keep every page, hook and API call; replace markup classes, add a Tailwind theme and a few shared presentational components. Smallest diff that changes the look while keeping behaviour.
2. Rebuild from the mock-up's HTML and wire the logic back in. Faster to match pixels, but rewrites working state handling and risks regressions.
3. Add a component library. Adds a dependency and its own look for a site of eight pages.

## Decisions

- Sort uses the API's existing `ordering` filter (`created_at`, `price`).
- "New" badge: product created in the last 14 days. "Sold": `stock === 0`.
- Category tiles show the first three active categories from the API.

## Verification

After each step: `npm run lint`, `npm run build`, `npm test`. At the end, a browser pass against the real Django backend at desktop and phone width through every flow listed under anti-goals.
