import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScenes, firstSentences, lessonMaterial, sceneSeconds, spokenLines } from "./lessonVideo.ts";
import type { Scene } from "./lessonScene.ts";
import { speakable } from "./speech.ts";

const labels = { watch: "Veja.", mistake: "Erro comum", avoid: "Faça assim", end: "Até mais." };
const calc = { passos: [{ frase: "Fórmula", conta: "c² = a² + b²" }, { frase: "Valores", conta: "c² = 3² + 4²" }], solucao: { conta: "c = 5" } };

test("aula simples: abertura, contas, modelo, erro e fim, sempre com fala e tempos de entrada", () => {
  const scenes = buildScenes({
    objetivo: { titulo: "", conteudo: "🎯 Achar a hipotenusa. Depois treinar." },
    quadroNegro: { titulo: "x", linhas: [], conta: calc, conclusao: "A hipotenusa mede 5." } as never,
    errosComuns: { titulo: "", lista: [{ erro: "Somar os lados.", comoEvitar: "Eleve ao quadrado antes." }] },
  }, "Teorema de Pitágoras", labels);
  assert.deepEqual(scenes.map((s) => s.kind), ["board", "calc", "model", "board", "board"]);
  assert.equal(scenes[0].say, "Teorema de Pitágoras. Achar a hipotenusa. Depois treinar.");
  assert.ok(scenes.every((s) => s.say && sceneSeconds(s) >= 4 && s.cues.every((c) => c >= 0 && c < 1)));
});

test("matéria sem conta vira lousa escrita, e material vazio não quebra", () => {
  const s = buildScenes({ quadroNegro: { titulo: "", linhas: [{ titulo: "Causas", texto: "Fome e crise. Impostos altos." }], esquema: { tipo: "ciclo", nos: [{ rotulo: "A" }, { rotulo: "B" }, { rotulo: "C" }] } } as never }, "Revolução Francesa", labels);
  assert.deepEqual(s.map((x) => (x.kind === "board" ? x.title : x.kind)), ["Revolução Francesa", "", "Causas", "Até mais."]);
  assert.ok(s.every((x) => x.kind === "board" && x.lines.length === x.cues.length));
  assert.equal(buildScenes({}, "X", labels).length, 2);
  assert.equal(firstSentences("Um. Dois. Três.", 8), "Um.");
});

test("a narração cabe no limite do servidor, tem uma fala por cena e guarda as pausas", () => {
  const scene = (say: string): Scene => ({ kind: "calc", steps: [], say, cues: [] });
  const lines = spokenLines(Array.from({ length: 20 }, () => scene("palavra ".repeat(80))), "pt");
  assert.equal(lines.length, 20);
  assert.ok(lines.join("").length <= 4300 && lines.every((l) => l.endsWith("palavra.")));
  assert.deepEqual(spokenLines([scene("Quanto dá? <short pause> c² = 4")], "pt"), ["Quanto dá? <short pause> c ao quadrado igual a 4"]);
});

test("o material enviado à IA junta o essencial e respeita o limite", () => {
  const text = lessonMaterial({ resumo: { titulo: "", conteudo: "Resumo." }, quadroNegro: { titulo: "", linhas: [{ titulo: "T", texto: "x".repeat(6000) }] } } as never);
  assert.ok(text.startsWith("Resumo.") && text.length <= 4900);
  assert.equal(lessonMaterial({}), "");
});

test("as contas são lidas por extenso", () => {
  assert.equal(speakable("c² = a² + b²"), "c ao quadrado igual a a ao quadrado mais b ao quadrado");
  assert.equal(speakable("log₂(8) = 3"), "log na base 2 de 8 igual a 3");
  assert.equal(speakable("x = (−5 + 1) ÷ (2)"), "x igual a menos 5 mais 1 dividido por 2");
  assert.equal(speakable("√(289) ≈ 17"), "raiz de 289 aproximadamente 17");
  assert.equal(speakable("2ˣ = 8", "en"), "2 to the power of x equals 8");
  assert.equal(speakable("O guarda-chuva 🌂 caiu."), "O guarda-chuva caiu.");
});
