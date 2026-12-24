import { randomUUID } from "node:crypto";
import { request, type APIRequestContext } from "@playwright/test";

/** Backend used by the app under test. Test data is created through it, never through the UI. */
export const API_URL = process.env.E2E_API_URL ?? "http://localhost:3000";

export const SEED_ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? "admin@ecommerce.com",
  password: process.env.E2E_ADMIN_PASSWORD ?? "CambiaEstaClave123!",
};

export const PASSWORD = "Prueba1234";

export const uid = () => randomUUID().slice(0, 8);

export interface Session {
  accessToken: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
    avatar: string | null;
  };
}

export interface SeededProduct {
  id: string;
  name: string;
  variantId: string;
  sku: string;
  price: number;
  categoryName: string;
}

/** Thin client over the AM Shop REST API, used to arrange and verify test data. */
export class ShopApi {
  private constructor(private readonly http: APIRequestContext) {}

  static async create() {
    return new ShopApi(await request.newContext({ baseURL: API_URL }));
  }

  dispose() {
    return this.http.dispose();
  }

  private async call<T>(
    method: "get" | "post" | "patch" | "delete",
    path: string,
    { token, data }: { token?: string; data?: unknown } = {},
  ): Promise<T> {
    const res = await this.http[method](path, {
      data,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok()) {
      throw new Error(`${method.toUpperCase()} ${path} -> ${res.status()} ${await res.text()}`);
    }
    return (await res.json()) as T;
  }

  login(email: string, password: string) {
    return this.call<Session>("post", "/auth/login", { data: { email, password } });
  }

  registerCustomer(firstName = "Cliente") {
    return this.call<Session>("post", "/auth/register", {
      data: { email: `e2e.${uid()}@amshop.test`, password: PASSWORD, firstName, lastName: "Prueba" },
    });
  }

  adminSession() {
    return this.login(SEED_ADMIN.email, SEED_ADMIN.password);
  }

  async adminToken() {
    return (await this.login(SEED_ADMIN.email, SEED_ADMIN.password)).accessToken;
  }

  /** Product with its own category and stock, so no test depends on (or drains) the demo catalog. */
  async createProduct({ price = 50000, stock = 5, label = "E2E Camiseta" } = {}): Promise<SeededProduct> {
    const token = await this.adminToken();
    const tag = uid();
    const categoryName = `E2E Categoria ${tag}`;
    const category = await this.call<{ id: string }>("post", "/categories", {
      token,
      data: { name: categoryName },
    });
    const name = `${label} ${tag}`;
    const sku = `E2E-${tag}`;
    const product = await this.call<{ id: string; variants: { id: string }[] }>(
      "post",
      "/products",
      {
        token,
        data: {
          name,
          description: "Producto creado por la suite E2E.",
          categoryId: category.id,
          variants: [{ sku, attributes: { talla: "M", color: "Negro" }, price, initialStock: stock }],
        },
      },
    );
    return { id: product.id, name, variantId: product.variants[0].id, sku, price, categoryName };
  }

  async setPrice(variantId: string, price: number) {
    await this.call("patch", `/products/variants/${variantId}`, {
      token: await this.adminToken(),
      data: { price },
    });
  }

  async withdraw(productId: string) {
    await this.call("delete", `/products/${productId}`, { token: await this.adminToken() });
  }

  async removeStock(variantId: string, quantity: number) {
    await this.call("post", "/inventory/movements", {
      token: await this.adminToken(),
      data: { variantId, type: "OUT", quantity, reason: "Ajuste E2E" },
    });
  }

  async stockOf(productId: string) {
    const product = await this.call<{ variants: { stock: number }[] }>("get", `/products/${productId}`);
    return product.variants[0].stock;
  }

  myOrders(token: string) {
    return this.call<{ id: string; totalAmount: string; status: string }[]>(
      "get",
      "/orders/my-orders",
      { token },
    );
  }
}
