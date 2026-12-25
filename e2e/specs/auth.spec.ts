import { test, expect, t, signInAs } from "../support/fixtures";
import { PASSWORD, SEED_ADMIN } from "../support/api";

test.describe("Login", () => {
  test("a customer signs in and lands on the catalog @smoke", async ({ page, api, loginPage }) => {
    const { user } = await api.registerCustomer("Valentina");

    await loginPage.goto();
    await loginPage.login(user.email, PASSWORD);

    await expect(page.getByText(t.auth.loginSuccess.replace("{name}", "Valentina"))).toBeVisible();
    await expect(page).toHaveURL(/\/es$/);
    await expect(page.getByRole("button", { name: t.nav.account })).toBeVisible();
  });

  test("wrong password shows an error and keeps the user on the form", async ({ page, api, loginPage }) => {
    const { user } = await api.registerCustomer();

    await loginPage.goto();
    await loginPage.login(user.email, "ClaveIncorrecta9");

    await expect(page.getByText(t.auth.invalidCredentials)).toBeVisible();
    await expect(page).toHaveURL(/\/es\/login/);
    await expect(loginPage.password).toHaveValue("ClaveIncorrecta9");
  });

  test("empty fields are caught in the browser without calling the API", async ({ page, loginPage }) => {
    const apiCalls: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/auth/login")) apiCalls.push(req.url());
    });

    await loginPage.goto();
    await loginPage.submit.click();

    await expect(page.getByText(t.validation.required)).toHaveCount(2);
    await expect(loginPage.email).toHaveAttribute("aria-invalid", "true");
    expect(apiCalls).toHaveLength(0);
  });

  test("an invalid email format is rejected before submitting", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login("correo-sin-arroba", PASSWORD);
    await expect(page.getByText(t.validation.emailInvalid)).toBeVisible();
  });

  test("the password can be revealed and hidden again", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.password.fill(PASSWORD);

    await page.getByRole("button", { name: t.auth.showPassword }).click();
    await expect(loginPage.password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: t.auth.hidePassword }).click();
    await expect(loginPage.password).toHaveAttribute("type", "password");
  });

  test("an admin is sent to the admin panel", async ({ page, loginPage }) => {
    await loginPage.goto();
    await loginPage.login(SEED_ADMIN.email, SEED_ADMIN.password);
    await expect(page).toHaveURL(/\/es\/admin$/);
  });

  // Regression test for BUG-010.
  test("the demo customer button signs in to a working account", async ({ page, loginPage }) => {
    await loginPage.goto();
    await page.getByRole("button", { name: t.auth.demoCustomer, exact: true }).click();
    await loginPage.submit.click();
    await expect(page.getByRole("button", { name: t.nav.account })).toBeVisible();
  });
});

test.describe("Registration", () => {
  test("a visitor creates an account and is signed in", async ({ page }) => {
    const email = `e2e.registro.${Date.now()}@amshop.test`;
    await page.goto("/es/register");

    await page.getByLabel(t.auth.firstName).fill("Camilo");
    await page.getByLabel(t.auth.lastName).fill("Torres");
    await page.getByLabel(t.auth.email).fill(email);
    await page.getByLabel(t.auth.password, { exact: true }).fill(PASSWORD);
    await page.getByLabel(t.auth.confirmPassword, { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: t.auth.registerButton }).click();

    await expect(page.getByText(t.auth.registerSuccess)).toBeVisible();
    await expect(page.getByRole("button", { name: t.nav.account })).toBeVisible();
  });

  test("a weak password and a mismatched confirmation are flagged", async ({ page }) => {
    await page.goto("/es/register");
    await page.getByLabel(t.auth.password, { exact: true }).fill("solotexto");
    await page.getByLabel(t.auth.confirmPassword, { exact: true }).fill("otra");
    await page.getByRole("button", { name: t.auth.registerButton }).click();

    await expect(page.getByText(t.validation.passwordNumber)).toBeVisible();
    await expect(page.getByText(t.validation.passwordMismatch)).toBeVisible();
  });
});

test.describe("Session and protected routes", () => {
  test("a guest opening their orders is asked to log in and brought back", async ({ page, api, loginPage }) => {
    const { user } = await api.registerCustomer();

    await page.goto("/es/orders");
    await expect(page).toHaveURL(/\/es\/login\?next=%2Forders/);

    await loginPage.login(user.email, PASSWORD);
    await expect(page).toHaveURL(/\/es\/orders$/);
    await expect(page.getByRole("heading", { name: t.orders.title })).toBeVisible();
  });

  test("a customer cannot open the admin panel", async ({ page, api }) => {
    await signInAs(page, await api.registerCustomer());
    await page.goto("/es/admin");
    await expect(page).toHaveURL(/\/es$/);
  });

  test("logging out clears the session", async ({ page, api }) => {
    await signInAs(page, await api.registerCustomer());
    await page.goto("/es");

    await page.getByRole("button", { name: t.nav.account }).click();
    await page.getByRole("menuitem", { name: t.nav.logout }).click();

    await expect(page.getByRole("link", { name: t.nav.login })).toBeVisible();

    // The signed-out header is the widest one: it must still fit a narrow phone.
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(page.getByRole("link", { name: t.nav.login })).toBeInViewport({ ratio: 1 });
    const stored = await page.evaluate(() => localStorage.getItem("auth-storage"));
    expect(JSON.parse(stored ?? "{}").state?.accessToken ?? null).toBeNull();
  });
});
