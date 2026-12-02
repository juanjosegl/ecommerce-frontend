import { test, expect, t } from "../support/fixtures";
import en from "../../src/messages/en.json";

test.describe("Catalog", () => {
  test("search is accent-insensitive and opens the product page @smoke", async ({ page, api }) => {
    const product = await api.createProduct();
    await page.goto("/es");

    // "E2E Camiseta <tag>" must match when typed without capitals or with accents dropped.
    const search = page.getByRole("searchbox", { name: t.catalog.searchPlaceholder });
    await search.fill(product.name.toLowerCase().replace("camiseta", "cámiseta"));

    const card = page.getByRole("link", { name: new RegExp(product.name) });
    await expect(card).toHaveCount(1);
    await expect(page.getByText("1 producto", { exact: true })).toBeVisible();

    await card.click();
    await expect(page).toHaveURL(new RegExp(`/es/products/${product.id}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(product.name);
  });

  test("a search with no matches says so", async ({ page }) => {
    await page.goto("/es");
    await page
      .getByRole("searchbox", { name: t.catalog.searchPlaceholder })
      .fill("producto-que-no-existe-xyz");
    await expect(page.getByText("Sin productos", { exact: true })).toBeVisible();
  });

  test("an unknown product shows a friendly not-found message", async ({ page }) => {
    await page.goto("/es/products/00000000-0000-4000-8000-000000000000");
    await expect(page.getByRole("heading", { name: t.catalog.productNotFound })).toBeVisible();
    await expect(page.getByRole("link", { name: t.catalog.backToCatalog })).toBeVisible();
  });

  test("the store is available in English", async ({ page, api }) => {
    const product = await api.createProduct();
    await page.goto(`/en/products/${product.id}`);
    await expect(page.getByRole("button", { name: en.catalog.addToCart })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });
});
