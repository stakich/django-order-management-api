import { expect, test } from "@playwright/test";

test("a shopper can put a piece in the bag and see it in the cart", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Add to bag" }).first().click();

  await expect(page.getByRole("link", { name: "Bag, 1 item" })).toBeVisible();
  await page.getByRole("link", { name: "Bag, 1 item" }).click();
  await expect(page).toHaveURL(/\/cart$/);
});

test("forgot password always shows the same confirmation", async ({ page }) => {
  // Fake the API so the test does not use up the 5-per-hour reset limit.
  await page.route("**/api/v1/auth/password-reset/", (route) => route.fulfill({ status: 204 }));

  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.getByLabel("Email").fill("someone@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();

  await expect(page.getByRole("status")).toContainText("a reset link is on its way");
});
