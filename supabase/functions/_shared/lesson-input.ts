// Entrada comum das funções da videoaula: idioma, tema e resumo do material.

const LANGS: Record<string, string> = { pt: "português do Brasil", en: "English", es: "español", fr: "français", de: "Deutsch", it: "italiano", ja: "日本語", ru: "русский", zh: "简体中文" };
export const langName = (lang: unknown): string => LANGS[String(lang).slice(0, 2)] ?? LANGS.pt;

/** Tema e resumo do material, limpos e curtos. */
export function parseLesson(raw: unknown): { tema: string; material: string } | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, " ").trim().slice(0, max) : "");
  const tema = clean(r.tema, 200), material = clean(r.material, 5000);
  return tema && material.length >= 40 ? { tema, material } : null;
}
