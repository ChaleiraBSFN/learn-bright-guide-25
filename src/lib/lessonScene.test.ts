import { test } from "node:test";
import assert from "node:assert/strict";
import { captionAt, parseQuiz, parseSay } from "./lessonScene.ts";

test("os marcadores saem da fala e marcam a hora de cada mudança", () => {
  const { say, cues } = parseSay("O [1] Sol esquenta o [2] mar.");
  assert.equal(say, "O Sol esquenta o mar.");
  assert.ok(cues.length === 2 && cues[0] < 0.1 && cues[1] > 0.6 && cues[1] < 0.92);
  assert.equal(parseSay("Só [3] o três.").cues.length, 3);
  assert.deepEqual(parseSay("Veja <b>isto</b> <short pause> {x} 🌱"), { say: "Veja isto <short pause> x", cues: [] });
  assert.deepEqual(parseSay(null), { say: "", cues: [] });
});

test("a pergunta só vale com a resposta certa entre as opções, e ela aparece depois da pausa", () => {
  const raw = { pergunta: "Quanto é?", opcoes: ["Um", "Dois"], certa: "Dois", fala: "Quanto é? <short pause> Dois." };
  const quiz = parseQuiz(raw)!;
  assert.equal(quiz.options[quiz.right], "Dois");
  assert.equal(parseQuiz({ ...raw, pergunta: "Quanto é??" })!.right, 1 - quiz.right);
  assert.ok(quiz.reveal > 0.5 && quiz.reveal <= 0.85);
  assert.equal(parseQuiz({ ...raw, certa: "Três" }), null);
  assert.equal(parseQuiz({ ...raw, opcoes: "x" }), null);
  assert.equal(parseQuiz(null), null);
});

test("a legenda mostra a frase que está sendo dita", () => {
  assert.equal(captionAt("Um dois. Três quatro.", 0.1), "Um dois.");
  assert.equal(captionAt("Um dois. <short pause> Três quatro.", 0.99), "Três quatro.");
});
