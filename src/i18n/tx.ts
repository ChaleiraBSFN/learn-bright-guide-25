import i18n from "./index";

/**
 * Tradução por texto: a chave é a própria frase em português.
 * Sem tradução para o idioma atual, a frase em português aparece.
 * As telas são montadas de novo ao trocar de idioma (ver App.tsx), então
 * chamar tx() durante a renderização sempre usa o idioma atual.
 */
export function tx<T>(pt: T): T {
  if (typeof pt !== "string" || !pt || i18n.language === "pt-BR") return pt;
  return i18n.t(pt, { ns: "tx", keySeparator: false, nsSeparator: false, defaultValue: pt }) as T;
}
