import { test, expect, t, signInAs } from "../support/fixtures";
import { PASSWORD } from "../support/api";
import { VALID_SHIPPING } from "../pages/checkout-page";
import { formatCurrency } from "../../src/lib/format";

test.describe("Checkout", () => {
  test("guest → login → shipping → order placed, stock decremented @smoke", async ({
    page,
    api,
    productPage,
    cartPage,
    loginPage,
    checkoutPage,
  }) => {
    const product = await api.createProduct({ price: 60000, stock: 5 });
    const session = await api.registerCustomer("Daniela");

    // Shop as a guest.
    await productPage.goto(product.id);
    await productPage.add(2);
    await cartPage.goto();
    await cartPage.checkout.click();

    // Log in and come back to checkout with the cart intact.
    await loginPage.login(session.user.email, PASSWORD);
    await expect(checkoutPage.heading).toBeVisible();
    await expect(checkoutPage.fullName).toHaveValue("Daniela Prueba");
    await expect(checkoutPage.total).toHaveText(formatCurrency(120000));

    await checkoutPage.fill(VALID_SHIPPING);
    await checkoutPage.placeOrder.click();

    // Confirmation.
    await expect(page).toHaveURL(/\/es\/orders\?placed=/);
    await expect(page.getByText(t.orders.placedTitle)).toBeVisible();
    await expect(page.getByRole("link", { name: /^Carrito, / })).toHaveAccessibleName("Carrito, vacío");

    // The backend agrees: one order for 120.000 with the address, and 2 units fewer in stock.
    const [order] = await api.myOrders(session.accessToken);
    expect(Number(order.totalAmount)).toBe(120000);
    expect(order.status).toBe("PENDING");
    expect(await api.stockOf(product.id)).toBe(3);
  });

  test("invalid shipping data is flagged and no order is sent", async ({ page, api, productPage, checkoutPage }) => {
    const product = await api.createProduct();
    await signInAs(page, await api.registerCustomer());
    await productPage.goto(product.id);
    await productPage.add();

    const orderCalls: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && req.url().endsWith("/orders")) orderCalls.push(req.url());
    });

    await checkoutPage.goto();
    await checkoutPage.fullName.fill("");
    await checkoutPage.phone.fill("602 555 1234"); // landline, not a mobile
    await checkoutPage.placeOrder.click();

    await expect(page.getByText(t.validation.phoneInvalid)).toBeVisible();
    await expect(page.getByText(t.validation.fullNameMin)).toBeVisible();
    await expect(checkoutPage.phone).toHaveAttribute("aria-invalid", "true");
    expect(orderCalls).toHaveLength(0);
  });

  test("if stock runs out while paying, no order is sent until the customer confirms again", async ({
    page,
    api,
    productPage,
    checkoutPage,
  }) => {
    const product = await api.createProduct({ stock: 2 });
    await signInAs(page, await api.registerCustomer());
    await productPage.goto(product.id);
    await productPage.add(2);

    await checkoutPage.goto();
    await checkoutPage.fill(VALID_SHIPPING);
    await expect(checkoutPage.total).toHaveText(formatCurrency(100000));

    // Someone else buys one unit meanwhile.
    await api.removeStock(product.variantId, 1);
    await checkoutPage.placeOrder.click();

    await expect(page.getByText(/solo queda 1 unidad/)).toBeVisible();
    await expect(checkoutPage.total).toHaveText(formatCurrency(50000));
    await expect(page).toHaveURL(/\/es\/checkout$/);
    expect(await api.stockOf(product.id)).toBe(1);

    await checkoutPage.placeOrder.click();
    await expect(page).toHaveURL(/\/es\/orders\?placed=/);
    expect(await api.stockOf(product.id)).toBe(0);
  });

  test("checkout with an empty cart offers to keep shopping", async ({ page, api }) => {
    await signInAs(page, await api.registerCustomer());
    await page.goto("/es/checkout");
    await expect(page.getByText(t.catalog.emptyCart)).toBeVisible();
    await expect(page.getByRole("link", { name: t.catalog.startShopping })).toBeVisible();
  });

  test("a product withdrawn from the shop leaves the cart with a notice", async ({ page, api, productPage, cartPage }) => {
    const product = await api.createProduct();
    await productPage.goto(product.id);
    await productPage.add();
    await api.withdraw(product.id);

    await cartPage.goto();
    await expect(page.getByText(`${product.name} ya no está disponible`)).toBeVisible();
    await expect(cartPage.emptyState).toBeVisible();
  });

  test("a price change while filling in the form must be confirmed again", async ({
    page,
    api,
    productPage,
    checkoutPage,
  }) => {
    const product = await api.createProduct({ price: 50000, stock: 5 });
    const session = await api.registerCustomer();
    await signInAs(page, session);
    await productPage.goto(product.id);
    await productPage.add();
    await checkoutPage.goto();
    await checkoutPage.fill(VALID_SHIPPING);
    await expect(checkoutPage.total).toHaveText(formatCurrency(50000));

    await api.setPrice(product.variantId, 65000);
    await checkoutPage.placeOrder.click();

    await expect(checkoutPage.total).toHaveText(formatCurrency(65000));
    await expect(page.getByText(/el precio pasó de/)).toBeVisible();
    expect(await api.myOrders(session.accessToken)).toHaveLength(0);

    await checkoutPage.placeOrder.click();
    await expect(page).toHaveURL(/\/es\/orders\?placed=/);
    const [order] = await api.myOrders(session.accessToken);
    expect(Number(order.totalAmount)).toBe(65000);
  });

  test("a long product name does not push the page sideways", async ({ page, api, productPage, checkoutPage }) => {
    const product = await api.createProduct({ label: "E2E Camiseta oversize de algodón orgánico con cuello redondo" });
    await signInAs(page, await api.registerCustomer());
    await productPage.goto(product.id);
    await productPage.add();
    await checkoutPage.goto();
    await expect(checkoutPage.total).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  // Regression test for BUG-004.
  test("the total shown before confirming is the total charged", async ({ page, api, productPage, checkoutPage }) => {
    const product = await api.createProduct({ price: 50000, stock: 5 });
    const session = await api.registerCustomer();
    await signInAs(page, session);
    await productPage.goto(product.id);
    await productPage.add();

    await api.setPrice(product.variantId, 65000);

    await checkoutPage.goto();
    await expect(page.getByText(/el precio pasó de/)).toBeVisible();
    const shown = await checkoutPage.total.textContent();
    await checkoutPage.fill(VALID_SHIPPING);
    await checkoutPage.placeOrder.click();
    await expect(page).toHaveURL(/\/es\/orders\?placed=/);

    const [order] = await api.myOrders(session.accessToken);
    expect(shown).toBe(formatCurrency(order.totalAmount));
  });
});
