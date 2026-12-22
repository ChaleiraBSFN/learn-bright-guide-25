import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STUDY_PROFILE, GRADE_GROUPS, HOME_TOOLS, aiProfilePayload, gradeShortLabel, inheritedProfile, levelForGrade, parseStudyProfile, resolveComplexity,
} from "./studyProfile.ts";

test("lista os 16 anos e modalidades em 4 grupos", () => {
  assert.equal(GRADE_GROUPS.length, 4);
  assert.equal(GRADE_GROUPS.flatMap((g) => g.grades).length, 16);
});

test("perfil inválido ou vazio volta ao padrão", () => {
  assert.deepEqual(parseStudyProfile(null), DEFAULT_STUDY_PROFILE);
  assert.deepEqual(parseStudyProfile("x"), DEFAULT_STUDY_PROFILE);
  assert.deepEqual(parseStudyProfile({ grade: "ef99", complexity: "mega" }), DEFAULT_STUDY_PROFILE);
});

test("perfil válido é mantido", () => {
  const p = parseStudyProfile({ grade: "ef5", complexity: "complete", explanation: "basic", detail: "short", answered: true });
  assert.deepEqual(p, { ...DEFAULT_STUDY_PROFILE, grade: "ef5", complexity: "complete", explanation: "basic", detail: "short", answered: true });
});

test("interface automática segue o ano escolar", () => {
  const auto = (grade: string | null) => resolveComplexity(parseStudyProfile({ grade, complexity: "auto" }));
  assert.equal(auto("ef1"), "simple");
  assert.equal(auto("ef5"), "simple");
  assert.equal(auto("ef6"), "balanced");
  assert.equal(auto("ef9"), "balanced");
  assert.equal(auto("em1"), "complete");
  assert.equal(auto("enem"), "complete");
  assert.equal(auto("vestibular"), "complete");
  assert.equal(auto("concursos"), "complete");
  assert.equal(auto("outros"), "complete");
  assert.equal(auto(null), "complete");
});

test("escolha manual vence o ano escolar", () => {
  assert.equal(resolveComplexity(parseStudyProfile({ grade: "em3", complexity: "simple" })), "simple");
  assert.equal(resolveComplexity(parseStudyProfile({ grade: "ef2", complexity: "complete" })), "complete");
});

test("nível do formulário sugerido pelo ano", () => {
  assert.equal(levelForGrade("ef3"), "fundamental1");
  assert.equal(levelForGrade("ef8"), "fundamental2");
  assert.equal(levelForGrade("em2"), "fundamental2");
  assert.equal(levelForGrade("enem"), "fundamental2");
  assert.equal(levelForGrade("vestibular"), "vestibular");
  assert.equal(levelForGrade("concursos"), "medio");
  assert.equal(levelForGrade("outros"), "");
  assert.equal(levelForGrade(null), "");
});

test("a IA só recebe os códigos do perfil", () => {
  assert.deepEqual(aiProfilePayload(parseStudyProfile({ grade: "ef4", explanation: "adaptive", detail: "normal" })), { serie: "ef4", explicacao: "adaptive", detalhe: "normal" });
  assert.equal(aiProfilePayload(DEFAULT_STUDY_PROFILE), null);
});

test("o começo guiado guarda só respostas conhecidas e a escola não vai para a IA", () => {
  const p = parseStudyProfile({
    grade: "em1", answered: true, goal: "exam", style: "visual", hard: ["math", "math", "hack", "physics", "history", "english"],
    school: { uf: "SP", city: "Campinas", name: "Escola X", network: "2" }, onboarded: true,
  });
  assert.deepEqual(p.hard, ["math", "physics", "history"]);
  assert.equal(p.school?.name, "Escola X");
  assert.deepEqual(aiProfilePayload(p), { serie: "em1", explicacao: "adaptive", detalhe: "normal", objetivo: "exam", jeito: "visual", dificuldades: ["math", "physics", "history"] });
  assert.equal(parseStudyProfile({ grade: "em1", goal: "x", style: 3, hard: "math", school: "y" }).goal, null);
});

test("só conta como respondido quando há um ano escolhido", () => {
  assert.equal(parseStudyProfile({ answered: true }).answered, false);
  assert.equal(parseStudyProfile({ grade: "ef99", answered: true }).answered, false);
  assert.equal(parseStudyProfile({ grade: "em1", answered: true }).answered, true);
});

test("a tela inicial cresce com o ano: 4 ferramentas até o 5º, 8 do 6º ao 9º", () => {
  assert.deepEqual(HOME_TOOLS.simple, ["study", "exercises", "ask", "progress"]);
  assert.equal(HOME_TOOLS.balanced.length, 8);
  for (const tool of HOME_TOOLS.simple) assert.ok(HOME_TOOLS.balanced.includes(tool));
});

test("nome curto do ano para a barra do topo", () => {
  assert.equal(gradeShortLabel("ef6"), "6º ano");
  assert.equal(gradeShortLabel("em2"), "2ª série");
  assert.equal(gradeShortLabel("enem"), "ENEM");
  assert.equal(gradeShortLabel(null), "");
});

test("conta nova herda do aparelho só o ano e as preferências de tela", () => {
  const p = parseStudyProfile({ grade: "em2", detail: "short", answered: true, goal: "enem", hard: ["math"], school: { id: "1", name: "Escola X", city: "Y", uf: "SP" }, voice: "m", onboarded: true });
  const next = inheritedProfile(p);
  assert.deepEqual(next, { ...DEFAULT_STUDY_PROFILE, grade: "em2", detail: "short", answered: true });
});

test("a voz da narração só aceita as duas opções e nunca vai para a IA", () => {
  assert.equal(parseStudyProfile({ grade: "em1", voice: "f" }).voice, "f");
  assert.equal(parseStudyProfile({ grade: "em1", voice: "robo" }).voice, null);
  assert.equal("voice" in (aiProfilePayload(parseStudyProfile({ grade: "em1", voice: "f" })) ?? {}), false);
});
