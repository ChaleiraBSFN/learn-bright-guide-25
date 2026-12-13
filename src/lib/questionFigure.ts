/**
 * Figura de uma pergunta (gráfico ou tabela) enviada pela IA como DADOS, nunca como imagem/HTML:
 * o site valida e desenha. Perguntas que citam "o gráfico" ou "a tabela" ficam interpretáveis.
 */
export type ChartFigure = {
  tipo: "linha" | "barras";
  titulo?: string;
  eixoX: string;
  eixoY: string;
  series: Array<{ nome?: string; pontos: Array<[number | string, number]> }>;
  /** pinta a área sob a 1ª série (ex.: impulso = área sob F × t) */
  sombrear?: boolean;
};
export type TableFigure = { tipo: "tabela"; titulo?: string; colunas: string[]; linhas: string[][] };
export type QuestionFigure = ChartFigure | TableFigure;

const str = (v: unknown, max = 60) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, max) : "");
const num = (v: unknown) => { const n = typeof v === "number" ? v : Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };

/** Aceita só o formato conhecido, com limites de tamanho; qualquer outra coisa vira null. */
export function sanitizeFigure(raw: unknown): QuestionFigure | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const titulo = str(f.titulo, 80) || undefined;
  if (f.tipo === "tabela") {
    const colunas = Array.isArray(f.colunas) ? f.colunas.slice(0, 6).map((c) => str(c, 40)) : [];
    const linhas = Array.isArray(f.linhas)
      ? f.linhas.slice(0, 10).filter(Array.isArray).map((l) => (l as unknown[]).slice(0, colunas.length).map((c) => str(c, 40)))
      : [];
    if (colunas.length < 2 || linhas.length < 1) return null;
    return { tipo: "tabela", titulo, colunas, linhas };
  }
  if (f.tipo !== "linha" && f.tipo !== "barras") return null;
  const series = (Array.isArray(f.series) ? f.series : []).slice(0, 3).map((s) => {
    const o = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
    const pontos = (Array.isArray(o.pontos) ? o.pontos : []).slice(0, 16).map((p) => {
      if (!Array.isArray(p) || p.length < 2) return null;
      const y = num(p[1]);
      if (y === null) return null;
      const xn = num(p[0]);
      return [f.tipo === "barras" ? str(p[0], 20) : xn, y] as [number | string, number];
    }).filter((p): p is [number | string, number] => !!p && (f.tipo === "barras" || typeof p[0] === "number"));
    return { nome: str(o.nome, 30) || undefined, pontos };
  }).filter((s) => s.pontos.length >= 2);
  if (!series.length) return null;
  return { tipo: f.tipo, titulo, eixoX: str(f.eixoX, 40) || "x", eixoY: str(f.eixoY, 40) || "y", series, sombrear: f.sombrear === true && f.tipo === "linha" };
}

/** Versão em texto, para o corretor saber o que o aluno viu. */
export function figureToText(f: QuestionFigure | null | undefined): string {
  if (!f) return "";
  if (f.tipo === "tabela") return `\n[Tabela${f.titulo ? ` "${f.titulo}"` : ""}: ${f.colunas.join(" | ")} ; ${f.linhas.map((l) => l.join(" | ")).join(" ; ")}]`;
  return `\n[Gráfico${f.titulo ? ` "${f.titulo}"` : ""} (${f.tipo}), eixo x: ${f.eixoX}, eixo y: ${f.eixoY}${f.sombrear ? ", área sob a curva destacada" : ""}: ${f.series
    .map((s) => `${s.nome ? `${s.nome} ` : ""}${s.pontos.map(([x, y]) => `(${x}; ${y})`).join(" ")}`)
    .join(" / ")}]`;
}
