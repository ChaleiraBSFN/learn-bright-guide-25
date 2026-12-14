// Estudo por foto na rotina: regras puras (sem React nem Supabase) para poder testar com node.

export interface PhotoQuestion {
  enunciado: string;
  dica: string;
}

export interface PhotoAnalysis {
  tema: string;
  materia: string;
  /** o que a foto mostra, em 1 frase */
  descricao: string;
  conceitos: string[];
  /** perguntas lidas da foto (ou criadas a partir dela quando a foto só tem teoria) */
  perguntas: PhotoQuestion[];
}

/** "replicar": responder as perguntas da foto; "novas": exercícios novos no mesmo estilo. */
export type PhotoMode = "replicar" | "novas";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Pergunta nº `numero` (1, 2, ...) quando ela vem direto da foto; null quando deve ser gerada. */
export function photoQuestionFor(mode: PhotoMode, perguntas: PhotoQuestion[], numero: number): PhotoQuestion | null {
  if (mode !== "replicar") return null;
  return perguntas[numero - 1] ?? null;
}

/** Perguntas da foto que servem de modelo para a IA criar exercícios parecidos. */
export function photoReferences(perguntas: PhotoQuestion[]): string[] {
  return perguntas.slice(0, 8).map((p) => p.enunciado.trim().slice(0, 300));
}

/** Confere e limita a resposta da IA antes de mostrar; null se não deu para entender a foto. */
export function normalizeAnalysis(raw: unknown): PhotoAnalysis | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const tema = text(r.tema, 120);
  if (!tema) return null;
  const conceitos = (Array.isArray(r.conceitos) ? r.conceitos : [])
    .map((c) => text(c, 60))
    .filter(Boolean)
    .slice(0, 6);
  const perguntas = (Array.isArray(r.perguntas) ? r.perguntas : [])
    .map((p) => (p && typeof p === "object" ? (p as Record<string, unknown>) : null))
    .filter((p): p is Record<string, unknown> => !!p)
    // a lista já é numerada na tela; tira o "1)" ou "12." que veio da foto
    .map((p) => ({ enunciado: text(p.enunciado, 600).replace(/^\d{1,3}\s*[).:-]\s*/, ""), dica: text(p.dica, 200) }))
    .filter((p) => p.enunciado)
    .slice(0, 12);
  return { tema, materia: text(r.materia, 60), descricao: text(r.descricao, 300), conceitos, perguntas };
}

/** Novo tamanho para a foto caber em `max` px no lado maior (fotos menores ficam como estão). */
export function fitImageSize(w: number, h: number, max: number): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}
