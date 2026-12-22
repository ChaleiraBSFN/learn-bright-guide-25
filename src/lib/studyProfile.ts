// Perfil de estudos: ano escolar e preferências de interface e de explicação.
// Só adapta a experiência (o que aparece na home e como a IA explica): nunca
// libera planos, créditos ou permissões, e nenhuma ferramenta fica bloqueada.

export type GradeId =
  | "ef1" | "ef2" | "ef3" | "ef4" | "ef5"
  | "ef6" | "ef7" | "ef8" | "ef9"
  | "em1" | "em2" | "em3"
  | "enem" | "vestibular" | "concursos" | "outros";

export type Complexity = "auto" | "simple" | "balanced" | "complete";
export type Explanation = "adaptive" | "basic" | "intermediate" | "advanced";
export type Detail = "short" | "normal" | "detailed";

export interface StudyProfile {
  grade: GradeId | null;
  complexity: Complexity;
  explanation: Explanation;
  detail: Detail;
  /** Já respondeu a pergunta do ano escolar. */
  answered: boolean;
}

export const GRADE_GROUPS: { title: string; grades: { id: GradeId; label: string }[] }[] = [
  {
    title: "Ensino Fundamental I",
    grades: [
      { id: "ef1", label: "1º ano" }, { id: "ef2", label: "2º ano" }, { id: "ef3", label: "3º ano" },
      { id: "ef4", label: "4º ano" }, { id: "ef5", label: "5º ano" },
    ],
  },
  {
    title: "Ensino Fundamental II",
    grades: [{ id: "ef6", label: "6º ano" }, { id: "ef7", label: "7º ano" }, { id: "ef8", label: "8º ano" }, { id: "ef9", label: "9º ano" }],
  },
  {
    title: "Ensino Médio",
    grades: [{ id: "em1", label: "1ª série" }, { id: "em2", label: "2ª série" }, { id: "em3", label: "3ª série" }],
  },
  {
    title: "Outras modalidades",
    grades: [
      { id: "enem", label: "Preparação para o ENEM" }, { id: "vestibular", label: "Vestibulares" },
      { id: "concursos", label: "Concursos" }, { id: "outros", label: "Outros estudos" },
    ],
  },
];

/** Ferramentas da tela inicial guiada: poucas até o 5º ano, mais do 6º ao 9º. Dali em diante vale a tela completa. */
export type HomeTool = "study" | "exercises" | "plan" | "ask" | "history" | "progress";
export const HOME_TOOLS: Record<"simple" | "balanced", HomeTool[]> = {
  simple: ["study", "exercises", "ask", "progress"],
  balanced: ["study", "exercises", "plan", "ask", "history", "progress"],
};

const GRADE_IDS = new Set<string>(GRADE_GROUPS.flatMap((g) => g.grades.map((x) => x.id)));
const COMPLEXITIES = new Set<string>(["auto", "simple", "balanced", "complete"]);
const EXPLANATIONS = new Set<string>(["adaptive", "basic", "intermediate", "advanced"]);
const DETAILS = new Set<string>(["short", "normal", "detailed"]);

export const DEFAULT_STUDY_PROFILE: StudyProfile = {
  grade: null, complexity: "auto", explanation: "adaptive", detail: "normal", answered: false,
};

export function gradeLabel(grade: GradeId | null): string {
  for (const g of GRADE_GROUPS) {
    const found = g.grades.find((x) => x.id === grade);
    if (found) return g.title === "Outras modalidades" ? found.label : `${found.label} · ${g.title}`;
  }
  return "";
}

/** Só o ano, sem a etapa: cabe na barra do topo. */
export function gradeShortLabel(grade: GradeId | null): string {
  if (grade === "enem") return "ENEM";
  return gradeLabel(grade).split(" · ")[0];
}

/** Lê o que veio do armazenamento, descartando campos inválidos. */
export function parseStudyProfile(raw: unknown): StudyProfile {
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_STUDY_PROFILE };
  const r = raw as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, set: Set<string>, fallback: T): T =>
    typeof v === "string" && set.has(v) ? (v as T) : fallback;
  const grade = typeof r.grade === "string" && GRADE_IDS.has(r.grade) ? (r.grade as GradeId) : null;
  return {
    grade,
    complexity: pick(r.complexity, COMPLEXITIES, DEFAULT_STUDY_PROFILE.complexity),
    explanation: pick(r.explanation, EXPLANATIONS, DEFAULT_STUDY_PROFILE.explanation),
    detail: pick(r.detail, DETAILS, DEFAULT_STUDY_PROFILE.detail),
    // O ano é obrigatório: quem pulou a pergunta (quando dava) volta a ser perguntado.
    answered: r.answered === true && grade !== null,
  };
}

/** Interface que vale de fato: a escolha manual, ou a sugerida pelo ano no modo automático. */
export function resolveComplexity(p: StudyProfile): Exclude<Complexity, "auto"> {
  if (p.complexity !== "auto") return p.complexity;
  if (!p.grade) return "complete";
  if (/^ef[1-5]$/.test(p.grade)) return "simple";
  if (/^ef[6-9]$/.test(p.grade)) return "balanced";
  return "complete";
}

/** Nível do formulário de estudo/exercícios sugerido pelo ano (vazio = o aluno escolhe). */
export function levelForGrade(grade: GradeId | null): string {
  if (!grade) return "";
  if (/^ef[1-5]$/.test(grade)) return "fundamental1";
  if (/^(ef[6-9]|em[1-3]|enem)$/.test(grade)) return "fundamental2";
  if (grade === "vestibular") return "vestibular";
  if (grade === "concursos") return "medio";
  return "";
}

/** O que vai para a IA: só códigos fixos, que o servidor confere de novo. */
export function aiProfilePayload(p: StudyProfile): { serie: GradeId; explicacao: Explanation; detalhe: Detail } | null {
  if (!p.grade) return null;
  return { serie: p.grade, explicacao: p.explanation, detalhe: p.detail };
}
