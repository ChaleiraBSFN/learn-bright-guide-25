import { test } from "node:test";
import assert from "node:assert/strict";
import { activePlanPromo, formatPlanPrice, planPricing } from "./currency.ts";

const now = new Date("2026-12-21T12:00:00Z");

test("preço base em reais é 9,90", () => {
  assert.equal(formatPlanPrice("pt-BR").replace(/\s/g, " "), "R$ 9,90");
});

test("sem promoção mostra só o preço normal", () => {
  const p = planPricing("pt-BR", undefined, now);
  assert.equal(p.promo, null);
  assert.equal(p.price, p.original);
});

test("promoção de 20% reduz o preço mostrado", () => {
  const p = planPricing("pt-BR", { enabled: true, percent: 20, duration: "once", endsAt: "", label: "" }, now);
  assert.equal(p.price.replace(/\s/g, " "), "R$ 7,92");
  assert.equal(p.original.replace(/\s/g, " "), "R$ 9,90");
  assert.equal(p.promo?.percent, 20);
  assert.equal(p.promo?.duration, "once");
});

test("promoção vencida, desligada ou fora do limite não vale", () => {
  assert.equal(activePlanPromo({ enabled: true, percent: 20, endsAt: "2026-12-20T00:00:00Z" }, now), null);
  assert.equal(activePlanPromo({ enabled: false, percent: 20 }, now), null);
  assert.equal(activePlanPromo({ enabled: true, percent: 95 }, now), null);
  assert.equal(activePlanPromo({ enabled: true, percent: 2.5 }, now), null);
});

test("iene arredonda sem centavos", () => {
  const p = planPricing("ja", { enabled: true, percent: 15, duration: "forever", endsAt: "", label: "" }, now);
  assert.match(p.price, /425/);
});
