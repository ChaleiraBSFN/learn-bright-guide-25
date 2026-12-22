import test from "node:test";
import assert from "node:assert/strict";
import { daysBetween, isWeekday, monthGrid, sortExams, studyPlan, validateExam, weekdaysBefore, type Exam } from "./examCalendar.ts";

const exam = (over: Partial<Exam> = {}): Exam => ({
  id: "1", subject: "Matemática", topics: "Frações", exam_date: "2027-03-12", exam_time: null, kind: "exam", notes: "", lead_days: 5, done_days: [], ...over,
});

test("só conta de segunda a sexta antes da prova", () => {
  // 12/03/2027 é sexta
  assert.deepEqual(weekdaysBefore("2027-03-12", 5), ["2027-03-05", "2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11"]);
  // prova na segunda: o dia anterior de estudo é a sexta
  assert.deepEqual(weekdaysBefore("2027-03-15", 1), ["2027-03-12"]);
  // prova no domingo
  assert.deepEqual(weekdaysBefore("2027-03-14", 2), ["2027-03-11", "2027-03-12"]);
  for (const d of weekdaysBefore("2027-01-04", 10)) assert.ok(isWeekday(d), d);
});

test("o plano começa aprendendo, treina no meio e revisa na véspera", () => {
  assert.deepEqual(studyPlan(exam()).map((d) => d.step), ["learn", "practice", "practice", "practice", "review"]);
  assert.deepEqual(studyPlan(exam({ lead_days: 1 })).map((d) => d.step), ["review"]);
  assert.deepEqual(studyPlan(exam({ lead_days: 2 })).map((d) => d.step), ["learn", "review"]);
});

test("prova marcada em cima da hora aproveita só os dias que restam", () => {
  const plan = studyPlan(exam({ created_at: "2027-03-10T12:00:00" }));
  assert.deepEqual(plan.map((d) => d.date), ["2027-03-10", "2027-03-11"]);
  assert.deepEqual(plan.map((d) => d.step), ["learn", "review"]);
});

test("marca os dias já estudados", () => {
  assert.deepEqual(studyPlan(exam({ done_days: ["2027-03-05"] })).map((d) => d.done), [true, false, false, false, false]);
});

test("dias até a prova não erram na virada do ano nem no horário de verão", () => {
  assert.equal(daysBetween("2026-12-31", "2027-01-01"), 1);
  assert.equal(daysBetween("2027-03-10", "2027-03-31"), 21);
  assert.equal(daysBetween("2027-03-12", "2027-03-12"), 0);
});

test("grade do mês tem semanas completas de domingo a sábado", () => {
  const grid = monthGrid(2027, 1); // fevereiro
  assert.equal(grid.length % 7, 0);
  assert.equal(grid[0], "2027-01-31");
  assert.ok(grid.includes("2027-02-28"));
});

test("próximas provas primeiro, na ordem da data e da hora", () => {
  const list = [exam({ id: "c", exam_date: "2027-03-20" }), exam({ id: "b", exam_time: "10:00" }), exam({ id: "a", exam_time: "08:00" })];
  assert.deepEqual(sortExams(list).map((e) => e.id), ["a", "b", "c"]);
});

test("formulário exige matéria e data que ainda não passou", () => {
  const draft = { subject: "Física", topics: "", exam_date: "2027-03-12", exam_time: null, kind: "exam" as const, notes: "", lead_days: 5 };
  assert.equal(validateExam(draft, "2027-03-01"), null);
  assert.equal(validateExam({ ...draft, subject: "  " }, "2027-03-01"), "subject");
  assert.equal(validateExam({ ...draft, exam_date: "2027-02-20" }, "2027-03-01"), "date");
  assert.equal(validateExam({ ...draft, exam_date: "2027-02-31" }, "2027-02-01"), "date");
  assert.equal(validateExam({ ...draft, exam_date: "" }, "2027-03-01"), "date");
});
