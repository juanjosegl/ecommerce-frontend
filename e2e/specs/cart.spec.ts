import { test, expect, t } from "../support/fixtures";
import { formatCurrency } from "../../src/lib/format";

const cartLink = (page: import("@playwright/test").Page) =>
  page.getByRole("link", { name: /^Carrito, / });

test.describe("Cart", () => {
  test("adding a product updates the cart badge @smoke", async ({ page, api, productPage }) => {
    const product = await api.createProduct({ price: 50000, stock: 5 });

    await productPage.goto(product.id);
    await expect(productPage.heading).toHaveText(product.name);
    await expect(page.getByText(formatCurrency(50000)).first()).toBeVisible();
    await productPage.add(2);

    await expect(cartLink(page)).toHaveAccessibleName("Carrito, 2 artículos");
    await expect(page.getByText("Tienes 2 en el carrito.")).toBeVisible();
  });

  test("quantity is capped by stock, counting what is already in the cart", async ({ api, productPage }) => {
    const product = await api.createProduct({ stock: 3 });

    await productPage.goto(product.id);
    await productPage.increase.click();
    await productPage.increase.click();
    await expect(productPage.quantity).toHaveText("3");
    await expect(productPage.increase).toBeDisabled();

    await productPage.add();
    await expect(productPage.maxInCart).toBeDisabled();
  });

  test("a sold-out product cannot be added", async ({ page, api, productPage }) => {
    const product = await api.createProduct({ stock: 0 });

    await productPage.goto(product.id);
    await expect(page.getByText(t.catalog.outOfStock)).toBeVisible();
    await expect(productPage.addToCart).toBeDisabled();
  });

  test("changing quantities recalculates line and order totals", async ({ api, productPage, cartPage }) => {
    const product = await api.createProduct({ price: 45000, stock: 5 });
    await productPage.goto(product.id);
    await productPage.add();

    await cartPage.goto();
    const line = cartPage.item(product.name);
    await expect(cartPage.total).toHaveText(formatCurrency(45000));

    await line.increase.click();
    await line.increase.click();
    await expect(line.quantity).toHaveText("3");
    await expect(cartPage.total).toHaveText(formatCurrency(135000));

    await line.decrease.click();
    await expect(cartPage.total).toHaveText(formatCurrency(90000));
  });

  test("the cart survives a page reload", async ({ page, api, productPage, cartPage }) => {
    const product = await api.createProduct();
    await productPage.goto(product.id);
    await productPage.add();

    await cartPage.goto();
    await page.reload();
    await expect(cartPage.item(product.name).row).toBeVisible();
  });

  test("removing the last item shows the empty state", async ({ page, api, productPage, cartPage }) => {
    const product = await api.createProduct();
    await productPage.goto(product.id);
    await productPage.add();

    await cartPage.goto();
    await cartPage.item(product.name).remove.click();

    await expect(cartPage.emptyState).toBeVisible();
    await expect(cartLink(page)).toHaveAccessibleName("Carrito, vacío");
  });

  test("a guest is asked to log in before paying", async ({ page, api, productPage, cartPage }) => {
    const product = await api.createProduct();
    await productPage.goto(product.id);
    await productPage.add();

    await cartPage.goto();
    await expect(cartPage.loginHint).toBeVisible();
    await cartPage.checkout.click();
    await expect(page).toHaveURL(/\/es\/login\?next=(%2F|\/)checkout$/);
  });
});
