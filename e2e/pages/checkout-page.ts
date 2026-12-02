import type { Locator, Page } from "@playwright/test";
import es from "../../src/messages/es.json";
import { summaryTotal } from "./cart-page";

export interface ShippingDetails {
  fullName?: string;
  phone: string;
  department: string;
  city: string;
  address: string;
  notes?: string;
}

export const VALID_SHIPPING: ShippingDetails = {
  phone: "310 555 1234",
  department: "Cauca",
  city: "Popayán",
  address: "Calle 5 # 10-20, apto 301",
  notes: "Dejar en portería",
};

export class CheckoutPage {
  readonly heading: Locator;
  readonly fullName: Locator;
  readonly phone: Locator;
  readonly department: Locator;
  readonly city: Locator;
  readonly address: Locator;
  readonly notes: Locator;
  readonly placeOrder: Locator;
  readonly total: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole("heading", { name: es.checkout.title, level: 1 });
    this.fullName = page.getByLabel(es.checkout.fullName);
    this.phone = page.getByLabel(es.checkout.phone);
    this.department = page.getByLabel(es.checkout.department);
    this.city = page.getByLabel(es.checkout.city);
    this.address = page.getByLabel(es.checkout.address);
    this.notes = page.getByLabel(es.checkout.notes);
    this.placeOrder = page.getByRole("button", { name: es.checkout.placeOrder });
    this.total = summaryTotal(page);
  }

  async goto() {
    await this.page.goto("/es/checkout");
    await this.heading.waitFor();
  }

  async fill(details: ShippingDetails) {
    if (details.fullName !== undefined) await this.fullName.fill(details.fullName);
    await this.phone.fill(details.phone);
    await this.department.click();
    await this.page.getByRole("option", { name: details.department, exact: true }).click();
    await this.city.fill(details.city);
    await this.address.fill(details.address);
    if (details.notes) await this.notes.fill(details.notes);
  }
}
