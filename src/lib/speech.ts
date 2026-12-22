// Texto falado: contas por extenso e, como reserva, a voz do próprio navegador.
import { readableBoardMath } from "./boardMath.ts";

interface Words {
  square: string; cube: string; power: string; root: string; log: string; times: string; over: string; plus: string; minus: string; plusMinus: string;
  eq: string; approx: string; le: string; ge: string; ne: string; then: string; percent: string;
}
const WORDS: Record<string, Words> = {
  pt: { square: "ao quadrado", cube: "ao cubo", power: "elevado a", root: "raiz de", log: "log na base $ de", times: "vezes", over: "dividido por", plus: "mais", minus: "menos", plusMinus: "mais ou menos", eq: "igual a", approx: "aproximadamente", le: "menor ou igual a", ge: "maior ou igual a", ne: "diferente de", then: "então", percent: "por cento" },
  en: { square: "squared", cube: "cubed", power: "to the power of", root: "square root of", log: "log base $ of", times: "times", over: "over", plus: "plus", minus: "minus", plusMinus: "plus or minus", eq: "equals", approx: "is approximately", le: "is at most", ge: "is at least", ne: "is not equal to", then: "so", percent: "percent" },
  es: { square: "al cuadrado", cube: "al cubo", power: "elevado a", root: "raíz de", log: "logaritmo en base $ de", times: "por", over: "dividido entre", plus: "más", minus: "menos", plusMinus: "más o menos", eq: "igual a", approx: "aproximadamente", le: "menor o igual que", ge: "mayor o igual que", ne: "distinto de", then: "entonces", percent: "por ciento" },
};
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿˣʸ", SUP_PLAIN = "0123456789+-nxy";
const SUB = "₀₁₂₃₄₅₆₇₈₉ₐₙₓ", SUB_PLAIN = "0123456789anx";
const swap = (run: string, from: string, to: string) => [...run].map((c) => to[from.indexOf(c)]).join("");

/** "c² = a² + b²" → "c ao quadrado igual a a ao quadrado mais b ao quadrado". Sem tradução pronta, tira só os símbolos que atrapalham. */
export function speakable(text: string, lang = "pt"): string {
  const w = WORDS[lang.slice(0, 2)];
  let s = readableBoardMath(text).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, " ").replace(/[•*_#>|]/g, " ");
  if (w) {
    s = s.replace(/log([₀-₉ₙₐₓ]+)/g, (_, b: string) => ` ${w.log.replace("$", swap(b, SUB, SUB_PLAIN))} `)
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿˣʸ]+/g, (r) => (r === "²" ? ` ${w.square} ` : r === "³" ? ` ${w.cube} ` : ` ${w.power} ${swap(r, SUP, SUP_PLAIN).replace("-", `${w.minus} `)} `))
      .replace(/√/g, ` ${w.root} `).replace(/±/g, ` ${w.plusMinus} `).replace(/[×·]/g, ` ${w.times} `)
      .replace(/÷|(?<=[\d)a-z]\s?)\/(?=\s?[\d(])/gi, ` ${w.over} `)
      .replace(/≈/g, ` ${w.approx} `).replace(/≤/g, ` ${w.le} `).replace(/≥/g, ` ${w.ge} `).replace(/≠/g, ` ${w.ne} `).replace(/=/g, ` ${w.eq} `)
      .replace(/→/g, ` ${w.then} `).replace(/%/g, ` ${w.percent} `).replace(/(?<=[\d)\s])\+(?=[\s\d(\p{L}])/gu, ` ${w.plus} `)
      .replace(/−|(?<=\s)-(?=[\s\d(])/g, ` ${w.minus} `).replace(/Δ/g, " delta ").replace(/π/g, " pi ").replace(/θ/g, " theta ");
  }
  return s.replace(/[₀-₉ₐₙₓ]+/g, (r) => ` ${swap(r, SUB, SUB_PLAIN)}`).replace(/[()[\]{}]/g, " ").replace(/\s+/g, " ").replace(/\s([.,;:!?])/g, "$1").trim();
}

const LOCALE: Record<string, string> = { pt: "pt-BR", en: "en-US", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", ja: "ja-JP", ru: "ru-RU", zh: "zh-CN" };

/**
 * Voz de boa qualidade instalada no navegador, ou null. As vozes básicas do sistema são robóticas
 * demais para acompanhar uma aula, então nunca entram: melhor só a legenda.
 */
export async function naturalVoice(lang: string): Promise<SpeechSynthesisVoice | null> {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const synth = window.speechSynthesis, locale = LOCALE[lang.slice(0, 2)] ?? lang;
  // A lista chega depois: na primeira chamada costuma vir vazia.
  if (!synth.getVoices().length) await new Promise<void>((done) => { synth.addEventListener("voiceschanged", () => done(), { once: true }); window.setTimeout(done, 1200); });
  const good = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)) && /natural|neural|google|premium|enhanced/i.test(v.name));
  const score = (v: SpeechSynthesisVoice) => (/natural|neural|premium/i.test(v.name) ? 2 : 0) + (v.lang.replace("_", "-") === locale ? 3 : 0);
  return good.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Fala um trecho já por extenso. Devolve uma função que interrompe; `onEnd` só roda se a fala chegou ao fim. */
export function speak(text: string, voice: SpeechSynthesisVoice, rate: number, onEnd: () => void): () => void {
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voice.lang; u.voice = voice; u.rate = rate;
  let live = true;
  const done = () => { if (live) { live = false; onEnd(); } };
  u.onend = done; u.onerror = done;
  synth.speak(u);
  return () => { if (live) { live = false; synth.cancel(); } };
}
