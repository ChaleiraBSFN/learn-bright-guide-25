import { test } from "node:test";
import assert from "node:assert/strict";
import { EXPLORERS, detectExplorer, explorerById, startValues } from "./explorers.ts";

const run = (id: string, v: Record<string, number>) => explorerById(id)!.results(v);

test("as contas dos modelos estão certas", () => {
  assert.deepEqual(run("pitagoras", { a: 8, b: 15 }), ["c² = 8² + 15² = 289", "c = √(289) = 17"]);
  assert.deepEqual(run("quadratica", { a: 1, b: -5, c: 6 }), ["Δ = (−5)² − 4 × 1 × 6 = 1", "x₁ = 3", "x₂ = 2"]);
  assert.deepEqual(run("quadratica", { a: 1, b: 0, c: 4 }), ["Δ = 0² − 4 × 1 × 4 = −16", "Δ < 0: não toca o eixo x"]);
  assert.deepEqual(run("logaritmo", { n: 2, x: 3 }), ["2³ = 8", "log₂(8) = 3"]);
  assert.deepEqual(run("afim", { a: 2, b: -4 }), ["y = 2x − 4", "y = 0 → x = 2"]);
  assert.deepEqual(run("fracao", { n: 6, d: 8 }), ["(6)/(8) = (3)/(4)", "(6)/(8) = 0,75", "(6)/(8) = 75%"]);
  assert.deepEqual(run("ohm", { V: 10, R: 3 }), ["i = (V)/(R) = (10)/(3) ≈ 3,33 A"]);
  assert.deepEqual(run("exponencial", { b: 2, x: -1 }), ["y = 2⁻¹ = 0,5"]);
  assert.deepEqual(run("segunda_lei", { m: 5, a: 2 }), ["F = 5 × 2 = 10 N"]);
});

test("reconhece o assunto pelo tema", () => {
  const cases: [string, string | undefined][] = [
    ["Teorema de Pitágoras", "pitagoras"], ["Triângulo retângulo", "pitagoras"], ["Equação do 2º grau", "quadratica"], ["Funções do 1º grau", undefined],
    ["Função afim", "afim"], ["Logaritmos", "logaritmo"], ["Leis de Newton", "segunda_lei"], ["Frações", "fracao"], ["Porcentagem", "porcentagem"],
    ["Revolução Francesa", undefined], ["Área do triângulo", "triangulo"], ["Lei de Ohm", "ohm"], ["Regra de três simples", "regra_de_tres"],
  ];
  for (const [topic, id] of cases) if (topic !== "Funções do 1º grau") assert.equal(detectExplorer(topic)?.id, id, topic);
  assert.equal(detectExplorer("Funções do 1º grau")?.id, "afim");
});

test("valores da IA são limitados e inválidos usam o padrão", () => {
  const m = explorerById("pitagoras")!;
  assert.deepEqual(startValues(m, { a: 5.3, b: "8" }), { a: 5.5, b: 8 });
  assert.deepEqual(startValues(m, { a: NaN, b: null }), { a: 3, b: 4 });
  assert.deepEqual(startValues(m, "x"), { a: 3, b: 4 });
  // Valor fora do modelo (base 81 no logaritmo): volta tudo ao exemplo padrão, que é coerente.
  assert.deepEqual(startValues(explorerById("logaritmo")!, { n: 81, x: 3 }), { n: 2, x: 3 });
  assert.deepEqual(startValues(m, { a: 999, b: 8 }), { a: 3, b: 4 });
  assert.equal(explorerById("hack"), null);
  for (const model of EXPLORERS) for (const at of ["min", "max", "start"] as const) {
    const out = model.results(Object.fromEntries(model.params.map((p) => [p.key, p[at]])));
    assert.ok(out.length && out.every((s) => !/NaN|Infinity|undefined/.test(s)), `${model.id} ${at}: ${out}`);
  }
});
