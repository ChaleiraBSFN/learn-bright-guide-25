// Roteiro da videoaula. O normal é o filme desenhado pela IA (lessonFilm.ts); este aqui monta uma aula
// simples na lousa com o material que o aluno já tem, para ela nunca faltar. Nada é inventado.
import type { StudyContent } from "@/types/study";
import { buildBoardLesson } from "./boardLesson.ts";
import { readableBoardMath } from "./boardMath.ts";
import { caption, type Scene } from "./lessonScene.ts";
import { speakable } from "./speech.ts";

const clean = (s?: string) => readableBoardMath((s ?? "").replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")).replace(/^\s*[•\-–]\s*/gm, "").replace(/[ \t]+/g, " ").trim();
/** Primeiras frases até o limite, sem cortar no meio. */
export function firstSentences(text: string, max: number): string {
  const parts = clean(text).replace(/\n+/g, " ").match(/[^.!?]+[.!?]*(\s|$)/g) ?? [];
  let out = "";
  for (const p of parts) { if (out && (out + p).length > max) break; out += p; }
  return out.trim().slice(0, max * 2);
}

export interface VideoLabels { watch: string; mistake: string; avoid: string; end: string }
const spread = (n: number) => Array.from({ length: n }, (_, i) => (i / n) * 0.8);

/** Modelo interativo do tema se mexendo sozinho. */
function modelScene(content: Partial<StudyContent>, tema: string, say: string): Scene | null {
  const { explorer } = buildBoardLesson(content as StudyContent, tema);
  return explorer ? { kind: "model", model: explorer.model, values: explorer.values, say, cues: [] } : null;
}

const board = (title: string, lines: string[], say: string): Scene => ({ kind: "board", title, lines, say, cues: spread(lines.length) });

export function buildScenes(content: Partial<StudyContent>, tema: string, labels: VideoLabels): Scene[] {
  const intro = firstSentences(content.objetivo?.conteudo || content.resumo?.conteudo || "", 170);
  const scenes: Scene[] = [board(tema, intro ? [intro] : [], `${tema}. ${intro}`.trim())];

  const q = content.quadroNegro;
  const nodes = (Array.isArray(q?.esquema?.nos) ? q.esquema.nos : []).filter((n) => typeof n?.rotulo === "string" && n.rotulo.trim()).slice(0, 5);
  if (nodes.length >= 2) scenes.push(board("", nodes.map((n) => clean(n.rotulo)), nodes.map((n) => `${clean(n.rotulo).replace(/[.:]$/, "")}${n.detalhe ? `: ${clean(n.detalhe).replace(/[.]$/, "")}` : ""}.`).join(" ")));

  const { calc } = buildBoardLesson(content as StudyContent, tema);
  if (calc) {
    const steps = [...calc.steps.map((s) => ({ math: s.math, note: s.note || undefined })), ...(calc.solution ? [{ math: calc.solution.math, note: calc.solution.note }] : [])];
    for (let i = 0; i < steps.length; i += 3) {
      const part = steps.slice(i, i + 3);
      scenes.push({ kind: "calc", steps: part, say: `${i ? "" : calc.question ?? ""} ${part.map((s) => `${s.note ? `${s.note.replace(/[.:]$/, "")}: ` : ""}${s.math}.`).join(" ")}`.trim(), cues: spread(part.length) });
    }
  } else {
    const points = (q?.linhas?.length ? q.linhas.map((l) => ({ title: l.titulo ?? "", text: l.texto })) : (content.demonstracoes?.passos ?? []).map((p) => ({ title: p.titulo, text: p.conceito })))
      .filter((p) => typeof p.text === "string" && p.text.trim()).slice(0, 6);
    for (const p of points) scenes.push(board(clean(p.title), [firstSentences(p.text, 100)], `${clean(p.title)}. ${firstSentences(p.text, 220)}`));
  }
  const model = modelScene(content, tema, labels.watch);
  if (model) scenes.push(model);

  const slip = content.errosComuns?.lista?.[0];
  if (slip?.erro && slip.comoEvitar) {
    const wrong = firstSentences(slip.erro, 140), right = `${labels.avoid}: ${firstSentences(slip.comoEvitar, 160)}`;
    scenes.push(board(labels.mistake, [wrong, right], `${labels.mistake}: ${wrong} ${right}`));
  }
  const close = firstSentences(q?.conclusao || content.resumo?.conteudo || "", 200);
  scenes.push(board(labels.end, close ? [close] : [], `${close} ${labels.end}`.trim()));
  return scenes;
}

/** O que a IA recebe para desenhar a aula: o essencial do material, sem os exercícios. */
export function lessonMaterial(content: Partial<StudyContent>): string {
  const q = content.quadroNegro, c = q?.conta;
  const steps = (content.demonstracoes?.passos ?? []).map((p) => [p?.titulo, p?.conceito, p?.exemplo].filter(Boolean).join(": "));
  return [
    content.objetivo?.conteudo, content.resumo?.conteudo,
    c && ["Conta resolvida:", c.enunciado, ...(c.passos ?? []).map((p) => `${p?.frase ?? ""} ${p?.conta ?? ""}`), c.solucao?.conta].filter(Boolean).join("\n"),
    (q?.linhas ?? []).map((l) => [l?.titulo, l?.texto].filter(Boolean).join(": ")).join("\n"),
    steps.join("\n"), (content.errosComuns?.lista ?? []).slice(0, 2).map((e) => `Erro comum: ${e?.erro}. ${e?.comoEvitar}`).join("\n"), q?.conclusao,
  ].filter((x): x is string => typeof x === "string" && x.trim().length > 0).join("\n\n").slice(0, 4900);
}

/** Tempo da cena quando não há voz (ou como limite de segurança quando há). */
export const sceneSeconds = (s: Scene) => Math.max(4, caption(s.say).split(/\s+/).filter(Boolean).length / 2.3 + 1.2);

/** Limite aceito pela narração do servidor (ver supabase/functions/lesson-voice). */
const MAX_SPOKEN = 4300;
/** O que a voz lê em cada cena: contas por extenso e, numa aula comprida, só o começo de cada fala. */
export function spokenLines(scenes: Scene[], lang: string): string[] {
  const lines = scenes.map((s) => s.say.split(/(<(?:short pause|breath)>)/).map((p, i) => (i % 2 ? p : speakable(p, lang))).filter(Boolean).join(" ") || "…");
  if (lines.join("").length <= MAX_SPOKEN) return lines;
  const each = Math.floor(MAX_SPOKEN / lines.length);
  return lines.map((l) => (l.length <= each ? l : `${l.slice(0, each - 1).replace(/<[^>]*$/, "").replace(/\s+\S*$/, "")}.`));
}
