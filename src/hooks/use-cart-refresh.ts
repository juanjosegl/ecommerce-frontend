import { useCallback, useEffect, useState } from "react";
import type { CartChange } from "@/lib/cart";
import { useCartStore } from "@/stores/cart-store";

/** Brings the cart up to date when the page opens, and again on demand. */
export function useCartRefresh() {
  const [changes, setChanges] = useState<CartChange[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(true);

  useEffect(() => {
    useCartStore
      .getState()
      .refresh()
      .then((found) => found.length > 0 && setChanges(found))
      // If the API can't be reached the saved cart stays; checkout checks again before ordering.
      .catch(() => {})
      .finally(() => setIsRefreshing(false));
  }, []);

  const refresh = useCallback(async () => {
    const found = await useCartStore.getState().refresh();
    if (found.length > 0) setChanges(found);
    return found;
  }, []);

  return { changes, isRefreshing, refresh };
}
