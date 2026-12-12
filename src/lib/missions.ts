import { dayKey, ROUTINE_EVENT } from "./studyRoutine";

/**
 * Missões diárias: 3 tarefas por dia, sorteadas pela data (iguais o dia todo).
 * Recompensa só em XP local — créditos continuam sendo concedidos apenas pelo servidor.
 */
export type MissionKind = "answer" | "study" | "exercise" | "session" | "chat";
export interface MissionDef { id: string; kind: MissionKind; goal: number; xp: number; title: string }
export interface MissionState extends MissionDef { progress: number; done: boolean; claimed: boolean }

export const MISSIONS_EVENT = "lb_missions_changed";
const KEY = "lb_missions_v1";
const XP_KEY = "lb_mission_xp_v1";

const POOL: MissionDef[] = [
  { id: "answer5", kind: "answer", goal: 5, xp: 20, title: "Responda 5 perguntas na rotina" },
  { id: "answer10", kind: "answer", goal: 10, xp: 35, title: "Responda 10 perguntas na rotina" },
  { id: "study1", kind: "study", goal: 1, xp: 15, title: "Gere 1 estudo" },
  { id: "study2", kind: "study", goal: 2, xp: 25, title: "Gere 2 estudos" },
  { id: "exercise1", kind: "exercise", goal: 1, xp: 15, title: "Treine com uma lista de exercícios" },
  { id: "session1", kind: "session", goal: 1, xp: 25, title: "Conclua uma sessão de rotina" },
  { id: "chat3", kind: "chat", goal: 3, xp: 10, title: "Mande 3 perguntas ao Buddy" },
];

interface Saved { date: string; progress: Record<string, number>; claimed: string[] }

function pick(date: string): MissionDef[] {
  let h = 0;
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const kinds = new Set<MissionKind>();
  const out: MissionDef[] = [];
  for (let i = 0; out.length < 3 && i < 50; i++) {
    const m = POOL[(h + i * 3) % POOL.length]; // 3 e 7 são primos entre si: percorre a lista toda
    if (!kinds.has(m.kind)) { kinds.add(m.kind); out.push(m); }
  }
  return out;
}

function load(): Saved {
  const today = dayKey();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null;
    if (s && s.date === today) return s;
  } catch { /* novo dia */ }
  return { date: today, progress: {}, claimed: [] };
}
const save = (s: Saved) => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(MISSIONS_EVENT));
};

export function todaysMissions(): MissionState[] {
  const s = load();
  return pick(s.date).map((m) => {
    const progress = Math.min(m.goal, s.progress[m.id] || 0);
    return { ...m, progress, done: progress >= m.goal, claimed: s.claimed.includes(m.id) };
  });
}

/** Registra uma ação; avança todas as missões de hoje daquele tipo. */
export function trackMission(kind: MissionKind, amount = 1) {
  const s = load();
  let changed = false;
  for (const m of pick(s.date)) {
    if (m.kind !== kind) continue;
    const cur = s.progress[m.id] || 0;
    if (cur < m.goal) { s.progress[m.id] = Math.min(m.goal, cur + amount); changed = true; }
  }
  if (changed) save(s);
}

/** bonusPct: XP extra do Buddy companheiro (benefício local). */
export function claimMission(id: string, bonusPct = 0): number {
  const s = load();
  const m = pick(s.date).find((x) => x.id === id);
  if (!m || s.claimed.includes(id) || (s.progress[id] || 0) < m.goal) return 0;
  s.claimed.push(id);
  save(s);
  const xp = Math.round(m.xp * (1 + Math.max(0, Math.min(100, bonusPct)) / 100));
  try { localStorage.setItem(XP_KEY, String(missionXp() + xp)); } catch { /* ignore */ }
  window.dispatchEvent(new Event(ROUTINE_EVENT));
  return xp;
}

export function missionXp(): number {
  try { return Math.max(0, Number(localStorage.getItem(XP_KEY)) || 0); } catch { return 0; }
}
