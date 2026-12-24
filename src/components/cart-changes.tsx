import { useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import type { CartChange } from "@/lib/cart";
import { formatCurrency } from "@/lib/format";

/** Tells the customer what changed in the cart since they added the products. */
export function CartChanges({ changes }: { changes: CartChange[] }) {
  const t = useTranslations("cartChanges");

  return (
    <div role="status">
      {changes.length > 0 && (
        <div className="mt-8 flex gap-3 rounded-md border border-warning/40 bg-warning/10 p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <div>
            <p className="font-medium">{t("title")}</p>
            <ul className="mt-1 space-y-1 text-muted-foreground">
              {changes.map((change, i) => (
                <li key={i}>
                  {change.type === "price"
                    ? t("price", {
                        name: change.name,
                        from: formatCurrency(change.from),
                        to: formatCurrency(change.to),
                      })
                    : change.type === "stock"
                      ? t("stock", { name: change.name, count: change.count })
                      : t("removed", { name: change.name })}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
