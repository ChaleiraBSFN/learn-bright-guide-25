// Modelos interativos da lousa ("Explore você mesmo"). A IA só escolhe o modelo e os valores
// iniciais; toda conta é feita aqui, então o desenho e o resultado sempre batem.

export type ExplorerId =
  | "pitagoras" | "quadratica" | "afim" | "exponencial" | "logaritmo" | "porcentagem" | "fracao"
  | "retangulo" | "triangulo" | "circulo" | "velocidade" | "segunda_lei" | "ohm" | "seno" | "regra_de_tres";

export interface ExplorerParam { key: string; label: string; min: number; max: number; step: number; start: number; unit?: string }
export interface ExplorerModel {
  id: ExplorerId;
  title: string;
  hint: string;
  formula: string;
  params: ExplorerParam[];
  /** Resultados com os valores substituídos, prontos para mostrar. */
  results: (v: Record<string, number>) => string[];
  /** Reconhece o assunto em materiais antigos, que não trazem o modelo. */
  match: RegExp;
}

export const fmt = (n: number, digits = 2) => {
  const r = Number(n.toFixed(digits));
  return String(Object.is(r, -0) ? 0 : r).replace("-", "−").replace(".", ",");
};
const eq = (n: number, digits = 2) => `${Math.abs(n - Number(n.toFixed(digits))) < 1e-9 ? "=" : "≈"} ${fmt(n, digits)}`;
const signed = (n: number, tail: string) => (n === 0 ? "" : ` ${n < 0 ? "−" : "+"} ${Math.abs(n) === 1 && tail ? "" : fmt(Math.abs(n))}${tail}`);
const SUPER = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
export const sup = (n: number) => fmt(n).replace(/[\d−]/g, (c) => (c === "−" ? "⁻" : SUPER[Number(c)]));
export const sub = (n: number) => String(n).replace(/\d/g, (c) => "₀₁₂₃₄₅₆₇₈₉"[Number(c)]);
const paren = (n: number) => (n < 0 ? `(${fmt(n)})` : fmt(n));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const EXPLORERS: ExplorerModel[] = [
  {
    id: "pitagoras", title: "Teorema de Pitágoras", hint: "Arraste os catetos e veja a hipotenusa mudar.", formula: "a² + b² = c²",
    params: [{ key: "a", label: "a", min: 1, max: 20, step: 0.5, start: 3 }, { key: "b", label: "b", min: 1, max: 20, step: 0.5, start: 4 }],
    results: ({ a, b }) => [`c² = ${fmt(a)}² + ${fmt(b)}² = ${fmt(a * a + b * b)}`, `c = √(${fmt(a * a + b * b)}) ${eq(Math.hypot(a, b))}`],
    match: /pit[aá]goras|hipotenusa|cateto/i,
  },
  {
    id: "quadratica", title: "Função do 2º grau", hint: "Mude a, b e c e veja a parábola se mexer.", formula: "y = ax² + bx + c",
    params: [{ key: "a", label: "a", min: -3, max: 3, step: 0.5, start: 1 }, { key: "b", label: "b", min: -8, max: 8, step: 1, start: -5 }, { key: "c", label: "c", min: -8, max: 8, step: 1, start: 6 }],
    results: ({ a, b, c }) => {
      if (a === 0) return ["a = 0: a curva vira uma reta"];
      const d = b * b - 4 * a * c;
      const delta = `Δ = ${paren(b)}² − 4 × ${paren(a)} × ${paren(c)} = ${fmt(d)}`;
      if (d < 0) return [delta, "Δ < 0: não toca o eixo x"];
      const r = [(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)];
      return d === 0 ? [delta, `x ${eq(r[0])}`] : [delta, `x₁ ${eq(r[0])}`, `x₂ ${eq(r[1])}`];
    },
    match: /(equa|fun)[cç](ão|ao|ões|oes).{0,14}(2.?\s*grau|segundo grau|quadr[aá]tica)|bhaskara|b[aá]skara|par[aá]bola/i,
  },
  {
    id: "afim", title: "Função do 1º grau", hint: "O a inclina a reta; o b sobe e desce.", formula: "y = ax + b",
    params: [{ key: "a", label: "a", min: -4, max: 4, step: 0.5, start: 2 }, { key: "b", label: "b", min: -6, max: 6, step: 1, start: 1 }],
    results: ({ a, b }) => [`y = ${fmt(a)}x${signed(b, "")}`, a === 0 ? "a = 0: reta horizontal" : `y = 0 → x ${eq(-b / a)}`],
    match: /(equa|fun)[cç](ão|ao|ões|oes).{0,14}(1.?\s*grau|primeiro grau|afim|linear)/i,
  },
  {
    id: "exponencial", title: "Função exponencial", hint: "Aumente a base e veja o crescimento disparar.", formula: "y = bˣ",
    params: [{ key: "b", label: "b", min: 0.5, max: 4, step: 0.5, start: 2 }, { key: "x", label: "x", min: -3, max: 5, step: 1, start: 3 }],
    results: ({ b, x }) => [`y = ${b % 1 ? `(${fmt(b)})` : fmt(b)}${sup(x)} ${eq(b ** x)}`],
    match: /exponencia(l|is)|potencia[cç][aã]o|pot[eê]ncias?\b/i,
  },
  {
    id: "logaritmo", title: "Logaritmo", hint: "O logaritmo pergunta: a base elevada a quanto dá esse número?", formula: "logₙ(a) = x → nˣ = a",
    params: [{ key: "n", label: "base n", min: 2, max: 10, step: 1, start: 2 }, { key: "x", label: "x", min: 0, max: 5, step: 1, start: 3 }],
    results: ({ n, x }) => [`${fmt(n)}${sup(x)} = ${fmt(n ** x)}`, `log${sub(n)}(${fmt(n ** x)}) = ${fmt(x)}`],
    match: /log[aá]?r[ií]tm/i,
  },
  {
    id: "porcentagem", title: "Porcentagem", hint: "Mude a porcentagem e o total.", formula: "parte = (p)/(100) × total",
    params: [{ key: "p", label: "p", min: 0, max: 100, step: 5, start: 25, unit: "%" }, { key: "t", label: "total", min: 10, max: 500, step: 10, start: 200 }],
    results: ({ p, t }) => [`(${fmt(p)})/(100) × ${fmt(t)} ${eq((p * t) / 100)}`],
    match: /porcentage|percentua|desconto/i,
  },
  {
    id: "fracao", title: "Frações", hint: "Mude em quantas partes dividir e quantas pintar.", formula: "(partes pintadas)/(total de partes)",
    params: [{ key: "n", label: "pintadas", min: 1, max: 12, step: 1, start: 3 }, { key: "d", label: "partes", min: 1, max: 12, step: 1, start: 4 }],
    results: ({ n, d }) => {
      const g = gcd(n, d);
      return [...(g > 1 ? [`(${n})/(${d}) = (${n / g})/(${d / g})`] : []), `(${n})/(${d}) ${eq(n / d)}`, `(${n})/(${d}) ${eq((n / d) * 100, 1)}%`];
    },
    match: /fra[cç][aãoõ]/i,
  },
  {
    id: "retangulo", title: "Área do retângulo", hint: "Mude a base e a altura.", formula: "A = b × h",
    params: [{ key: "b", label: "base", min: 1, max: 12, step: 1, start: 6 }, { key: "h", label: "altura", min: 1, max: 8, step: 1, start: 4 }],
    results: ({ b, h }) => [`A = ${fmt(b)} × ${fmt(h)} = ${fmt(b * h)}`, `P = 2 × (${fmt(b)} + ${fmt(h)}) = ${fmt(2 * (b + h))}`],
    match: /ret[aâ]ngulo|per[ií]metro|[aá]rea d[eo] (figuras|quadrado)/i,
  },
  {
    id: "triangulo", title: "Área do triângulo", hint: "O triângulo é metade do retângulo de mesma base e altura.", formula: "A = (b × h)/(2)",
    params: [{ key: "b", label: "base", min: 1, max: 12, step: 1, start: 8 }, { key: "h", label: "altura", min: 1, max: 8, step: 1, start: 5 }],
    results: ({ b, h }) => [`A = (${fmt(b)} × ${fmt(h)})/(2) = ${fmt((b * h) / 2)}`],
    match: /tri[aâ]ngulo/i,
  },
  {
    id: "circulo", title: "Círculo", hint: "Aumente o raio: a área cresce bem mais rápido.", formula: "A = π × r²",
    params: [{ key: "r", label: "raio", min: 1, max: 10, step: 0.5, start: 4 }],
    results: ({ r }) => [`A = π × ${fmt(r)}² ≈ ${fmt(Math.PI * r * r)}`, `C = 2 × π × ${fmt(r)} ≈ ${fmt(2 * Math.PI * r)}`],
    match: /c[ií]rculo|circunfer[eê]ncia/i,
  },
  {
    id: "velocidade", title: "Velocidade média", hint: "Mude a velocidade e o tempo e veja a distância.", formula: "v = (d)/(t)",
    params: [{ key: "v", label: "v", min: 5, max: 120, step: 5, start: 60, unit: "km/h" }, { key: "t", label: "t", min: 0.5, max: 5, step: 0.5, start: 2, unit: "h" }],
    results: ({ v, t }) => [`d = v × t = ${fmt(v)} × ${fmt(t)} = ${fmt(v * t)} km`],
    match: /velocidade m[eé]dia|movimento uniforme|cinem[aá]tica|\bMRU\b/i,
  },
  {
    id: "segunda_lei", title: "Segunda lei de Newton", hint: "Mais massa ou mais aceleração pedem mais força.", formula: "F = m × a",
    params: [{ key: "m", label: "m", min: 1, max: 20, step: 1, start: 5, unit: "kg" }, { key: "a", label: "a", min: 0, max: 10, step: 0.5, start: 2, unit: "m/s²" }],
    results: ({ m, a }) => [`F = ${fmt(m)} × ${fmt(a)} = ${fmt(m * a)} N`],
    match: /newton|din[aâ]mica\b|for[cç]a resultante/i,
  },
  {
    id: "ohm", title: "Lei de Ohm", hint: "Aumente a resistência e veja a corrente cair.", formula: "V = R × i",
    params: [{ key: "V", label: "V", min: 1, max: 24, step: 1, start: 12, unit: "V" }, { key: "R", label: "R", min: 1, max: 20, step: 1, start: 4, unit: "Ω" }],
    results: ({ V, R }) => [`i = (V)/(R) = (${fmt(V)})/(${fmt(R)}) ${eq(V / R)} A`],
    match: /\bohm\b|circuito|corrente el[eé]trica|resist[eê]ncia el[eé]trica/i,
  },
  {
    id: "seno", title: "Seno e cosseno", hint: "Gire o ângulo e acompanhe as duas medidas.", formula: "sen²(θ) + cos²(θ) = 1",
    params: [{ key: "g", label: "θ", min: 0, max: 360, step: 15, start: 30, unit: "°" }],
    results: ({ g }) => [`sen(${fmt(g)}°) ${eq(Math.sin((g * Math.PI) / 180))}`, `cos(${fmt(g)}°) ${eq(Math.cos((g * Math.PI) / 180))}`],
    match: /trigonom|\bseno\b|cosseno|ciclo trigonom/i,
  },
  {
    id: "regra_de_tres", title: "Regra de três", hint: "Se a vale b, quanto vale c na mesma proporção?", formula: "(a)/(b) = (c)/(x)",
    params: [{ key: "a", label: "a", min: 1, max: 20, step: 1, start: 2 }, { key: "b", label: "b", min: 1, max: 50, step: 1, start: 10 }, { key: "c", label: "c", min: 1, max: 20, step: 1, start: 5 }],
    results: ({ a, b, c }) => [`x = (${fmt(b)} × ${fmt(c)})/(${fmt(a)}) ${eq((b * c) / a)}`],
    match: /regra de tr[eê]s|propor[cç]|grandezas/i,
  },
];

