// Run with: node --experimental-strip-types src/lib/cart.test.ts
import assert from "node:assert/strict";
import { reconcileCart } from "./cart.ts";

const item = (over = {}) => ({
  variantId: "v1", productId: "p1", productName: "Camiseta", sku: "S", attributes: {},
  price: 50000, quantity: 3, maxStock: 5, ...over,
});
const product = (variant = {}, over = {}) =>
  ({
    id: "p1", isActive: true,
    variants: [{ id: "v1", sku: "S", attributes: {}, price: "50000", stock: 5, isActive: true, ...variant }],
    ...over,
  }) as never;
const run = (p: unknown, i = item()) => reconcileCart([i], new Map([["p1", p as never]]));

// Nothing changed: same line, no notices.
assert.deepEqual(run(product()), { items: [item()], changes: [] });
// The price is the catalog's, and the customer is told.
const priced = run(product({ price: "65000" }));
assert.equal(priced.items[0].price, 65000);
assert.deepEqual(priced.changes, [{ type: "price", name: "Camiseta", from: 50000, to: 65000 }]);
// Less stock than requested: the quantity is capped.
const capped = run(product({ stock: 2 }));
assert.deepEqual([capped.items[0].quantity, capped.items[0].maxStock], [2, 2]);
assert.deepEqual(capped.changes, [{ type: "stock", name: "Camiseta", count: 2 }]);
// Sold out, deactivated or withdrawn: the line goes away.
for (const gone of [product({ stock: 0 }), product({ isActive: false }), product({}, { isActive: false }), null]) {
  assert.deepEqual(run(gone), { items: [], changes: [{ type: "removed", name: "Camiseta" }] });
}
// Added while the request was in flight: untouched.
assert.deepEqual(reconcileCart([item()], new Map()), { items: [item()], changes: [] });
console.log("cart.test: ok");
