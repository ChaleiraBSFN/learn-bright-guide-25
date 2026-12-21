// Preço do plano Buddy Pro e promoções definidas no painel admin.
// O valor cobrado é decidido aqui no servidor; o site só mostra o mesmo cálculo.

/** Preço antigo (R$ 5,90). Quem já assinou por ele continua Pro. */
export const BUDDY_PRICE_ID = "price_1U81rtE1geDw4HorwUkDFTUa";

/** Mensalidade por moeda, na menor unidade (centavos; o iene não tem centavos). */
const PLAN_AMOUNTS: Record<string, number> = { brl: 990, usd: 349, eur: 299, jpy: 500, cny: 2490 };

export const PLAN_CURRENCIES = Object.keys(PLAN_AMOUNTS);

export function planAmount(currency: string): number {
  return PLAN_AMOUNTS[currency] ?? PLAN_AMOUNTS.brl;
}

export type Promo = { percent: number; duration: "once" | "forever" };

export const MAX_PROMO_PERCENT = 90;

/** Promoção salva no painel (site_settings.promo), só se estiver ligada, válida e dentro do prazo. */
export function activePromo(raw: unknown, now = new Date()): Promo | null {
  if (typeof raw !== "object" || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (p.enabled !== true) return null;
  const percent = p.percent;
  if (typeof percent !== "number" || !Number.isInteger(percent) || percent < 1 || percent > MAX_PROMO_PERCENT) return null;
  if (typeof p.endsAt === "string" && p.endsAt.trim()) {
    const end = Date.parse(p.endsAt);
    if (!Number.isFinite(end) || now.getTime() >= end) return null;
  }
  return { percent, duration: p.duration === "forever" ? "forever" : "once" };
}

/** Um cupom do Stripe por porcentagem e duração, reaproveitado entre as compras. */
export function couponId(promo: Promo): string {
  return `lb-promo-${promo.percent}-${promo.duration}`;
}

type PriceLike = { id: string; product: string | { id: string } | null };

/** Preço que libera o Pro: o antigo, ou qualquer preço do mesmo produto do Stripe. */
export function isBuddyPrice(price: PriceLike, buddyProductId: string | null): boolean {
  if (price.id === BUDDY_PRICE_ID) return true;
  if (!buddyProductId || !price.product) return false;
  const product = typeof price.product === "string" ? price.product : price.product.id;
  return product === buddyProductId;
}
