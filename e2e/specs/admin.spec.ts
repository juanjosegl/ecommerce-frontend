import { test, expect, t, signInAs } from "../support/fixtures";
import { uid } from "../support/api";

test.describe("Admin panel", () => {
  test.skip(({ isMobile }) => isMobile, "The admin panel is a desktop tool; covered on desktop only");

  test.beforeEach(async ({ page, api }) => {
    await signInAs(page, await api.adminSession());
  });

  test("an admin creates a category from the panel", async ({ page }) => {
    const name = `E2E Panel ${uid()}`;
    await page.goto("/es/admin/categories");

    await page.getByRole("button", { name: t.admin.newCategory }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(t.admin.categoryName).fill(name);
    await dialog.getByRole("button", { name: t.common.save }).click();

    await expect(page.getByText(t.admin.createSuccess)).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(name) })).toBeVisible();
  });

  // BUG-007: the API answers 500 and the panel reports the failure as "Categoría eliminada".
  test("deleting a category that still has products explains why it failed", async ({ page, api }) => {
    test.fail(true, "BUG-007: category in use returns 500 and the UI shows a success message");
    const product = await api.createProduct();
    await page.goto("/es/admin/categories");

    const row = page.getByRole("row", { name: new RegExp(product.categoryName) });
    await row.getByRole("button").last().click(); // icon-only delete button
    const deleted = page.waitForResponse((r) => r.request().method() === "DELETE");
    await page.getByRole("alertdialog").getByRole("button", { name: t.admin.confirm }).click();

    expect((await deleted).status()).toBe(409);
    const toast = page.locator("[data-sonner-toast]").first();
    await expect(toast).toBeVisible();
    await expect(toast).not.toContainText(t.admin.deleteSuccess);
    await expect(row).toBeVisible();
  });
});
