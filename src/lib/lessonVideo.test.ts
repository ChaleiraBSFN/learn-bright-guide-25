import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScenes, firstSentences, sceneSeconds, spokenLines } from "./lessonVideo.ts";
import { speakable } from "./speech.ts";

const labels = { intro: "Hoje:", watch: "Veja.", mistake: "Erro comum", avoid: "Para evitar", end: "Até mais.", result: "Resultado" };
const calc = { passos: [{ frase: "Fórmula", conta: "c² = a² + b²" }, { frase: "Valores", conta: "c² = 3² + 4²" }], solucao: { conta: "c = 5" } };

test("monta as cenas na ordem: abertura, conta por conta, modelo, erro e fim", () => {
  const scenes = buildScenes({
    objetivo: { titulo: "", conteudo: "🎯 Achar a hipotenusa. Depois treinar." },
    quadroNegro: { titulo: "x", linhas: [], conta: calc, conclusao: "A hipotenusa mede 5." } as never,
    errosComuns: { titulo: "", lista: [{ erro: "Somar os lados.", comoEvitar: "Eleve ao quadrado antes." }] },
  }, "Teorema de Pitágoras", labels);
  assert.deepEqual(scenes.map((s) => s.kind), ["title", "calc", "calc", "calc", "explorer", "mistake", "end"]);
  assert.equal(scenes[0].say, "Hoje: Teorema de Pitágoras. Achar a hipotenusa. Depois treinar.");
  assert.ok(scenes.every((s) => sceneSeconds(s) >= 3));
});

test("matéria sem conta vira cenas de pontos e material vazio não quebra", () => {
  const s = buildScenes({ quadroNegro: { titulo: "", linhas: [{ titulo: "Causas", texto: "• Fome\n• Crise\n• Impostos\n• Outra" }] } }, "Revolução Francesa", labels);
  assert.deepEqual(s.map((x) => x.kind), ["title", "point", "end"]);
  assert.deepEqual((s[1] as { lines: string[] }).lines, ["Fome", "Crise", "Impostos"]);
  assert.deepEqual(buildScenes({}, "X", labels).map((x) => x.kind), ["title", "end"]);
  assert.equal(firstSentences("Um. Dois. Três.", 8), "Um. Dois.".slice(0, 3));
});

test("a narração cabe no limite do servidor e tem uma fala por cena", () => {
  const long = Array.from({ length: 20 }, () => ({ kind: "end" as const, text: "", say: "palavra ".repeat(80) }));
  const lines = spokenLines(long, "pt");
  assert.equal(lines.length, 20);
  assert.ok(lines.join("").length <= 4300 && lines.every((l) => l.endsWith("palavra.")));
  assert.deepEqual(spokenLines([{ kind: "end", text: "", say: "c² = 4" }], "pt"), ["c ao quadrado igual a 4"]);
});

test("as contas são lidas por extenso", () => {
  assert.equal(speakable("c² = a² + b²"), "c ao quadrado igual a a ao quadrado mais b ao quadrado");
  assert.equal(speakable("log₂(8) = 3"), "log na base 2 de 8 igual a 3");
  assert.equal(speakable("x = (−5 + 1) ÷ (2)"), "x igual a menos 5 mais 1 dividido por 2");
  assert.equal(speakable("√(289) ≈ 17"), "raiz de 289 aproximadamente 17");
  assert.equal(speakable("2ˣ = 8", "en"), "2 to the power of x equals 8");
  assert.equal(speakable("O guarda-chuva 🌂 caiu."), "O guarda-chuva caiu.");
});
