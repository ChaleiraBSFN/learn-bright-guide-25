// Calendário de provas: datas em "AAAA-MM-DD" e plano de estudo só com dias de semana.
// Sem imports com alias: também roda direto no `node --test`.

export const EXAM_KINDS = ["exam", "assignment", "mock", "oral"] as const;
export type ExamKind = (typeof EXAM_KINDS)[number];
export const KIND_LABEL: Record<ExamKind, string> = { exam: "Prova", assignment: "Trabalho", mock: "Simulado", oral: "Apresentação" };

export const LEAD_OPTIONS = [2, 3, 5, 7, 10];
export const MAX_EXAMS = 100;

export interface ExamDraft {
  subject: string;
  topics: string;
  exam_date: string;
  exam_time: string | null;
  kind: ExamKind;
  notes: string;
  /** Quantos dias de semana antes da prova começar a estudar. */
  lead_days: number;
}

export interface Exam extends ExamDraft {
  id: string;
  /** Dias do plano que o aluno já marcou como estudados. */
  done_days: string[];
  created_at?: string;
}

export type StudyStep = "learn" | "practice" | "review";
export interface PlanDay { date: string; step: StudyStep; done: boolean }

const pad = (n: number) => String(n).padStart(2, "0");
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Meio-dia no horário local: somar dias nunca cai no dia errado por causa do horário de verão. */
export const parseKey = (key: string) => { const [y, m, d] = key.split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (key: string, n: number) => { const d = parseKey(key); d.setDate(d.getDate() + n); return dateKey(d); };
export const daysBetween = (from: string, to: string) => Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);
export const isWeekday = (key: string) => { const day = parseKey(key).getDay(); return day !== 0 && day !== 6; };

/** Os `count` dias de semana imediatamente antes da data, do mais distante ao mais próximo. */
export function weekdaysBefore(date: string, count: number): string[] {
  const out: string[] = [];
  for (let key = addDays(date, -1); out.length < count; key = addDays(key, -1)) if (isWeekday(key)) out.unshift(key);
  return out;
}

/** Aprende no primeiro dia, treina no meio e revisa na véspera. Ignora dias antes de a prova ser marcada. */
export function studyPlan(exam: Pick<Exam, "exam_date" | "lead_days" | "done_days" | "created_at">): PlanDay[] {
  const since = exam.created_at ? dateKey(new Date(exam.created_at)) : "";
  const days = weekdaysBefore(exam.exam_date, exam.lead_days).filter((d) => d >= since);
  return days.map((date, i) => ({
    date,
    step: i === days.length - 1 ? "review" : i === 0 ? "learn" : "practice",
    done: exam.done_days.includes(date),
  }));
}

/** Dias mostrados no mês (0 = janeiro), completando as semanas de domingo a sábado. */
export function monthGrid(year: number, month: number): string[] {
  const first = new Date(year, month, 1, 12);
  const start = addDays(dateKey(first), -first.getDay());
  const days = new Date(year, month + 1, 0, 12).getDate();
  return Array.from({ length: Math.ceil((first.getDay() + days) / 7) * 7 }, (_, i) => addDays(start, i));
}

export const sortExams = <T extends Pick<Exam, "exam_date" | "exam_time">>(list: T[]): T[] =>
  [...list].sort((a, b) => a.exam_date.localeCompare(b.exam_date) || (a.exam_time ?? "99").localeCompare(b.exam_time ?? "99"));

/** Campo com problema, ou null se está tudo certo. */
export function validateExam(draft: ExamDraft, today: string): "subject" | "date" | null {
  if (!draft.subject.trim()) return "subject";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.exam_date) || dateKey(parseKey(draft.exam_date)) !== draft.exam_date || draft.exam_date < today) return "date";
  return null;
}
