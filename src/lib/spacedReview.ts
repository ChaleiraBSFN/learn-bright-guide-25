/** Intervalos (em dias) da revisão espaçada: 1, 3, 7 e 15 dias depois do estudo. */
export const REVIEW_INTERVALS = [1, 3, 7, 15];
export interface HistoryEntry { topic: string; created_at: string; type?: string }
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const daysBetween = (a: Date, b: Date) => Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime() - new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime()) / 86400000);

/** Temas cuja primeira vez estudada caiu num intervalo de revisão hoje (no máximo 5). */
export function dueReviews(history: HistoryEntry[], now = new Date()) {
  const first = new Map<string, { topic: string; date: Date }>();
  for (const h of history) {
    const key = h.topic.trim().toLowerCase();
    if (!key) continue;
    const date = new Date(h.created_at);
    const prev = first.get(key);
    if (!prev || date < prev.date) first.set(key, { topic: h.topic.trim(), date });
  }
  const due: { topic: string; days: number }[] = [];
  first.forEach(({ topic, date }) => {
    const days = daysBetween(now, date);
    if (REVIEW_INTERVALS.includes(days)) due.push({ topic, days });
  });
  return due.sort((a, b) => b.days - a.days).slice(0, 5);
}

/** Dias seguidos com estudo, contando até hoje (ou até ontem, se ainda não estudou hoje). */
export function studyStreak(history: HistoryEntry[], now = new Date()) {
  const days = new Set(history.map(h => dayKey(new Date(h.created_at))));
  const cursor = new Date(now);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}
