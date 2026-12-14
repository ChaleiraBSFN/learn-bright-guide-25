// Ajusta o tamanho do que a IA devolveu ao pedido do aluno, sem recusar por pouco:
// um ou dois itens a menos ainda servem; o que passa do pedido é cortado.

export type Level = "basic" | "intermediate" | "advanced";

// Missão imersiva: capítulos pedidos, mínimo aceito e máximo mostrado por nível.
export const MISSION_LEVEL = {
  basic: { min: 4, max: 6, ask: "EXATAMENTE 5 capítulos (cenas), dificuldade BAIXA: situações simples do dia a dia, um conceito por capítulo, opções erradas claramente piores" },
  intermediate: { min: 6, max: 9, ask: "EXATAMENTE 8 capítulos (cenas), dificuldade MÉDIA: combine 2 ideias por capítulo e use números simples quando couber" },
  advanced: { min: 9, max: 14, ask: "EXATAMENTE 12 capítulos (cenas), dificuldade AVANÇADA: problemas de prova, cálculos e aplicação em contexto novo, distratores convincentes; o final é um desafio que junta tudo" },
} as const;

function fitList<T>(items: T[], min: number, max: number): T[] | null {
  if (!Array.isArray(items) || items.length < min) return null;
  return items.slice(0, max);
}

export function fitToolData(tool: string, data: unknown, count: number, level: Level): unknown | null {
  const d = data as Record<string, unknown>;
  const minCount = Math.ceil(count * 0.75);
  if (tool === "flashcards") {
    const cards = fitList(d.cards as unknown[], minCount, count);
    return cards ? { ...d, cards } : null;
  }
  if (tool === "quiz") {
    const questions = fitList(d.questions as unknown[], minCount, count);
    return questions ? { ...d, questions } : null;
  }
  if (tool === "mission") {
    const lim = MISSION_LEVEL[level];
    const scenes = fitList(d.scenes as unknown[], lim.min, lim.max);
    return scenes ? { ...d, scenes } : null;
  }
  return data;
}
