// Valida o material gerado pela IA antes de mostrar. A IA às vezes omite um campo ou manda outro tipo;
// aqui texto sempre vira texto, lista sempre vira lista e parte sem nada aproveitável sai do material.
import type { StudyContent } from "@/types/study";
import type { Exercise, ExerciseContent } from "@/types/exercises";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : null);
const text = (v: unknown): string =>
  typeof v === "string" ? v : typeof v === "number" ? String(v) : Array.isArray(v) ? v.map(text).filter(Boolean).join("\n") : "";
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.map(text).filter((s) => s.trim()) : []);

/** Mantém os itens que têm ao menos um dos campos principais; os campos pedidos viram sempre texto. */
function items(v: unknown, main: string[], fields: string[]): Obj[] {
  if (!Array.isArray(v)) return [];
  return v.map(obj).filter((o): o is Obj => !!o && main.some((k) => text(o[k]).trim()))
    .map((o) => ({ ...o, ...Object.fromEntries([...main, ...fields].map((k) => [k, text(o[k])])) }));
}

const block = (v: unknown) => {
  const o = obj(v) ?? { conteudo: v };
  const conteudo = text(o.conteudo);
  return conteudo.trim() ? { ...o, titulo: text(o.titulo), conteudo } : undefined;
};

function list(v: unknown, key: string, main: string[], fields: string[]) {
  const o = obj(v), out = items(o?.[key], main, fields);
  return o && out.length ? { ...o, titulo: text(o.titulo), [key]: out } : undefined;
}

export function normalizePlan(v: unknown): NonNullable<StudyContent["planoEstudo"]> | null {
  const plan = list(v, "blocos", ["periodo", "objetivo"], ["evidencia"]);
  if (!plan) return null;
  const blocos = (plan.blocos as Obj[]).map((b, i) => ({ ...b, numero: typeof b.numero === "number" ? b.numero : i + 1, tarefas: texts(b.tarefas) }));
  return { ...plan, blocos } as unknown as NonNullable<StudyContent["planoEstudo"]>;
}

export function normalizeStudyContent(raw: unknown): StudyContent | null {
  const c = obj(raw);
  if (!c) return null;

  const steps = list(c.demonstracoes, "passos", ["titulo", "conceito", "exemplo"], []);
  if (steps) steps.passos = (steps.passos as Obj[]).map((p, i) => ({ ...p, numero: i + 1 }));

  const map = list(c.mapaVisual, "ramos", ["nome"], ["icone", "cor"]) as Obj | undefined;
  if (map) {
    map.temaCentral = text(map.temaCentral);
    map.ramos = (map.ramos as Obj[]).map((r) => ({ ...r, subitens: texts(r.subitens) }));
  }

  const board = obj(c.quadroNegro);
  const src = obj(c.fontes);
  const photo = obj(c.analiseImagem);
  const parts: Obj = {
    objetivo: block(c.objetivo),
    resumo: block(c.resumo),
    demonstracoes: steps,
    quadroNegro: board ? { ...board, titulo: text(board.titulo), linhas: items(board.linhas, ["texto"], ["titulo"]), ...(board.conclusao === undefined ? {} : { conclusao: text(board.conclusao) }) } : undefined,
    exercicios: list(c.exercicios, "lista", ["pergunta"], ["nivel", "resposta", "explicacao"]),
    errosComuns: list(c.errosComuns, "lista", ["erro"], ["comoEvitar"]),
    mapaVisual: map,
    planoEstudo: normalizePlan(c.planoEstudo) ?? undefined,
    fontes: src ? { ...src, titulo: text(src.titulo), consultas: texts(src.consultas), sites: items(src.sites, ["nome"], ["descricao"]).map((s) => ({ ...s, ...(s.url === undefined ? {} : { url: text(s.url) }), ...(s.termoBusca === undefined ? {} : { termoBusca: text(s.termoBusca) }) })) } : undefined,
    videosRecomendados: list(c.videosRecomendados, "lista", ["titulo"], ["canal", "descricao", "termoBusca"]),
    imagensIlustrativas: list(c.imagensIlustrativas, "lista", ["descricao"], []),
    analiseImagem: photo ? {
      ...photo, titulo: text(photo.titulo), descricao: text(photo.descricao), conceitosExtraidos: texts(photo.conceitosExtraidos),
      exerciciosIdentificados: items(photo.exerciciosIdentificados, ["enunciado"], ["resolucao", "explicacao"]).map((e, i) => ({ ...e, numero: e.numero ?? i + 1 })),
    } : undefined,
  };
  const known = Object.keys(parts);
  if (!known.some((k) => parts[k])) return null;
  const extra = Object.fromEntries(Object.entries(c).filter(([k]) => !known.includes(k)));
  return { ...extra, ...Object.fromEntries(Object.entries(parts).filter(([, v]) => v)) } as unknown as StudyContent;
}

export function normalizeExercises(raw: unknown): ExerciseContent | null {
  const c = obj(raw);
  const exercicios = items(c?.exercicios, ["enunciado"], ["nivel", "explicacao"]).map((e, i) => {
    const alternativas = texts(e.alternativas);
    const base = { ...e, numero: i + 1 };
    return e.tipo !== "dissertativa" && alternativas.length >= 2
      ? { ...base, tipo: "objetiva", alternativas, resposta: text(e.resposta), respostaCompleta: text(e.respostaCompleta) || text(e.resposta) }
      : { ...base, tipo: "dissertativa", respostaEsperada: text(e.respostaEsperada) || text(e.respostaCompleta) || text(e.resposta), criterios: texts(e.criterios) };
  }) as unknown as Exercise[];
  return c && exercicios.length ? { ...c, titulo: text(c.titulo), descricao: text(c.descricao), resumoTema: text(c.resumoTema), exercicios } : null;
}
