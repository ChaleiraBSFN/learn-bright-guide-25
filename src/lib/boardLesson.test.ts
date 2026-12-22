import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBoardLesson, calcFromLines, sanitizeCalc } from "./boardLesson.ts";

test("a conta estruturada da IA é limpa e limitada", () => {
  const c = sanitizeCalc({ titulo: "Achar c", passos: [{ frase: "Fórmula", conta: "c² = a² + b²" }, { frase: "Valores", conta: "c² = 8² + 15²", foco: "8²" }, { frase: "vazio" }, 7], solucao: { conta: "c = 17 cm", frase: "Raiz positiva" } });
  assert.equal(c?.steps.length, 2);
  assert.equal(c?.steps[1].focus, "8²");
  assert.deepEqual(c?.solution, { math: "c = 17 cm", note: "Raiz positiva" });
  assert.equal(sanitizeCalc({ passos: [{ conta: "x = 1" }] }), null);
  assert.equal(sanitizeCalc("x"), null);
});

test("lousa antiga de logaritmo vira conta com modelo interativo", () => {
  const quadroNegro = { titulo: "Logaritmos", linhas: [
    { titulo: "Definição", texto: "O logaritmo é o expoente: log₂(8) = x significa 2ˣ = 8." },
    { titulo: "Resolver", texto: "Como 2³ = 8, então x = 3." },
  ] };
  const { calc, explorer } = buildBoardLesson({ quadroNegro }, "Logaritmos");
  assert.deepEqual(calc?.steps.map((s) => s.math), ["log₂(8) = x", "2ˣ = 8", "2³ = 8"]);
  assert.equal(calc?.solution?.math, "x = 3");
  assert.equal(explorer?.model.id, "logaritmo");
});

test("matéria sem conta não ganha conta nem modelo", () => {
  const r = buildBoardLesson({ quadroNegro: { titulo: "Revolução Francesa", linhas: [{ titulo: "Causas", texto: "Crise de 1789 e fome." }] } }, "Revolução Francesa");
  assert.deepEqual(r, { calc: null, explorer: null });
  assert.equal(calcFromLines([]), null);
});

test("destaque da linha inteira é ignorado", () => {
  const c = sanitizeCalc({ titulo: "t", passos: [{ conta: "3ˣ = 81", foco: "3ˣ = 81" }, { conta: "x = 4", foco: "4" }] })!;
  assert.deepEqual(c.steps.map((p) => p.focus), [undefined, "4"]);
});
