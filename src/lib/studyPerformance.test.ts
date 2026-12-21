import { test } from "node:test";
import assert from "node:assert/strict";
import { adaptiveExplanation, pushScore, type ScoreEntry } from "./studyPerformance.ts";

const s = (p: number, i = 0): ScoreEntry => ({ p, t: 1_000 + i });

test("sem dados suficientes fica adaptativa", () => {
  assert.equal(adaptiveExplanation([]), null);
  assert.equal(adaptiveExplanation([s(90), s(95)]), null);
});

test("acertos altos sobem para avançada", () => {
  assert.equal(adaptiveExplanation([s(90), s(80), s(100)]), "advanced");
});

test("acertos baixos descem para básica", () => {
  assert.equal(adaptiveExplanation([s(20), s(40), s(50)]), "basic");
});

test("meio termo fica intermediária", () => {
  assert.equal(adaptiveExplanation([s(60), s(70), s(55)]), "intermediate");
});

test("só os 5 resultados mais recentes contam", () => {
  const old = [s(10, 0), s(10, 1), s(10, 2)];
  const recent = [s(90, 3), s(95, 4), s(85, 5), s(100, 6), s(90, 7)];
  assert.equal(adaptiveExplanation([...old, ...recent]), "advanced");
});

test("pushScore guarda no máximo 10 e ignora totais inválidos", () => {
  let list: ScoreEntry[] = [];
  for (let i = 0; i < 12; i++) list = pushScore(list, 3, 4, 2_000 + i);
  assert.equal(list.length, 10);
  assert.equal(list[9].p, 75);
  assert.deepEqual(pushScore(list, 1, 0, 5), list);
  assert.equal(pushScore([], 9, 4, 1)[0].p, 100);
});
