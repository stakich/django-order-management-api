import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProductQuery, garmentFor, isNewProduct } from "../src/catalog/catalog.ts";

test("picks a garment drawing from the category name", () => {
  assert.equal(garmentFor("Hoodies"), "hoodie");
  assert.equal(garmentFor("Zip hoodie"), "hoodie");
  assert.equal(garmentFor("T-shirts"), "tee");
  assert.equal(garmentFor("Tees"), "tee");
  assert.equal(garmentFor("Jackets"), "jacket");
  assert.equal(garmentFor("Coats"), "jacket");
  assert.equal(garmentFor("Pants"), "pants");
  assert.equal(garmentFor("Jeans"), "pants");
  assert.equal(garmentFor("Accessories"), "tee");
  assert.equal(garmentFor(""), "tee");
});

test("marks products from the last 14 days as new", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  assert.equal(isNewProduct("2026-12-01T00:00:00Z", now), true);
  assert.equal(isNewProduct("2026-11-11T00:00:00Z", now), false);
  assert.equal(isNewProduct("nope"), false);
});

test("builds the product query with ordering", () => {
  assert.equal(
    buildProductQuery("  hood ", 2, 5, "price,-created_at").toString(),
    "page=2&ordering=price%2C-created_at&search=hood&category=5",
  );
  assert.equal(buildProductQuery("", 1, null, "-created_at").toString(), "page=1&ordering=-created_at");
});
