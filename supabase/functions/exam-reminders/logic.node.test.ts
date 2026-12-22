import { test } from "node:test";
import assert from "node:assert/strict";
import { dueExams, localClock, reminderMessage, shouldSendNow, type ReminderExam } from "./logic.ts";
import { studyPlan } from "../../../src/lib/examCalendar.ts";

const exam = (over: Partial<ReminderExam> = {}): ReminderExam => ({ id: "1", subject: "Matemática", topics: "Frações", exam_date: "2027-03-12", lead_days: 5, done_days: [], created_at: "2027-01-01T00:00:00Z", ...over });

test("hora e dia da semana no fuso do aluno", () => {
  // sábado 01:00 em UTC ainda é sexta 22:00 em Brasília
  assert.deepEqual(localClock(new Date("2027-03-06T01:00:00Z"), "America/Sao_Paulo"), { day: "2027-03-05", hour: 22, weekday: true });
  assert.equal(localClock(new Date("2027-03-06T15:00:00Z"), "America/Sao_Paulo").weekday, false);
  assert.equal(localClock(new Date("2027-03-08T03:30:00Z"), "America/Sao_Paulo").hour, 0);
});

test("fuso inválido cai no horário de Brasília", () => {
  assert.equal(localClock(new Date("2027-03-05T21:00:00Z"), "Marte/Base").hour, 18);
});

test("nunca avisa no fim de semana nem antes da hora escolhida", () => {
  assert.equal(shouldSendNow({ day: "2027-03-06", hour: 18, weekday: false }, 18), false);
  assert.equal(shouldSendNow({ day: "2027-03-05", hour: 17, weekday: true }, 18), false);
  assert.equal(shouldSendNow({ day: "2027-03-05", hour: 18, weekday: true }, 18), true);
  // se a rodada das 18h falhar, ainda tenta por mais duas horas
  assert.equal(shouldSendNow({ day: "2027-03-05", hour: 20, weekday: true }, 18), true);
  assert.equal(shouldSendNow({ day: "2027-03-05", hour: 21, weekday: true }, 18), false);
});

test("os dias avisados são os mesmos do plano mostrado no site", () => {
  for (const [exam_date, lead_days] of [["2027-03-12", 5], ["2027-03-15", 1], ["2027-03-14", 10], ["2027-01-04", 7]] as const) {
    const e = exam({ exam_date, lead_days, created_at: "2026-01-01T12:00:00Z" });
    const plan = studyPlan(e).map((d) => d.date);
    const start = new Date(`${exam_date}T12:00:00Z`).getTime();
    const sent = Array.from({ length: 25 }, (_, i) => new Date(start - (24 - i) * 86_400_000).toISOString().slice(0, 10)).filter((day) => dueExams([e], day).length);
    assert.deepEqual(sent, plan, exam_date);
  }
});

test("dia já estudado não recebe aviso", () => {
  assert.equal(dueExams([exam({ done_days: ["2027-03-10"] })], "2027-03-10").length, 0);
});

test("a mensagem diz a matéria, o tema e quantos dias faltam, no idioma do aluno", () => {
  assert.deepEqual(reminderMessage([exam()], "2027-03-10", "pt-BR"), { title: "Matemática: faltam 2 dias", body: "Hoje: treine com exercícios sobre Frações." });
  assert.equal(reminderMessage([exam()], "2027-03-11", "pt-BR").title, "Matemática é amanhã");
  assert.match(reminderMessage([exam()], "2027-03-11", "en").title, /tomorrow/);
  assert.match(reminderMessage([exam({ topics: "" })], "2027-03-05", "xx").body, /Matemática/);
});

test("várias provas viram um aviso só, com a mais próxima primeiro", () => {
  const m = reminderMessage([exam({ id: "2", subject: "História", exam_date: "2027-03-15" }), exam()], "2027-03-10", "pt-BR");
  assert.equal(m.title, "Matemática: faltam 2 dias");
  assert.match(m.body, /\+1/);
});
