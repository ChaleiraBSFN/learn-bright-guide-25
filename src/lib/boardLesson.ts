// Monta a lousa: conta em passos curtos + solução + modelo interativo.
// Usa o que a IA mandou estruturado; em materiais antigos, tira as contas do texto.
import type { StudyContent } from "@/types/study";
import { extractEquations } from "./mathText.ts";
import { detectExplorer, explorerById, startValues, type ExplorerModel } from "./explorers.ts";

export interface CalcStep { note: string; math: string; focus?: string }
export interface Calc { title: string; question?: string; steps: CalcStep[]; solution?: { math: string; note?: string } }
export interface BoardLesson { calc: Calc | null; explorer: { model: ExplorerModel; values: Record<string, number> } | null }

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const obj = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

export function sanitizeCalc(raw: unknown): Calc | null {
  const c = obj(raw);
  if (!c || !Array.isArray(c.passos)) return null;
  const steps = c.passos.slice(0, 8).map((p) => {
    const o = obj(p);
    const math = str(o?.conta, 120), focus = str(o?.foco, 40);
    // Destacar a conta inteira não destaca nada.
    return { note: str(o?.frase, 110), math, focus: focus && focus !== math ? focus : undefined };
  }).filter((s) => s.math);
  if (steps.length < 2) return null;
  const sol = obj(c.solucao), math = str(sol?.conta, 120);
  return { title: str(c.titulo, 80), question: str(c.enunciado, 240) || undefined, steps, solution: math ? { math, note: str(sol?.frase, 110) || undefined } : undefined };
}

type Line = { titulo?: string; texto: string };

/** Materiais salvos antes: uma conta por passo, com o título do passo como frase curta. */
export function calcFromLines(lines: Line[]): Calc | null {
  const steps = lines.flatMap((l) => extractEquations(l.texto).slice(0, 4).map((math, i) => ({ note: i === 0 ? str(l.titulo, 110) : "", math })));
  if (steps.length < 2) return null;
  const last = steps[steps.length - 1];
  return { title: "", steps: steps.slice(0, -1).slice(0, 8), solution: { math: last.math, note: last.note || undefined } };
}

export function buildBoardLesson(content: Pick<StudyContent, "quadroNegro"> & Partial<StudyContent>, tema: string): BoardLesson {
  const q = content.quadroNegro;
  const lines = Array.isArray(q?.linhas) && q.linhas.length ? q.linhas.filter((l) => typeof l?.texto === "string")
    : (content.demonstracoes?.passos ?? []).map((p) => ({ titulo: p.titulo, texto: p.exemplo || "" }));
  const calc = sanitizeCalc(q?.conta) ?? calcFromLines(lines);
  const asked = obj(q?.explorador);
  const model = explorerById(asked?.modelo) ?? detectExplorer(`${tema} ${q?.titulo ?? ""}`);
  return { calc, explorer: model ? { model, values: startValues(model, asked?.valores) } : null };
}
