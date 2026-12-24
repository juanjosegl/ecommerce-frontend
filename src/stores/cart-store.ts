import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getProductById } from '@/lib/api/products';
import { httpStatus } from '@/lib/api-client';
import { reconcileCart, type CartChange } from '@/lib/cart';

export interface CartItem {
  variantId: string;
  productId: string;
  productName: string;
  image?: string;
  sku: string;
  attributes: Record<string, string>;
  price: number;
  quantity: number;
  maxStock: number;
}

interface CartState {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  /** Re-reads price and stock from the API; resolves with what changed. */
  refresh: () => Promise<CartChange[]>;
  totalItems: () => number;
  totalAmount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        const existing = get().items.find(
          (i) => i.variantId === item.variantId,
        );

        if (existing) {
          const newQuantity = Math.min(
            existing.quantity + item.quantity,
            item.maxStock,
          );
          set({
            items: get().items.map((i) =>
              i.variantId === item.variantId
                ? { ...i, ...item, quantity: newQuantity }
                : i,
            ),
          });
        } else {
          set({
            items: [
              ...get().items,
              { ...item, quantity: Math.min(item.quantity, item.maxStock) },
            ],
          });
        }
      },

      updateQuantity: (variantId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(variantId);
          return;
        }
        set({
          items: get().items.map((i) =>
            i.variantId === variantId
              ? { ...i, quantity: Math.min(quantity, i.maxStock) }
              : i,
          ),
        });
      },

      removeItem: (variantId) => {
        set({ items: get().items.filter((i) => i.variantId !== variantId) });
      },

      clearCart: () => set({ items: [] }),

      refresh: async () => {
        const ids = [...new Set(get().items.map((i) => i.productId))];
        const entries = await Promise.all(
          ids.map(async (id) => {
            try {
              return [id, await getProductById(id)] as const;
            } catch (error) {
              if (httpStatus(error) === 404) return [id, null] as const;
              throw error;
            }
          }),
        );
        const { items, changes } = reconcileCart(get().items, new Map(entries));
        set({ items });
        return changes;
      },

      totalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),

      totalAmount: () =>
        get().items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    }),
    {
      name: 'cart-storage',
      version: 1,
    },
  ),
);