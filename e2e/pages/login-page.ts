import type { Locator, Page } from "@playwright/test";
import es from "../../src/messages/es.json";

export class LoginPage {
  readonly email: Locator;
  readonly password: Locator;
  readonly submit: Locator;

  constructor(private readonly page: Page) {
    this.email = page.getByLabel(es.auth.email);
    this.password = page.getByLabel(es.auth.password, { exact: true });
    this.submit = page.getByRole("button", { name: es.auth.loginButton });
  }

  async goto(next?: string) {
    await this.page.goto(next ? `/es/login?next=${encodeURIComponent(next)}` : "/es/login");
  }

  async login(email: string, password: string) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}
