import { test } from "node:test";
import assert from "node:assert/strict";
import { fitImageSize, normalizeAnalysis, photoQuestionFor, photoReferences } from "./photoStudy.ts";

const perguntas = [
  { enunciado: "Quanto é 2 + 3?", dica: "Some." },
  { enunciado: "Quanto é 4 × 5?", dica: "Multiplique." },
];

test("replicar asks the photo questions in order, then stops", () => {
  assert.deepEqual(photoQuestionFor("replicar", perguntas, 1), perguntas[0]);
  assert.deepEqual(photoQuestionFor("replicar", perguntas, 2), perguntas[1]);
  assert.equal(photoQuestionFor("replicar", perguntas, 3), null);
  assert.equal(photoQuestionFor("novas", perguntas, 1), null);
});

test("photoReferences keeps up to 8 trimmed questions", () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ enunciado: `  Q${i} ${"x".repeat(400)}  `, dica: "" }));
  const refs = photoReferences(many);
  assert.equal(refs.length, 8);
  assert.ok(refs[0].startsWith("Q0"));
  assert.ok(refs.every((r) => r.length <= 300));
});

test("normalizeAnalysis validates and trims the AI answer", () => {
  assert.equal(normalizeAnalysis(null), null);
  assert.equal(normalizeAnalysis({ tema: "" }), null);
  const a = normalizeAnalysis({
    tema: " Frações ", materia: "Matemática", descricao: "Lista de exercícios",
    conceitos: ["soma", 3, "", "mmc"],
    perguntas: [{ enunciado: "1/2 + 1/4?", dica: "MMC" }, { enunciado: "" }, "x", { enunciado: "2/3 de 9?" }],
  });
  assert.deepEqual(a, {
    tema: "Frações", materia: "Matemática", descricao: "Lista de exercícios",
    conceitos: ["soma", "mmc"],
    perguntas: [{ enunciado: "1/2 + 1/4?", dica: "MMC" }, { enunciado: "2/3 de 9?", dica: "" }],
  });
});

test("fitImageSize shrinks the long side to the limit and keeps small images", () => {
  assert.deepEqual(fitImageSize(4000, 3000, 1600), { w: 1600, h: 1200 });
  assert.deepEqual(fitImageSize(1000, 3000, 1600), { w: 533, h: 1600 });
  assert.deepEqual(fitImageSize(800, 600, 1600), { w: 800, h: 600 });
});

test("normalizeAnalysis drops the photo's own numbering from each question", () => {
  const a = normalizeAnalysis({ tema: "Porcentagem", perguntas: [{ enunciado: "1) Quanto é 15% de 200?" }, { enunciado: " 12. Calcule 3²" }, { enunciado: "b) Explique" }] });
  assert.deepEqual(a?.perguntas.map((p) => p.enunciado), ["Quanto é 15% de 200?", "Calcule 3²", "b) Explique"]);
});
