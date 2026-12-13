/**
 * Deixa contas escritas pela IA fáceis de ler para o aluno, sem mudar o sentido:
 * "*" vira "×", "^2" vira "²", "sqrt(" vira "√(", ">=" vira "≥", restos de LaTeX somem.
 * Não mexe em **negrito** (dois asteriscos) nem em marcadores de lista no começo da linha.
 */
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const toSup = (s: string) => s.split("").map((c) => SUP[c] ?? c).join("");

export function prettyMath(input: string): string {
  if (!input) return "";
  let s = input;
  // LaTeX comum
  s = s.replace(/\\cdot|\\times/g, "×").replace(/\\div/g, "÷").replace(/\\sqrt\s*\{([^{}]+)\}/g, "√($1)")
    .replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, "($1)/($2)").replace(/\\(?:left|right)/g, "")
    .replace(/\\Delta/g, "Δ").replace(/\\pi/g, "π").replace(/\\approx/g, "≈").replace(/\\geq?/g, "≥").replace(/\\leq?/g, "≤");
  // potências: x^2, x^{2}, 10^-3, 10^(-3)
  s = s.replace(/\^\{(-?\d+)\}|\^\((-?\d+)\)|\^(-?\d+)/g, (_m, a, b, c) => toSup(a ?? b ?? c));
  // raiz
  s = s.replace(/\bsqrt\s*\(/gi, "√(");
  // multiplicação com um asterisco só, entre dois termos (não toca em ** nem em "* " de lista)
  s = s.replace(/(?<=[\p{L}\d)\]²³⁰¹⁴-⁹])\s*(?<!\*)\*(?!\*)\s*(?=[\p{L}\d(√[-])/gu, " × ");
  // comparações
  s = s.replace(/\s>=\s/g, " ≥ ").replace(/\s<=\s/g, " ≤ ").replace(/\s!=\s/g, " ≠ ");
  // "≈" escrito como "~=" e espaços repetidos
  s = s.replace(/~=/g, "≈").replace(/[ \t]{2,}/g, " ");
  return s;
}
