import type { Product } from "@/lib/api/products";
import type { CartItem } from "@/stores/cart-store";

export type CartChange =
  | { type: "price"; name: string; from: number; to: number }
  | { type: "stock"; name: string; count: number }
  | { type: "removed"; name: string };

/**
 * Brings cart lines up to date with the catalog. `products` maps a product id to its
 * current data, or to null when it was withdrawn; lines whose product is missing from
 * the map (added after the request was sent) are left as they are.
 */
export function reconcileCart(
  items: CartItem[],
  products: Map<string, Product | null>,
): { items: CartItem[]; changes: CartChange[] } {
  const changes: CartChange[] = [];

  const updated = items.flatMap((item) => {
    const product = products.get(item.productId);
    if (product === undefined) return [item];

    const name = item.productName;
    const variant = product?.variants.find((v) => v.id === item.variantId && v.isActive);
    if (!product?.isActive || !variant || variant.stock <= 0) {
      changes.push({ type: "removed", name });
      return [];
    }

    const price = Number(variant.price);
    if (price !== item.price) {
      changes.push({ type: "price", name, from: item.price, to: price });
    }
    if (variant.stock < item.quantity) {
      changes.push({ type: "stock", name, count: variant.stock });
    }
    return [
      {
        ...item,
        price,
        maxStock: variant.stock,
        quantity: Math.min(item.quantity, variant.stock),
      },
    ];
  });

  return { items: updated, changes };
}