export const explorerById = (id: unknown) => EXPLORERS.find((m) => m.id === id) ?? null;
/** Ordem importa: "triângulo retângulo" é Pitágoras, não área do retângulo. */
export function detectExplorer(topic: string): ExplorerModel | null {
  if (/tri[aâ]ngulo ret[aâ]ngulo/i.test(topic) && !/trigonom|seno/i.test(topic)) return explorerById("pitagoras");
  return EXPLORERS.find((m) => m.match.test(topic)) ?? null;
}

const clamp = (v: number, p: ExplorerParam) => Math.min(p.max, Math.max(p.min, Math.round((v - p.min) / p.step) * p.step + p.min));
/** Valores iniciais: os da lição quando cabem no modelo; se algum não cabe, o exemplo padrão inteiro. */
export function startValues(model: ExplorerModel, raw?: unknown): Record<string, number> {
  const given = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const read = (p: ExplorerParam) => {
    const n = typeof given[p.key] === "string" ? Number((given[p.key] as string).replace(",", ".")) : given[p.key];
    return typeof n === "number" && Number.isFinite(n) ? n : null;
  };
  const fits = model.params.every((p) => { const n = read(p); return n === null || (n >= p.min && n <= p.max); });
  return Object.fromEntries(model.params.map((p) => { const n = fits ? read(p) : null; return [p.key, n === null ? p.start : clamp(n, p)]; }));
}
