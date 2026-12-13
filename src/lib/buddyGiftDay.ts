/**
 * Datas do presente de Buddy. O servidor manda o dia do presente e o "hoje" no horário de Brasília
 * como YYYY-MM-DD; aqui só comparamos esses textos, sem usar o relógio do aparelho.
 */

export type GiftPhase = "before" | "today" | "after";

const toUtc = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
};

export function giftPhase(day: string, today: string): GiftPhase {
  if (day === today) return "today";
  return toUtc(day) > toUtc(today) ? "before" : "after";
}

/** Dias de calendário até o presente (0 no dia ou depois). */
export function daysUntil(day: string, today: string): number {
  return Math.max(0, Math.round((toUtc(day) - toUtc(today)) / 86_400_000));
}

/** Ex.: "domingo, 20/12" em pt-BR. Formata em UTC para o dia não mudar com o fuso. */
export function formatGiftDay(day: string, locale: string): string {
  const fmt = new Intl.DateTimeFormat(locale || "pt-BR", {
    weekday: "long", day: "2-digit", month: "2-digit", timeZone: "UTC",
  });
  return fmt.format(new Date(toUtc(day)));
}
