// Roda com: node --test supabase/functions/_shared/buddy-plan.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { activePromo, BUDDY_PRICE_ID, couponId, isBuddyPrice, planAmount } from "./buddy-plan.ts";

const now = new Date("2026-12-21T12:00:00Z");

test("preço do plano: R$ 9,90 e as outras moedas em centavos", () => {
  assert.equal(planAmount("brl"), 990);
  assert.equal(planAmount("usd"), 349);
  assert.equal(planAmount("eur"), 299);
  assert.equal(planAmount("jpy"), 500);
  assert.equal(planAmount("cny"), 2490);
  assert.equal(planAmount("xyz"), 990);
});

test("promoção só vale ligada, com porcentagem inteira de 1 a 90", () => {
  assert.deepEqual(activePromo({ enabled: true, percent: 20, duration: "once", endsAt: "" }, now), { percent: 20, duration: "once" });
  assert.deepEqual(activePromo({ enabled: true, percent: 35, duration: "forever" }, now), { percent: 35, duration: "forever" });
  assert.equal(activePromo({ enabled: false, percent: 20 }, now), null);
  assert.equal(activePromo({ enabled: true, percent: 0 }, now), null);
  assert.equal(activePromo({ enabled: true, percent: 91 }, now), null);
  assert.equal(activePromo({ enabled: true, percent: 12.5 }, now), null);
  assert.equal(activePromo({ enabled: true, percent: "20" }, now), null);
  assert.equal(activePromo(null, now), null);
  assert.equal(activePromo("x", now), null);
});

test("duração desconhecida vira só o 1º mês", () => {
  assert.deepEqual(activePromo({ enabled: true, percent: 10, duration: "sempre" }, now), { percent: 10, duration: "once" });
});

test("promoção acaba na data final", () => {
  assert.deepEqual(activePromo({ enabled: true, percent: 10, endsAt: "2026-12-21T12:00:01Z" }, now), { percent: 10, duration: "once" });
  assert.equal(activePromo({ enabled: true, percent: 10, endsAt: "2026-12-21T12:00:00Z" }, now), null);
  assert.equal(activePromo({ enabled: true, percent: 10, endsAt: "data-invalida" }, now), null);
});

test("cupom tem id fixo por porcentagem e duração", () => {
  assert.equal(couponId({ percent: 20, duration: "once" }), "lb-promo-20-once");
  assert.equal(couponId({ percent: 5, duration: "forever" }), "lb-promo-5-forever");
});

test("assinatura vale pelo preço antigo ou pelo produto do Pro", () => {
  assert.equal(isBuddyPrice({ id: BUDDY_PRICE_ID, product: "prod_outro" }, "prod_buddy"), true);
  assert.equal(isBuddyPrice({ id: "price_novo", product: "prod_buddy" }, "prod_buddy"), true);
  assert.equal(isBuddyPrice({ id: "price_novo", product: { id: "prod_buddy" } }, "prod_buddy"), true);
  assert.equal(isBuddyPrice({ id: "price_novo", product: "prod_outro" }, "prod_buddy"), false);
  assert.equal(isBuddyPrice({ id: "price_novo", product: "prod_buddy" }, null), false);
});
