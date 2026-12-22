import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeExercises, normalizePlan, normalizeStudyContent } from "./studyContent.ts";

test("passo sem exemplo não quebra: campos de texto sempre viram texto", () => {
  const c = normalizeStudyContent({ demonstracoes: { titulo: "Passos", passos: [{ titulo: "A", conceito: "x" }, null, { titulo: "B", conceito: ["um", "dois"], exemplo: 5 }, {}] } })!;
  assert.deepEqual(c.demonstracoes.passos.map((p) => [p.numero, p.titulo, p.conceito, p.exemplo]), [[1, "A", "x", ""], [2, "B", "um\ndois", "5"]]);
});

test("listas ausentes ou inválidas somem em vez de quebrar", () => {
  const c = normalizeStudyContent({
    resumo: { titulo: "R", conteudo: "ok" }, objetivo: "texto solto", exercicios: { titulo: "E" }, errosComuns: { lista: "x" },
    mapaVisual: { temaCentral: "T", ramos: [{ nome: "n" }, { subitens: ["sem nome"] }] }, fontes: { sites: [{ nome: "Khan" }, 3] },
    planoEstudo: { blocos: [{ periodo: "Dia 1", tarefas: ["ler", null] }] }, videosRecomendados: { lista: null },
  })!;
  assert.equal(c.resumo.conteudo, "ok");
  assert.equal(c.objetivo.conteudo, "texto solto");
  for (const k of ["exercicios", "errosComuns", "videosRecomendados", "demonstracoes"] as const) assert.equal(c[k], undefined, k);
  assert.deepEqual(c.mapaVisual.ramos.map((r) => [r.nome, r.subitens]), [["n", []]]);
  assert.deepEqual([c.fontes.consultas, c.fontes.sites.length], [[], 1]);
  assert.deepEqual(c.planoEstudo!.blocos[0].tarefas, ["ler"]);
});

test("material completo passa igual e nada aproveitável vira null", () => {
  const full = { objetivo: { titulo: "O", conteudo: "c" }, quadroNegro: { titulo: "Q", linhas: [{ titulo: "a", texto: "b" }], explorador: { modelo: "pitagoras", valores: { a: 3 } } }, exercicios: { titulo: "E", lista: [{ nivel: "Fácil", pergunta: "p", resposta: "r", explicacao: "e" }] } };
  assert.deepEqual(JSON.parse(JSON.stringify(normalizeStudyContent(full))), full);
  for (const bad of [null, "x", [], {}, { resumo: {} }]) assert.equal(normalizeStudyContent(bad), null);
  assert.equal(normalizePlan({ blocos: [] }), null);
});

test("exercícios: objetiva sem alternativas vira dissertativa, vazios saem", () => {
  const e = normalizeExercises({ titulo: "T", exercicios: [
    { tipo: "objetiva", enunciado: "a", alternativas: ["A) 1", "B) 2"], resposta: "A" },
    { enunciado: "b", resposta: "42", explicacao: "x" }, { alternativas: ["A", "B"] }, null,
  ] })!;
  assert.deepEqual(e.exercicios.map((x) => [x.tipo, x.numero, x.enunciado]), [["objetiva", 1, "a"], ["dissertativa", 2, "b"]]);
  assert.equal((e.exercicios[1] as { respostaEsperada: string }).respostaEsperada, "42");
  for (const bad of [null, {}, { exercicios: "x" }, { exercicios: [{}] }]) assert.equal(normalizeExercises(bad), null);
});
