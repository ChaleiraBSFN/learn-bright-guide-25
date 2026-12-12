// Rotina de estudo do aluno: dias da semana, duração e tema, salvos no aparelho.

export interface StudyRoutine {
  /** 0 = domingo … 6 = sábado */
  days: number[];
  minutes: number;
  topic: string;
  /** Matéria escolhida (opcional), ajuda a IA a fazer perguntas certas (ex.: cálculo em exatas). */
  subject?: string;
  level: "fundamental" | "medio" | "superior";
  /** minutos entre uma pergunta e a próxima */
  questionEvery: number;
  createdAt: string;
}

export interface RoutineSessionLog {
  date: string; // YYYY-MM-DD
  topic: string;
  minutes: number;
  questions: number;
  correct: number;
  xp: number;
}

const ROUTINE_KEY = "lb_study_routine";
const LOG_KEY = "lb_study_routine_log";
export const ROUTINE_EVENT = "lb_routine_changed";

export const dayKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function loadRoutine(): StudyRoutine | null {
  try {
    const raw = localStorage.getItem(ROUTINE_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as StudyRoutine;
    if (!Array.isArray(r.days) || !r.minutes || !r.topic) return null;
    return { questionEvery: 5, level: "medio", ...r };
  } catch {
    return null;
  }
}

export function saveRoutine(routine: StudyRoutine | null) {
  try {
    if (routine) localStorage.setItem(ROUTINE_KEY, JSON.stringify(routine));
    else localStorage.removeItem(ROUTINE_KEY);
  } catch { /* storage cheio ou bloqueado */ }
  window.dispatchEvent(new Event(ROUTINE_EVENT));
}

export function loadLog(): RoutineSessionLog[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    const list = raw ? (JSON.parse(raw) as RoutineSessionLog[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function appendLog(entry: RoutineSessionLog) {
  const list = [...loadLog(), entry].slice(-365);
  try { localStorage.setItem(LOG_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(ROUTINE_EVENT));
}

/**
 * Sequência de dias de rotina cumpridos. Dias fora da rotina não quebram a sequência;
 * hoje só conta se já estudou (se ainda não estudou hoje, a sequência continua viva).
 */
export function routineStreak(routine: StudyRoutine | null, log: RoutineSessionLog[]): number {
  return routineStreakInfo(routine, log).streak;
}

/** Semana (domingo como início) para o escudo de sequência. */
const weekKey = (d: Date) => { const s = new Date(d); s.setHours(0, 0, 0, 0); s.setDate(s.getDate() - s.getDay()); return dayKey(s); };

/**
 * Igual à sequência acima, com um "escudo" por semana: o primeiro dia de rotina perdido
 * em cada semana não quebra a sequência (só não soma).
 */
export function routineStreakInfo(routine: StudyRoutine | null, log: RoutineSessionLog[], shieldsPerWeek = 1) {
  const done = new Set(log.map((l) => l.date));
  const days = routine?.days.length ? new Set(routine.days) : new Set([0, 1, 2, 3, 4, 5, 6]);
  const perWeek = Math.max(1, Math.min(3, Math.floor(shieldsPerWeek)));
  // semana -> sequência em cada momento em que um escudo foi usado
  const shielded = new Map<string, number[]>();
  const thisWeek = weekKey(new Date());
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 400; i++) {
    const key = dayKey(cursor);
    const isRoutineDay = days.has(cursor.getDay());
    if (done.has(key)) streak++;
    else if (isRoutineDay && i > 0) {
      const wk = weekKey(cursor);
      const used = shielded.get(wk) ?? [];
      if (used.length >= perWeek) break;
      shielded.set(wk, [...used, streak]);
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  // O escudo só conta como usado se depois dele vieram mais dias estudados.
  const usedThisWeek = (shielded.get(thisWeek) ?? []).filter((at) => streak > at).length;
  return { streak, shieldUsedThisWeek: usedThisWeek >= perWeek, shieldsLeft: perWeek - usedThisWeek, shieldsPerWeek: perWeek };
}

export function isStudyDay(routine: StudyRoutine | null, d: Date = new Date()) {
  return !!routine && routine.days.includes(d.getDay());
}

export function studiedToday(log: RoutineSessionLog[]) {
  const today = dayKey();
  return log.some((l) => l.date === today);
}

export function nextStudyDay(routine: StudyRoutine | null): Date | null {
  if (!routine?.days.length) return null;
  const d = new Date();
  for (let i = 1; i <= 7; i++) {
    d.setDate(d.getDate() + 1);
    if (routine.days.includes(d.getDay())) return new Date(d);
  }
  return null;
}

export const WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Nome curto do dia da semana (0 = domingo) no idioma atual do site. */
export function weekdayShort(d: number): string {
  const lang = (typeof document !== "undefined" && document.documentElement.lang) || "pt-BR";
  try {
    const s = new Intl.DateTimeFormat(lang, { weekday: "short" }).format(new Date(2024, 0, 7 + d));
    return s.replace(/\.$/, "").replace(/^./, (c) => c.toUpperCase());
  } catch {
    return WEEKDAY_SHORT[d];
  }
}
