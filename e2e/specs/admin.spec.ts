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

  // Regression test for BUG-007.
  test("deleting a category that still has products explains why it failed", async ({ page, api }) => {
    const product = await api.createProduct();
    await page.goto("/es/admin/categories");

    const row = page.getByRole("row", { name: new RegExp(product.categoryName) });
    await row.getByRole("button", { name: `Eliminar ${product.categoryName}` }).click();
    const deleted = page.waitForResponse((r) => r.request().method() === "DELETE");
    await page.getByRole("alertdialog").getByRole("button", { name: t.admin.confirm }).click();

    expect((await deleted).status()).toBe(409);
    const toast = page.locator("[data-sonner-toast]").first();
    await expect(toast).toBeVisible();
    await expect(toast).toContainText(t.admin.deleteError);
    await expect(toast).toContainText("la categoría tiene 1 producto");
    await expect(row).toBeVisible();
  });

  test("a deactivated product can still be opened and reactivated", async ({ page, api }) => {
    const product = await api.createProduct();
    await api.withdraw(product.id);
    await page.goto(`/es/admin/products/${product.id}`);

    await expect(page.getByLabel(t.admin.productName)).toHaveValue(product.name);
    await page.getByRole("switch").first().click();
    await page.getByRole("button", { name: t.common.save }).click();
    await expect(page.getByText(t.admin.productUpdated)).toBeVisible();
    expect(await api.stockOf(product.id)).toBe(5); // public endpoint serves it again
  });

  test("a deactivated user can be reactivated from the panel", async ({ page, api }) => {
    const { user } = await api.registerCustomer();
    await page.goto("/es/admin/users");
    const row = page.getByRole("row", { name: new RegExp(user.email) });

    await row.getByRole("button", { name: t.admin.deactivate }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: t.common.confirm }).click();
    await expect(row.getByText(t.admin.inactive)).toBeVisible();

    await row.getByRole("button", { name: t.admin.reactivate }).click();
    await expect(row.getByText(t.admin.active, { exact: true })).toBeVisible();
  });
});
