import { test } from "node:test";
import assert from "node:assert/strict";
import { extractEquations, parseMath, type MathNode } from "./mathText.ts";

const show = (list: MathNode[]): string => list.map((n) =>
  n.t === "sp" ? " " : n.t === "frac" ? `{${show(n.n)}|${show(n.d)}}` : n.t === "sqrt" ? `R[${show(n.c)}]` : n.t === "group" ? `(${show(n.c)})`
    : n.t === "mark" ? `<${show(n.c)}>` : n.t === "sup" ? `^${n.v}` : n.t === "sub" ? `_${n.v}` : (n as { v: string }).v).join("");
const p = (s: string, f?: string) => show(parseMath(s, f));

test("potência, índice e raiz viram partes próprias", () => {
  assert.equal(p("c² = a² + b²"), "c^2 = a^2 + b^2");
  assert.equal(p("c = √(289) = 17 cm"), "c = R[289] = 17 cm");
  assert.equal(p("log₂(8) = 3"), "log_2(8) = 3");
  assert.equal(p("x₁ = √Δ"), "x_1 = R[Δ]");
});

test("frações com parênteses são desenhadas; divisão simples e unidades ficam na linha", () => {
  assert.equal(p("x = (-b ± √(Δ)) ÷ (2 × a)"), "x = {−b ± R[Δ]|2 × a}");
  assert.equal(p("(3)/(4) + 1/2"), "{3|4} + {1|2}");
  assert.equal(p("6 ÷ 2 = 3"), "6 ÷ 2 = 3");
  assert.equal(p("v = 20 m/s"), "v = 20 m/s");
  assert.equal(p("(a + b)²/4"), "{(a + b)^2|4}");
});

test("LaTeX antigo também é lido", () => {
  assert.equal(p("\\frac{a}{b} = x^2"), "{a|b} = x^2");
});

test("o foco marca só um trecho e nunca quebra parênteses", () => {
  assert.equal(p("c² = 8² + 15²", "8²"), "c^2 = <8^2> + 15^2");
  assert.equal(p("(a + b) = 2", "(a"), "(a + b) = 2");
  assert.equal(p("x = 1", "9"), "x = 1");
});

test("texto malformado não trava nem perde conteúdo", () => {
  assert.equal(p("x) = 2"), "x) = 2");
  assert.equal(p("(x + 1"), "(x + 1)");
  assert.equal(p("√"), "√");
  assert.equal(p("3 / "), "3 /");
  assert.equal(p(""), "");
});

test("acha as contas no meio da frase", () => {
  assert.deepEqual(extractEquations("O valor é 3, pois 2³ = 8."), ["2³ = 8"]);
  assert.deepEqual(extractEquations("As raízes são x₁ = 3 e x₂ = 2"), ["x₁ = 3", "x₂ = 2"]);
  assert.deepEqual(extractEquations("Aplique log₂(8) = x e resolva\nx = 3"), ["log₂(8) = x", "x = 3"]);
  assert.deepEqual(extractEquations("A Revolução começou em 1789 e mudou a França."), []);
});
