# Playwright in 5 minutes

## What it is and why it is worth knowing

Your Django tests check the API. Your `node --test` tests check frontend logic. Neither checks
that a *real browser* clicking through the *real UI* works: that the button exists, the route
is right, the API call is wired up.

Playwright drives a real browser (Chromium, Firefox, WebKit) from code. Tests like this are
called **end-to-end (E2E)** tests. Job ads mention Playwright (or the older Cypress and
Selenium) often, especially for full-stack roles. You don't have to love testing; knowing how
to write two or three of these is enough to talk about it.

## Run it

```bash
docker compose up -d          # the API
cd frontend
npm run test:e2e              # starts Vite if it isn't running, opens Chromium headless, runs e2e/
npx playwright test --ui      # same, with a window where you can watch every step
```

## The test, line by line (`frontend/e2e/storefront.spec.ts`)

```ts
test("a shopper can put a piece in the bag and see it in the cart", async ({ page }) => {
```
Each test gets a fresh `page`: a new browser tab with empty storage.

```ts
  await page.goto("/");
```
Opens `baseURL + "/"`; `baseURL` is set in `playwright.config.ts`.

```ts
  await page.getByRole("button", { name: "Add to bag" }).first().click();
```
Finds elements the way a user (or screen reader) sees them: *a button labelled "Add to bag"*,
not a CSS class that may change tomorrow. `getByRole` is the recommended way to find things,
and it nudges you towards accessible HTML.

```ts
  await expect(page.getByRole("link", { name: "Bag, 1 item" })).toBeVisible();
```
`expect(...)` **retries automatically** for up to 5 s until it passes. You never write
`sleep(1000)` waiting for React to update. This auto-waiting is why Playwright tests are less
flaky than old Selenium tests.

The second test shows **network mocking**:
```ts
  await page.route("**/api/v1/auth/password-reset/", (route) => route.fulfill({ status: 204 }));
```
Any request matching the URL is answered by the test instead of the server. Here that avoids
using up the 5-per-hour reset limit every time the tests run.

## Next step (optional)

Running these in GitHub Actions needs the whole stack in CI (`docker compose up`, seed a
product, then `npx playwright test`). That's a good exercise once you're comfortable.
