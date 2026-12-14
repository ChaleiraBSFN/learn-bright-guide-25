// Roda com: node --test supabase/functions/buddy-tools/fit.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { fitToolData, MISSION_LEVEL } from "./fit.ts";

const cards = (n: number) => Array.from({ length: n }, (_, i) => ({ front: `p${i}`, back: `r${i}` }));
const scenes = (n: number) => Array.from({ length: n }, (_, i) => ({ situation: `s${i}`, choices: ["a", "b", "c"], correctIndex: 0, feedback: "f" }));

test("flashcards com um ou dois a menos ainda servem; acima do pedido é cortado", () => {
  assert.equal((fitToolData("flashcards", { cards: cards(7) }, 8, "intermediate") as any).cards.length, 7);
  assert.equal((fitToolData("flashcards", { cards: cards(22) }, 20, "intermediate") as any).cards.length, 20);
  assert.equal(fitToolData("flashcards", { cards: cards(3) }, 8, "intermediate"), null);
});

test("quiz segue a mesma margem", () => {
  assert.equal((fitToolData("quiz", { questions: cards(15) }, 20, "basic") as any).questions.length, 15);
  assert.equal(fitToolData("quiz", { questions: cards(5) }, 12, "basic"), null);
});

test("missão aceita capítulos perto do pedido em cada nível", () => {
  assert.notEqual(fitToolData("mission", { scenes: scenes(4) }, 8, "basic"), null);
  assert.notEqual(fitToolData("mission", { scenes: scenes(6) }, 8, "intermediate"), null);
  assert.notEqual(fitToolData("mission", { scenes: scenes(10) }, 8, "advanced"), null);
  assert.equal(fitToolData("mission", { scenes: scenes(5) }, 8, "advanced"), null);
  assert.equal((fitToolData("mission", { scenes: scenes(20) }, 8, "advanced") as any).scenes.length, MISSION_LEVEL.advanced.max);
});

test("outras ferramentas passam como vieram", () => {
  const map = { title: "t", branches: [] };
  assert.equal(fitToolData("map", map, 8, "basic"), map);
});
