// Roteiro da videoaula: cenas curtas montadas com o conteúdo que o aluno já gerou. Nada é inventado aqui.
import type { StudyContent } from "@/types/study";
import { buildBoardLesson, type Calc } from "./boardLesson.ts";
import type { ExplorerModel } from "./explorers.ts";
import { readableBoardMath } from "./boardMath.ts";
import { speakable } from "./speech.ts";

export type Scene = { say: string } & (
  | { kind: "title"; title: string; text: string }
  | { kind: "scheme"; nodes: { rotulo: string; detalhe?: string }[]; shown: number }
  | { kind: "calc"; calc: Calc; shown: number; solved: boolean }
  | { kind: "explorer"; model: ExplorerModel; values: Record<string, number> }
  | { kind: "point"; title: string; lines: string[] }
  | { kind: "mistake"; wrong: string; right: string }
  | { kind: "end"; text: string }
);

const clean = (s?: string) => readableBoardMath((s ?? "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")).replace(/^\s*[•\-–]\s*/gm, "").replace(/[ \t]+/g, " ").trim();
/** Primeiras frases até o limite, sem cortar no meio. */
export function firstSentences(text: string, max: number): string {
  const parts = clean(text).replace(/\n+/g, " ").match(/[^.!?]+[.!?]*(\s|$)/g) ?? [];
  let out = "";
  for (const p of parts) { if (out && (out + p).length > max) break; out += p; }
  return out.trim().slice(0, max * 2);
}

export interface VideoLabels { intro: string; watch: string; mistake: string; avoid: string; end: string; result: string; tr?: (s: string) => string }

export function buildScenes(content: Partial<StudyContent>, tema: string, labels: VideoLabels): Scene[] {
  const scenes: Scene[] = [], tr = labels.tr ?? ((s: string) => s);
  const intro = firstSentences(content.objetivo?.conteudo || content.resumo?.conteudo || "", 170);
  scenes.push({ kind: "title", title: tema, text: intro, say: `${labels.intro} ${tema}. ${intro}` });

  const q = content.quadroNegro;
  const nodes = (Array.isArray(q?.esquema?.nos) ? q.esquema.nos : []).filter((n) => typeof n?.rotulo === "string" && n.rotulo.trim()).slice(0, 5)
    .map((n) => ({ rotulo: clean(n.rotulo), detalhe: clean(n.detalhe) || undefined }));
  if (nodes.length >= 2) nodes.forEach((n, i) => scenes.push({ kind: "scheme", nodes, shown: i + 1, say: `${n.rotulo}. ${n.detalhe ?? ""}` }));

  const { calc, explorer } = buildBoardLesson(content as StudyContent, tema);
  if (calc) {
    calc.steps.forEach((s, i) => scenes.push({ kind: "calc", calc, shown: i + 1, solved: false, say: `${i === 0 && calc.question ? `${calc.question} ` : ""}${s.note ? `${s.note.replace(/[.:]$/, "")}: ` : ""}${s.math}` }));
    if (calc.solution) scenes.push({ kind: "calc", calc, shown: calc.steps.length, solved: true, say: `${labels.result}: ${calc.solution.math}. ${calc.solution.note ?? ""}` });
  } else {
    const points = (q?.linhas?.length ? q.linhas.map((l) => ({ title: l.titulo ?? "", text: l.texto })) : (content.demonstracoes?.passos ?? []).map((p) => ({ title: p.titulo, text: p.conceito })))
      .filter((p) => typeof p.text === "string" && p.text.trim()).slice(0, 6);
    for (const p of points) {
      const lines = clean(p.text).split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 3);
      scenes.push({ kind: "point", title: clean(p.title), lines, say: `${clean(p.title)}. ${lines.join(". ")}` });
    }
  }
  if (explorer) scenes.push({ kind: "explorer", model: explorer.model, values: explorer.values, say: `${labels.watch} ${tr(explorer.model.title)}: ${tr(explorer.model.formula)}.` });

  const slip = content.errosComuns?.lista?.[0];
  if (slip?.erro && slip.comoEvitar) {
    const wrong = firstSentences(slip.erro, 140), right = firstSentences(slip.comoEvitar, 160);
    scenes.push({ kind: "mistake", wrong, right, say: `${labels.mistake}: ${wrong} ${labels.avoid}: ${right}` });
  }
  const end = firstSentences(q?.conclusao || content.resumo?.conteudo || "", 200);
  scenes.push({ kind: "end", text: end, say: `${end} ${labels.end}` });
  return scenes;
}

/** Tempo da cena quando não há voz (ou como limite de segurança quando há). */
export const sceneSeconds = (s: Scene) => Math.max(3, s.say.split(/\s+/).filter(Boolean).length / 2.3 + 1.2);

/** Limite aceito pela narração do servidor (ver supabase/functions/lesson-voice). */
const MAX_SPOKEN = 4300;
/** O que a voz lê em cada cena: contas por extenso e, numa aula comprida, só o começo de cada fala. */
export function spokenLines(scenes: Scene[], lang: string): string[] {
  const lines = scenes.map((s) => speakable(s.say, lang) || "…");
  if (lines.join("").length <= MAX_SPOKEN) return lines;
  const each = Math.floor(MAX_SPOKEN / lines.length);
  return lines.map((l) => (l.length <= each ? l : `${l.slice(0, each - 1).replace(/\s+\S*$/, "")}.`));
}
