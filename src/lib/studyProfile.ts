// Perfil de estudos: ano escolar e preferências de interface e de explicação.
// Só adapta a experiência (o que aparece na home e como a IA explica): nunca
// libera planos, créditos ou permissões, e nenhuma ferramenta fica bloqueada.

import { parseSchool, type School } from "./schools.ts";

export type GradeId =
  | "ef1" | "ef2" | "ef3" | "ef4" | "ef5"
  | "ef6" | "ef7" | "ef8" | "ef9"
  | "em1" | "em2" | "em3"
  | "enem" | "vestibular" | "concursos" | "outros";

export type Complexity = "auto" | "simple" | "balanced" | "complete";
export type Explanation = "adaptive" | "basic" | "intermediate" | "advanced";
export type Detail = "short" | "normal" | "detailed";

export type Goal = "grades" | "exam" | "enem" | "recover" | "learn";
export type LearnStyle = "visual" | "practice" | "video" | "reading" | "chat";
export type LessonVoice = "f" | "m";
export type SubjectId = "math" | "portuguese" | "science" | "biology" | "physics" | "chemistry" | "history" | "geography" | "english" | "writing";

export interface StudyProfile {
  grade: GradeId | null;
  complexity: Complexity;
  explanation: Explanation;
  detail: Detail;
  /** Já respondeu a pergunta do ano escolar. */
  answered: boolean;
  /** Respostas do começo guiado; todas opcionais. */
  goal: Goal | null;
  style: LearnStyle | null;
  hard: SubjectId[];
  /** Escola informada pelo aluno: só ele vê, e ela nunca vai para a IA. */
  school: School | null;
  /** Voz da narração das videoaulas. */
  voice: LessonVoice | null;
  /** Terminou (ou pulou) o começo guiado inteiro. */
  onboarded: boolean;
}

export const GOALS: { id: Goal; label: string; hint: string }[] = [
  { id: "grades", label: "Melhorar minhas notas", hint: "Entender melhor o que vejo na aula." },
  { id: "exam", label: "Me preparar para uma prova", hint: "Tenho uma data chegando." },
  { id: "enem", label: "Passar no ENEM ou vestibular", hint: "Estudar com foco no que cai." },
  { id: "recover", label: "Recuperar matéria atrasada", hint: "Voltar ao começo e alcançar a turma." },
  { id: "learn", label: "Aprender por curiosidade", hint: "Sem pressa e sem prova." },
];
export const STYLES: { id: LearnStyle; label: string; hint: string }[] = [
  { id: "visual", label: "Vendo na lousa", hint: "Desenhos, contas e esquemas." },
  { id: "practice", label: "Fazendo exercícios", hint: "Treinar e ver a correção." },
  { id: "video", label: "Assistindo a vídeos", hint: "Aulas curtas com narração." },
  { id: "reading", label: "Lendo resumos", hint: "O essencial, direto ao ponto." },
  { id: "chat", label: "Conversando", hint: "Perguntar até entender." },
];
export const SUBJECTS: { id: SubjectId; label: string; topics: string[] }[] = [
  { id: "math", label: "Matemática", topics: ["Porcentagem", "Equação do 2º grau"] },
  { id: "portuguese", label: "Português", topics: ["Uso da crase", "Figuras de linguagem"] },
  { id: "science", label: "Ciências", topics: ["Ciclo da água", "Sistema solar"] },
  { id: "biology", label: "Biologia", topics: ["Fotossíntese", "Divisão celular"] },
  { id: "physics", label: "Física", topics: ["Leis de Newton", "Velocidade média"] },
  { id: "chemistry", label: "Química", topics: ["Tabela periódica", "Ligações químicas"] },
  { id: "history", label: "História", topics: ["Revolução Francesa", "Brasil Colônia"] },
  { id: "geography", label: "Geografia", topics: ["Biomas brasileiros", "Globalização"] },
  { id: "english", label: "Inglês", topics: ["Present Perfect", "Verbos irregulares em inglês"] },
  { id: "writing", label: "Redação", topics: ["Texto dissertativo-argumentativo", "Conectivos"] },
];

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
export type HomeTool = "study" | "exercises" | "plan" | "exams" | "ask" | "history" | "trail" | "progress";
export const HOME_TOOLS: Record<"simple" | "balanced", HomeTool[]> = {
  simple: ["study", "exercises", "ask", "progress"],
  balanced: ["study", "exercises", "plan", "exams", "ask", "history", "trail", "progress"],
};

const GRADE_IDS = new Set<string>(GRADE_GROUPS.flatMap((g) => g.grades.map((x) => x.id)));
const COMPLEXITIES = new Set<string>(["auto", "simple", "balanced", "complete"]);
const EXPLANATIONS = new Set<string>(["adaptive", "basic", "intermediate", "advanced"]);
const DETAILS = new Set<string>(["short", "normal", "detailed"]);
const GOAL_IDS = new Set<string>(GOALS.map((g) => g.id));
const STYLE_IDS = new Set<string>(STYLES.map((s) => s.id));
const SUBJECT_IDS = new Set<string>(SUBJECTS.map((s) => s.id));

export const DEFAULT_STUDY_PROFILE: StudyProfile = {
  grade: null, complexity: "auto", explanation: "adaptive", detail: "normal", answered: false,
  goal: null, style: null, hard: [], school: null, voice: null, onboarded: false,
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
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_STUDY_PROFILE, hard: [] };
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
    goal: typeof r.goal === "string" && GOAL_IDS.has(r.goal) ? (r.goal as Goal) : null,
    style: typeof r.style === "string" && STYLE_IDS.has(r.style) ? (r.style as LearnStyle) : null,
    hard: Array.isArray(r.hard) ? ([...new Set(r.hard)].filter((s) => typeof s === "string" && SUBJECT_IDS.has(s)).slice(0, 3) as SubjectId[]) : [],
    school: parseSchool(r.school),
    voice: r.voice === "f" || r.voice === "m" ? r.voice : null,
    onboarded: r.onboarded === true && grade !== null,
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

/**
 * O que uma conta nova herda deste aparelho: só o ano e as preferências de tela. Objetivo, dificuldades
 * e escola podem ser de outra pessoa que usou o mesmo navegador; a conta responde de novo.
 */
export function inheritedProfile(p: StudyProfile): StudyProfile {
  return { ...DEFAULT_STUDY_PROFILE, hard: [], grade: p.grade, complexity: p.complexity, explanation: p.explanation, detail: p.detail, answered: p.answered };
}

/** O que vai para a IA: só códigos fixos, que o servidor confere de novo. */
export function aiProfilePayload(p: StudyProfile) {
  if (!p.grade) return null;
  return {
    serie: p.grade, explicacao: p.explanation, detalhe: p.detail,
    ...(p.goal && { objetivo: p.goal }), ...(p.style && { jeito: p.style }), ...(p.hard.length > 0 && { dificuldades: p.hard }),
  };
}
