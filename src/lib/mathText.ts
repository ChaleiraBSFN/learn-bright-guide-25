// Transforma uma conta escrita em texto simples ("c² = (a + b)/2") em partes desenháveis:
// potência, índice, fração, raiz e trecho em foco. Não calcula nem muda a matemática.
import { readableBoardMath } from "./boardMath.ts";

export type MathNode =
  | { t: "num" | "var" | "word" | "op" | "sup" | "sub"; v: string }
  | { t: "sp" }
  | { t: "group" | "sqrt" | "mark"; c: MathNode[] }
  | { t: "frac"; n: MathNode[]; d: MathNode[] };

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿⁱˣʸ", SUP_PLAIN = "0123456789+-=()nixy";
const SUB = "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₒₓₙ", SUB_PLAIN = "0123456789+-=()aeoxn";
const OPEN = "\u0001", CLOSE = "\u0002";
const UNITS = /^(k?m|cm|mm|h|s|min|k?g|mg|mol|L|mL|N|J|W|V|A|Pa|K|Hz|km|hab)$/;

const plainOf = (run: string, from: string, to: string) => [...run].map((c) => to[from.indexOf(c)]).join("").replace(/-/g, "−");

function balanced(s: string) {
  let depth = 0;
  for (const c of s) { if (c === "(") depth++; else if (c === ")" && --depth < 0) return false; }
  return depth === 0;
}

/** Marca a primeira ocorrência do trecho em foco, quando ele não corta nenhum parêntese. */
function withFocus(text: string, focus?: string) {
  const f = focus?.trim();
  if (!f || !balanced(f)) return text;
  const at = text.indexOf(f);
  return at < 0 ? text : text.slice(0, at) + OPEN + f + CLOSE + text.slice(at + f.length);
}

