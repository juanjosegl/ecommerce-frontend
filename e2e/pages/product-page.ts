import type { Locator, Page } from "@playwright/test";
import es from "../../src/messages/es.json";

export class ProductPage {
  readonly heading: Locator;
  readonly addToCart: Locator;
  readonly maxInCart: Locator;
  readonly increase: Locator;
  readonly decrease: Locator;
  readonly quantity: Locator;
  readonly addedToast: Locator;

  constructor(private readonly page: Page) {
    const stepper = page.getByRole("group", { name: es.catalog.quantity });
    this.heading = page.getByRole("heading", { level: 1 });
    this.addToCart = page.getByRole("button", { name: es.catalog.addToCart });
    this.maxInCart = page.getByRole("button", { name: es.catalog.maxInCart });
    this.increase = stepper.getByRole("button", { name: es.catalog.increase });
    this.decrease = stepper.getByRole("button", { name: es.catalog.decrease });
    this.quantity = stepper.locator("output");
    this.addedToast = page.getByText(es.catalog.addedToCart);
  }

  async goto(productId: string) {
    await this.page.goto(`/es/products/${productId}`);
    await this.heading.waitFor();
  }

  async add(quantity = 1) {
    for (let i = 1; i < quantity; i++) await this.increase.click();
    await this.addToCart.click();
    await this.addedToast.first().waitFor();
  }
}
