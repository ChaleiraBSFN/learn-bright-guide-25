// Cenas da videoaula e a fala de cada uma, já conferidas. O texto da IA nunca é usado sem passar por aqui.
import type { ExplorerModel } from "./explorers.ts";

export type Scene = {
  /** Fala, já sem os marcadores. Pode ter <short pause>, que a legenda não mostra. */
  say: string;
  /** Em que fração da cena (0 a 1) cada coisa acontece. */
  cues: number[];
} & (
  /** Desenho animado programado pela IA; pode chegar depois da fala. */
  | { kind: "film"; svg?: string }
  | { kind: "quiz"; question: string; options: string[]; right: number; reveal: number; svg?: string }
  /** Aula simples, quando não há filme: título e frases escritas na lousa. */
  | { kind: "board"; title: string; lines: string[] }
  | { kind: "calc"; steps: { math: string; note?: string }[] }
  | { kind: "model"; model: ExplorerModel; values: Record<string, number> }
);

const text = (v: unknown, max: number): string => {
  if (typeof v !== "string" && typeof v !== "number") return "";
  const s = String(v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
};

const PAUSE = /<(?:short pause|breath)>/g;
/** Fala para a legenda e para medir o tempo, sem os respiros. */
export const caption = (say: string) => say.replace(PAUSE, " ").replace(/\s+/g, " ").trim();

/** Tira os marcadores [1], [2]… da fala e devolve em que ponto dela cada um estava. */
export function parseSay(raw: unknown): { say: string; cues: number[] } {
  const source = typeof raw === "string" ? raw.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "") : "";
  const found = new Map<number, number>();
  let say = "", last = 0;
  for (const m of source.matchAll(/\[\s*(\d+(?:\s*,\s*\d+)*)\s*\]/g)) {
    say += source.slice(last, m.index); last = m.index + m[0].length;
    for (const n of m[1].split(",").map(Number)) if (n >= 1 && n <= 6 && !found.has(n)) found.set(n, caption(say).length);
  }
  say = (say + source.slice(last)).replace(/<(?!(?:short pause|breath)>)[^>]*>?/g, " ").replace(/[[\]{}|*_#]/g, " ").replace(/\s+/g, " ").replace(/\s([.,;:!?])/g, "$1").trim();
  const total = caption(say).length || 1, count = Math.max(0, ...found.keys());
  // Acontece um instante antes da palavra; um número pulado divide a cena por igual.
  const cues = Array.from({ length: count }, (_, i) => { const at = found.get(i + 1); return at === undefined ? ((i + 1) / (count + 1)) * 0.8 : Math.max(0, Math.min(0.92, at / total - 0.015)); });
  return { say, cues };
}

/** Pergunta do fim da aula; null quando a resposta certa não está entre as opções. */
export function parseQuiz(raw: unknown): Extract<Scene, { kind: "quiz" }> | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const { say } = parseSay(r.fala), question = text(r.pergunta, 140);
  const given = (Array.isArray(r.opcoes) ? r.opcoes : []).slice(0, 4).map((o) => text(o, 90)).filter(Boolean);
  // A IA costuma pôr a certa em primeiro: a lista gira conforme a pergunta, sempre igual para a mesma aula.
  const turn = question.length % (given.length || 1), options = [...given.slice(turn), ...given.slice(0, turn)], right = options.indexOf(text(r.certa, 90));
  if (options.length < 2 || !question || !say || right < 0) return null;
  // A resposta só aparece depois da pausa (ou da última pergunta) da fala.
  const pause = say.search(PAUSE), ask = say.lastIndexOf("?", say.length * 0.75);
  const at = caption(say.slice(0, pause > 0 ? pause : ask > 0 ? ask + 1 : say.length * 0.6)).length / caption(say).length;
  return { kind: "quiz", question, options, right, reveal: Math.max(0.35, Math.min(0.85, at + 0.06)), say, cues: [] };
}

/** Frase da legenda que está sendo dita, pela fração da cena. */
export function captionAt(say: string, progress: number): string {
  const all = caption(say), parts = all.match(/[^.!?…]+[.!?…]*\s*/g) ?? [all];
  let seen = 0;
  for (const p of parts) { seen += p.length; if (seen / all.length > progress) return p.trim(); }
  return parts[parts.length - 1].trim();
}
