import type Stripe from "npm:stripe@18.5.0";
import { BUDDY_PRICE_ID, couponId, type Promo } from "./buddy-plan.ts";

let productCache: string | null = null;

/** Produto do Stripe ao qual o preço antigo pertence (o novo preço usa o mesmo produto). */
export async function buddyProductId(stripe: Stripe): Promise<string> {
  if (productCache) return productCache;
  const price = await stripe.prices.retrieve(BUDDY_PRICE_ID);
  productCache = typeof price.product === "string" ? price.product : price.product.id;
  return productCache;
}

/** Busca o cupom da promoção ou cria na primeira compra. */
export async function ensureCoupon(stripe: Stripe, promo: Promo): Promise<string> {
  const id = couponId(promo);
  try {
    await stripe.coupons.retrieve(id);
  } catch {
    await stripe.coupons.create({
      id,
      percent_off: promo.percent,
      duration: promo.duration,
      name: `Promoção Learn Buddy ${promo.percent}%`,
    });
  }
  return id;
}
