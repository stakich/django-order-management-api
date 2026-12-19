import { expect, test } from "@playwright/test";

// Captures README screenshots into docs/screenshots/. Run with `npm run screenshots`.
// The catalog API is faked so the pictures show a clothing store whatever is in the local database.
const shot = (name: string, fullPage = false) => ({ path: `../docs/screenshots/${name}.png`, fullPage });

const categories = ["Hoodies", "Tees", "Jackets", "Pants"].map((name, i) => ({
  id: i + 1, name, slug: name.toLowerCase(), description: "", is_active: true,
}));
const products = [
  ["Washed sage hoodie", "Hoodies", "48.00"],
  ["Vintage band tee", "Tees", "22.00"],
  ["Brown work jacket", "Jackets", "65.00"],
  ["Straight blue jeans", "Pants", "38.00"],
  ["Rust boxy tee", "Tees", "18.00"],
  ["Grey zip hoodie", "Hoodies", "42.00"],
].map(([name, category_name, price], i) => ({
  id: i + 1, name, category_name, price, stock: 1, image: null, image_url: null,
  description: "", sku: `PIECE-${i + 1}`, is_active: true,
  category: categories.find((c) => c.name === category_name)!.id,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
}));

const hour = 3_600_000;
const order = (id: number, status: string, ageHours: number, items: [number, number, string][]) => ({
  id, user: 1, status,
  created_at: new Date(Date.now() - ageHours * hour).toISOString(),
  updated_at: new Date(Date.now() - ageHours * hour).toISOString(),
  expires_at: new Date(Date.now() + hour).toISOString(),
  items: items.map(([product, quantity, unit_price], i) => ({ id: id * 10 + i, product, quantity, unit_price })),
});
const orders = [
  order(3, "PENDING", 0, [[1, 1, "48.00"], [4, 1, "38.00"]]),
  order(2, "PAID", 48, [[3, 1, "65.00"]]),
  order(1, "CANCELLED", 120, [[2, 1, "22.00"]]),
];

// A fake signed-in customer: the app only checks that a token exists, then asks /auth/me/.
async function signIn(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    sessionStorage.setItem("access_token", "screenshot");
    sessionStorage.setItem("refresh_token", "screenshot");
  });
  await page.route("**/api/v1/auth/me/", (route) =>
    route.fulfill({ json: { id: 1, username: "maya", email: "maya@example.com" } }),
  );
  await page.route("**/api/v1/orders/", (route) => route.fulfill({ json: orders }));
  await page.route(/\/api\/v1\/orders\/\d+\/$/, (route) =>
    route.fulfill({ json: orders.find((o) => route.request().url().endsWith(`/${o.id}/`)) }),
  );
}

test.beforeEach(async ({ page }) => {
  await page.route("**/api/v1/categories/", (route) => route.fulfill({ json: categories }));
  await page.route("**/api/v1/products/?*", (route) =>
    route.fulfill({ json: { count: products.length, next: null, previous: null, results: products } }),
  );
});

test("catalog", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Add to bag" }).first()).toBeVisible();
  await page.screenshot(shot("catalog", true));
});

test("cart", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add to bag" }).first().click();
  await page.getByRole("link", { name: "Bag, 1 item" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await page.evaluate(() => window.scrollTo(0, 0)); // the router keeps the home page scroll
  await page.screenshot(shot("cart"));
});

test("login", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
  await page.screenshot(shot("login"));
});

test("register", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByLabel("Email")).toBeVisible();
  await page.screenshot(shot("register"));
});

test("catalog on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Add to bag" }).first()).toBeVisible();
  await page.screenshot(shot("catalog-mobile"));
});

test("account", async ({ page }) => {
  await signIn(page);
  await page.goto("/account");
  await expect(page.getByText("maya@example.com")).toBeVisible();
  await page.screenshot(shot("account"));
});

test("order history", async ({ page }) => {
  await signIn(page);
  await page.goto("/orders");
  await expect(page.getByText("CANCELLED")).toBeVisible();
  await page.screenshot(shot("orders"));
});

test("order details", async ({ page }) => {
  await signIn(page);
  await page.goto("/orders/3");
  await expect(page.getByRole("button", { name: "Pay by card or PayPal" })).toBeVisible();
  await page.screenshot(shot("order"));
});

test("payment success", async ({ page }) => {
  await signIn(page);
  await page.goto("/checkout/success?order_id=2");
  await expect(page.getByText("PAID")).toBeVisible();
  await page.screenshot(shot("checkout-success"));
});
