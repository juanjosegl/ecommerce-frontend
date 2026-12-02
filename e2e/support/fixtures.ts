import { test as base, type Page } from "@playwright/test";
import es from "../../src/messages/es.json";
import { ShopApi, type Session } from "./api";
import { LoginPage } from "../pages/login-page";
import { ProductPage } from "../pages/product-page";
import { CartPage } from "../pages/cart-page";
import { CheckoutPage } from "../pages/checkout-page";

/** UI copy comes from the app's own messages, so a copy edit never breaks a selector. */
export const t = es;

/**
 * Signs a user in by seeding the persisted auth store, skipping the login form.
 * Only for tests whose subject is not the login itself.
 */
export async function signInAs(page: Page, session: Session) {
  // Init scripts run on every navigation: only seed once, so a later logout sticks.
  await page.addInitScript((value) => {
    if (!window.localStorage.getItem("auth-storage")) {
      window.localStorage.setItem("auth-storage", value);
    }
  },JSON.stringify({ state: { user: session.user, accessToken: session.accessToken }, version: 0 }));
}

interface Fixtures {
  api: ShopApi;
  loginPage: LoginPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
}

export const test = base.extend<Fixtures>({
  api: async ({}, provide) => {
    const api = await ShopApi.create();
    await provide(api);
    await api.dispose();
  },
  loginPage: async ({ page }, provide) => provide(new LoginPage(page)),
  productPage: async ({ page }, provide) => provide(new ProductPage(page)),
  cartPage: async ({ page }, provide) => provide(new CartPage(page)),
  checkoutPage: async ({ page }, provide) => provide(new CheckoutPage(page)),
});

export { expect } from "@playwright/test";
