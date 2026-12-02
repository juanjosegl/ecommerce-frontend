import type { Locator, Page } from "@playwright/test";
import es from "../../src/messages/es.json";

/** The order summary's grand total (cart and checkout share the same markup). */
export function summaryTotal(page: Page) {
  return page
    .getByRole("complementary")
    .locator("div")
    .filter({ has: page.getByText(es.catalog.total, { exact: true }) })
    .last()
    .locator("dd");
}

export class CartPage {
  readonly heading: Locator;
  readonly items: Locator;
  readonly emptyState: Locator;
  readonly checkout: Locator;
  readonly loginHint: Locator;
  readonly total: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { name: es.catalog.cartTitle, level: 1 });
    this.items = page.getByRole("main").getByRole("listitem");
    this.emptyState = page.getByText(es.catalog.emptyCart);
    this.checkout = page.getByRole("button", { name: es.catalog.checkout });
    this.loginHint = page.getByText(es.catalog.loginToCheckout);
    this.total = summaryTotal(page);
  }

  async goto() {
    await this.page.goto("/es/cart");
    await this.heading.waitFor();
  }

  item(productName: string) {
    const row = this.items.filter({ hasText: productName });
    const stepper = row.getByRole("group");
    return {
      row,
      quantity: stepper.locator("output"),
      increase: stepper.getByRole("button", { name: es.catalog.increase }),
      decrease: stepper.getByRole("button", { name: es.catalog.decrease }),
      remove: row.getByRole("button", { name: es.catalog.remove }),
    };
  }
}
