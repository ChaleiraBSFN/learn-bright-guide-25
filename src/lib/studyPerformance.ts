import type { Explanation } from "./studyProfile.ts";

/** Um resultado de lista de exercícios: porcentagem de acertos (0–100) e quando foi. */
export interface ScoreEntry { p: number; t: number }

const MAX_KEPT = 10;
const RECENT = 5;
const MIN_RESULTS = 3;

/** Junta um resultado novo à lista, guardando só os 10 mais recentes. */
export function pushScore(list: ScoreEntry[], correct: number, total: number, now = Date.now()): ScoreEntry[] {
  if (!(total > 0) || !(correct >= 0)) return list;
  const p = Math.round(Math.min(1, correct / total) * 100);
  return [...list, { p, t: now }].slice(-MAX_KEPT);
}

/**
 * Nível das explicações quando o aluno escolheu "Adaptativa": a média dos 5
 * últimos resultados decide. Com menos de 3 resultados, devolve null (a IA
 * segue só o ano escolar).
 */
export function adaptiveExplanation(list: ScoreEntry[]): Exclude<Explanation, "adaptive"> | null {
  if (list.length < MIN_RESULTS) return null;
  const recent = [...list].sort((a, b) => a.t - b.t).slice(-RECENT);
  const avg = recent.reduce((sum, s) => sum + s.p, 0) / recent.length;
  if (avg >= 80) return "advanced";
  if (avg <= 50) return "basic";
  return "intermediate";
}

// Guardado só neste navegador, separado por conta (ou "visitante").
const keyFor = (owner: string | null | undefined) => `lb_exercise_scores:${owner || "guest"}`;

export function readScores(owner: string | null | undefined): ScoreEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(keyFor(owner)) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((s) => s && typeof s.p === "number" && typeof s.t === "number" && s.p >= 0 && s.p <= 100)
      .slice(-MAX_KEPT);
  } catch {
    return [];
  }
}

export function recordScore(owner: string | null | undefined, correct: number, total: number) {
  const next = pushScore(readScores(owner), correct, total);
  try { localStorage.setItem(keyFor(owner), JSON.stringify(next)); } catch { /* modo privado */ }
}
