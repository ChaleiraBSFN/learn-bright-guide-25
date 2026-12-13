import { test } from "node:test";
import assert from "node:assert/strict";
import { giftPhase, daysUntil, formatGiftDay } from "./buddyGiftDay.ts";

test("fases do presente pelo dia do servidor", () => {
  assert.equal(giftPhase("2026-12-20", "2026-12-19"), "before");
  assert.equal(giftPhase("2026-12-20", "2026-12-20"), "today");
  assert.equal(giftPhase("2026-12-20", "2026-12-21"), "after");
});

test("dias que faltam, atravessando meses e anos", () => {
  assert.equal(daysUntil("2026-12-20", "2026-12-13"), 7);
  assert.equal(daysUntil("2027-01-01", "2026-12-31"), 1);
  assert.equal(daysUntil("2026-12-20", "2026-12-20"), 0);
  assert.equal(daysUntil("2026-12-20", "2026-12-25"), 0);
});

test("data formatada não muda de dia por fuso horário", () => {
  const s = formatGiftDay("2026-12-20", "pt-BR");
  assert.match(s, /20\/12/);
  assert.match(s, /domingo/i);
});
