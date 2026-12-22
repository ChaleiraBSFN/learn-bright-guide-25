// Filme da aula: lê o texto que chega aos poucos do servidor e o transforma em cenas.
import { parseQuiz, parseSay, type Scene } from "./lessonScene.ts";

/**
 * Separa o que já chegou: o roteiro e os desenhos completos. Enquanto o texto chega, uma cena sem
 * desenho fica sem `svg`; no fim (`done`), ela usa o desenho vizinho para a aula não parar.
 */
export function readFilm(text: string, done: boolean): Scene[] | null {
  const parts = text.split(/^@@/m), head = parts.find((p) => p.startsWith("ROTEIRO"));
  if (!head || (parts.length < 3 && !done)) return null;
  let list: Record<string, unknown>[];
  try { list = JSON.parse(head.slice(7).replace(/```(?:json)?/g, "").trim()).cenas; } catch { return null; }
  if (!Array.isArray(list)) return null;
  const drawn = new Map<number, string>();
  for (const p of parts) {
    const m = /^CENA\s+(\d+)[^\n]*\n([\s\S]*)$/.exec(p), end = m ? m[2].lastIndexOf("</svg>") : -1;
    if (m && end > 0) drawn.set(Number(m[1]) - 1, m[2].slice(Math.max(0, m[2].indexOf("<svg")), end + 6));
  }
  if (done && !drawn.size) return null;
  const near = (i: number) => [...drawn.keys()].sort((a, b) => Math.abs(a - i) - Math.abs(b - i))[0];
  const scenes = list.slice(0, 9).flatMap((raw, i): Scene[] => {
    const svg = drawn.get(i) ?? (done || raw?.tipo === "pergunta" ? drawn.get(near(i)) : undefined);
    if (raw?.tipo === "pergunta") { const quiz = parseQuiz(raw); return quiz ? [{ ...quiz, svg }] : []; }
    const { say, cues } = parseSay(raw?.fala);
    return say ? [{ kind: "film", svg, say, cues }] : [];
  });
  return scenes.filter((s) => s.kind === "film").length >= 3 ? scenes : null;
}
