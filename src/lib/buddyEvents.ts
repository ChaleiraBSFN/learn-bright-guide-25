/**
 * Buddys de evento: cada data especial do ano tem um Buddy que só sai chocando na época dele
 * (horário de Brasília). As mesmas regras estão no servidor (migração 20261213180000_buddy_events.sql),
 * que é quem decide o choco das contas logadas; aqui servem para visitantes e para as telas.
 */

export type EventKey = "ano-novo" | "carnaval" | "aniversario" | "pascoa" | "junina" | "criancas" | "halloween" | "natal";

export interface BuddyEvent { key: EventKey; label: string; speciesId: string; color: string }

export const BUDDY_EVENTS: BuddyEvent[] = [
  { key: "ano-novo", label: "Ano Novo", speciesId: "fogueto", color: "#FACC15" },
  { key: "carnaval", label: "Carnaval", speciesId: "confetino", color: "#EC4899" },
  { key: "aniversario", label: "Aniversário do Learn Buddy", speciesId: "bolinho", color: "#A78BFA" },
  { key: "pascoa", label: "Páscoa", speciesId: "pascoalino", color: "#F9A8D4" },
  { key: "junina", label: "Festa Junina", speciesId: "caipirito", color: "#F97316" },
  { key: "criancas", label: "Dia das Crianças", speciesId: "pirulito", color: "#38BDF8" },
  { key: "halloween", label: "Halloween", speciesId: "aboboro", color: "#FB923C" },
  { key: "natal", label: "Natal", speciesId: "noelino", color: "#EF4444" },
];

export const eventByKey = (k?: string | null) => BUDDY_EVENTS.find((e) => e.key === k);
export const eventBySpecies = (id?: string | null) => BUDDY_EVENTS.find((e) => e.speciesId === id);

/** Chance extra de um ovo virar o Buddy de evento, só na época. O Ovo Supremo continua Supremo. */
export const EVENT_CHANCE: Record<string, number> = { pingo: 0.05, broto: 0.08, estrela: 0.12, cometa: 0.16, coroa: 0.2, supremo: 0 };

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const toUtc = (day: string) => { const [y, m, d] = day.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (ms: number) => { const t = new Date(ms); return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
const shift = (day: string, days: number) => fromUtc(toUtc(day) + days * DAY);

/** Domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher). */
export function easterDate(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return ymd(year, Math.floor(n / 31), (n % 31) + 1);
}

/** Época do evento que começa no ano dado (datas inclusivas). */
export function eventWindow(key: EventKey, year: number): { start: string; end: string } {
  const easter = easterDate(year);
  switch (key) {
    case "ano-novo": return { start: ymd(year, 1, 1), end: ymd(year, 1, 1) };
    case "carnaval": return { start: shift(easter, -50), end: shift(easter, -46) };
    case "aniversario": return { start: ymd(year, 4, 12), end: ymd(year, 4, 12) };
    case "pascoa": return { start: shift(easter, -7), end: shift(easter, 1) };
    case "junina": return { start: ymd(year, 6, 15), end: ymd(year, 6, 15) };
    case "criancas": return { start: ymd(year, 10, 5), end: ymd(year, 10, 12) };
    case "halloween": return { start: ymd(year, 10, 31), end: ymd(year, 10, 31) };
    case "natal": return { start: ymd(year, 12, 1), end: ymd(year, 12, 25) };
  }
}

const yearOf = (day: string) => Number(day.slice(0, 4));

/** Eventos ativos no dia (YYYY-MM-DD). Duas épocas podem coincidir. */
export function activeEvents(day: string): BuddyEvent[] {
  const y = yearOf(day);
  return BUDDY_EVENTS.filter((ev) => [y - 1, y].some((yy) => {
    const w = eventWindow(ev.key, yy);
    return w.start <= day && day <= w.end;
  }));
}

/** A época atual do evento ou a próxima. */
export function nextWindow(key: EventKey, day: string): { start: string; end: string; active: boolean } {
  const y = yearOf(day);
  for (const yy of [y - 1, y, y + 1]) {
    const w = eventWindow(key, yy);
    if (day <= w.end) return { ...w, active: w.start <= day };
  }
  return { ...eventWindow(key, y + 1), active: false };
}

/**
 * Sorteio de evento antes do sorteio normal: devolve o Buddy de evento ou null (segue o sorteio normal).
 * counts = cópias que a pessoa já tem de cada Buddy (limite de 3).
 */
export function rollEventSpecies(counts: Record<string, number>, tierKey: string, day: string, rnd: () => number = Math.random): string | null {
  const chance = EVENT_CHANCE[tierKey] ?? 0;
  if (!chance || rnd() >= chance) return null;
  const pool = activeEvents(day).map((e) => e.speciesId).filter((id) => (counts[id] ?? 0) < 3);
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))];
}

/** Dia de hoje no calendário de Brasília (YYYY-MM-DD). */
export function brasiliaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** "25/12" a partir de YYYY-MM-DD. */
export const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export type EventCta = "claim" | "claimed" | "signup" | "study" | "collection";

/**
 * Botão do anúncio do evento. No modo resgate (ajuste do admin) cada conta resgata uma vez por ano
 * sem estudar; fora dele, o Buddy só sai nos ovos. Quem confere tudo de novo é o servidor.
 */
export function eventCta(o: { claimFree: boolean; claimed: boolean; loggedIn: boolean; copies: number; routineOn: boolean }): EventCta {
  if (o.claimFree) {
    if (!o.loggedIn) return "signup";
    return o.claimed ? "claimed" : "claim";
  }
  return o.routineOn && o.copies < 3 ? "study" : "collection";
}