export function parseMath(input: string, focus?: string): MathNode[] {
  const text = withFocus(readableBoardMath(input).replace(/(^|[\s(=+×÷])-(?=\S)/g, "$1−").replace(/\s-\s/g, " − "), focus && readableBoardMath(focus));
  let i = 0;
  const isSup = (c: string) => SUP.includes(c), isSub = (c: string) => SUB.includes(c);
  const run = (ok: (c: string) => boolean) => { let s = ""; while (i < text.length && ok(text[i])) s += text[i++]; return s; };

  const atom = (): MathNode => {
    const c = text[i];
    if (/\s/.test(c)) { run((x) => /\s/.test(x)); return { t: "sp" }; }
    if (c === "(") { i++; const inner = seq(")"); if (text[i] === ")") i++; return { t: "group", c: inner }; }
    if (c === OPEN) { i++; const inner = seq(CLOSE); if (text[i] === CLOSE) i++; return { t: "mark", c: inner }; }
    if (c === "√") {
      i++;
      if (/\s/.test(text[i] ?? "")) run((x) => /\s/.test(x));
      if (i >= text.length) return { t: "op", v: "√" };
      const next = atom();
      const inner = next.t === "group" ? next.c : [next];
      // √2a³: a potência logo depois faz parte do radicando só quando ele não tem parênteses.
      if (next.t !== "group") while (i < text.length && isSup(text[i])) inner.push(atom());
      return { t: "sqrt", c: inner };
    }
    if (isSup(c)) return { t: "sup", v: plainOf(run(isSup), SUP, SUP_PLAIN) };
    if (isSub(c)) return { t: "sub", v: plainOf(run(isSub), SUB, SUB_PLAIN) };
    if (/\d/.test(c)) return { t: "num", v: run((x) => /[\d.,]/.test(x) && !(/[.,]/.test(x) && !/\d/.test(text[i + 1] ?? ""))) };
    if (/\p{L}/u.test(c)) { const w = run((x) => /\p{L}/u.test(x) && !isSup(x) && !isSub(x)); return { t: w.length === 1 ? "var" : "word", v: w }; }
    i++;
    return { t: "op", v: c };
  };

  const seq = (end?: string): MathNode[] => {
    const out: MathNode[] = [];
    while (i < text.length && text[i] !== end) {
      if (!end && (text[i] === ")" || text[i] === CLOSE)) { if (text[i] === ")") out.push({ t: "op", v: ")" }); i++; continue; }
      if (end === ")" && text[i] === CLOSE) break;
      out.push(atom());
    }
    return fractions(out);
  };
  return seq();
}

/** Junta "(a + b)/(2)" e "(a + b) ÷ 2" em fração. "6 ÷ 2" e unidades como km/h ficam na linha. */
function fractions(list: MathNode[]): MathNode[] {
  const out = [...list];
  const solid = (n?: MathNode) => !!n && n.t !== "sp" && n.t !== "op";
  for (let k = 0; k < out.length; k++) {
    const node = out[k];
    if (node.t !== "op" || (node.v !== "/" && node.v !== "÷")) continue;
    let a = k - 1; if (out[a]?.t === "sp") a--;
    let b = k + 1; if (out[b]?.t === "sp") b++;
    if (!solid(out[a]) || !solid(out[b])) continue;
    let from = a; while (solid(out[from - 1])) from--;
    let to = b; while (solid(out[to + 1])) to++;
    const top = out.slice(from, a + 1), bottom = out.slice(b, to + 1);
    const grouped = (side: MathNode[]) => side.some((n) => n.t === "group" || n.t === "sqrt" || n.t === "frac");
    const unit = (n: MathNode) => "v" in n && UNITS.test(n.v);
    if (node.v === "÷" ? !grouped(top) && !grouped(bottom) : unit(top[top.length - 1].t === "sup" ? top[top.length - 2] ?? top[0] : top[top.length - 1]) && unit(bottom[0]) ) continue;
    const bare = (side: MathNode[]) => (side.length === 1 && side[0].t === "group" ? side[0].c : side);
    out.splice(from, to - from + 1, { t: "frac", n: bare(top), d: bare(bottom) });
    k = from;
  }
  return out;
}

const FUNCTIONS = /^(log|ln|sen|sin|cos|tan|tg|lim|mod|máx|mín)/i;
const REL = /[=≈≤≥≠→]/;
function mathWord(w: string) {
  const s = w.replace(/[.,;:!?]+$/, "");
  if (!s) return false;
  if (/^\p{L}$/u.test(s) || FUNCTIONS.test(s)) return true;
  if (/^[\p{L}]{2,}$/u.test(s)) return UNITS.test(s);
  return /[\d=≈≤≥≠→+\-−×÷·√±²³⁰-⁹₀-₉ΔπθΩ%/()]/u.test(s) && !/\p{L}{4,}/u.test(s);
}

/** Separa as contas (com "=", "≈"…) que estão no meio de uma frase. */
export function extractEquations(text: string): string[] {
  const found: string[] = [];
  for (const line of readableBoardMath(text).split(/\n+/)) {
    let runWords: string[] = [];
    const flush = () => {
      let words = runWords; runWords = [];
      const op = (w?: string) => !!w && /^[=≈≤≥≠→+\-−×÷·±/<>]/.test(w);
      const loose = (w: string) => /^[aeoéAEOÉ]$/.test(w);
      while (words.length > 1 && loose(words[0]) && !op(words[1])) words = words.slice(1);
      while (words.length > 1 && loose(words[words.length - 1]) && !op(words[words.length - 2])) words = words.slice(0, -1);
      const joined = words.join(" ").replace(/[.,;:!?]+$/, "").trim();
      // "x = 2 e y = 3" são duas contas.
      for (const part of joined.split(/\s+e\s+(?=\S+\s*[=≈])|[;,]\s+/)) {
        const eq = part.trim().replace(/^[=≈+×÷]\s*/, "");
        const [left, right] = [eq.split(REL)[0], eq.slice(eq.search(REL) + 1)];
        if (REL.test(eq) && left?.trim() && right?.trim() && eq.length <= 90 && /[\d²³ⁿ₀-₉√]/.test(eq)) found.push(eq);
      }
    };
    for (const w of line.split(/\s+/)) {
      if (mathWord(w)) { runWords.push(w); if (/[.;:!?]$/.test(w)) flush(); } else flush();
    }
    flush();
  }
  return [...new Set(found)];
}
