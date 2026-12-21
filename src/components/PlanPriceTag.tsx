import { useTranslation } from "react-i18next";
import { tx } from "@/i18n/tx";
import { cn } from "@/lib/utils";
import { usePlanPrice } from "@/hooks/usePlanPrice";

/** Preço do Pro com o preço antigo riscado e a regra da promoção, quando houver. */
export function PlanPriceTag({ className, priceClassName }: { className?: string; priceClassName?: string }) {
  const { i18n } = useTranslation();
  const { price, original, promo } = usePlanPrice();
  const until = promo?.endsAt
    ? new Date(promo.endsAt).toLocaleDateString(i18n.language, { day: "2-digit", month: "2-digit" })
    : null;
  return (
    <div className={cn("space-y-1", className)}>
      {promo && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
            {promo.label ? `${promo.label} · ` : ""}-{promo.percent}%
          </span>
          <s className="text-muted-foreground">{original}</s>
        </p>
      )}
      <p className={cn("font-display text-3xl font-black", priceClassName)}>
        {price}
        <span className="text-base font-semibold text-muted-foreground">{tx("/mês")}</span>
      </p>
      {promo && (
        <p className="text-xs text-muted-foreground">
          {promo.duration === "once"
            ? tx("Desconto no 1º mês. Depois, {preco}/mês.").replace("{preco}", original)
            : tx("Desconto em todas as mensalidades enquanto a assinatura durar.")}
          {until ? ` ${tx("Promoção válida até {data}.").replace("{data}", until)}` : ""}
        </p>
      )}
    </div>
  );
}
