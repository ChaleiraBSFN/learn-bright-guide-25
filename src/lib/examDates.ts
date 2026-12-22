import i18n from "@/i18n";
import { daysBetween, parseKey } from "@/lib/examCalendar";

const format = (key: string, options: Intl.DateTimeFormatOptions) => {
  const text = new Intl.DateTimeFormat(i18n.language, options).format(parseKey(key));
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const longDate = (key: string) => format(key, { weekday: "long", day: "numeric", month: "long" });
export const shortDate = (key: string) => format(key, { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
export const monthTitle = (key: string) => format(key, { month: "long", year: "numeric" });
/** "Hoje", "Amanhã", "Em 5 dias", no idioma do site. */
export const countdown = (today: string, key: string) => {
  const text = new Intl.RelativeTimeFormat(i18n.language, { numeric: "auto" }).format(daysBetween(today, key), "day");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
