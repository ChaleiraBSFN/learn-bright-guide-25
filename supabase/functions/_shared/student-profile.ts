// Perfil do aluno (ano escolar e preferências) vindo do site.
// Só códigos fixos entram no prompt: nada que o navegador escreva vai como texto livre.

const GRADES = new Set([
  "ef1", "ef2", "ef3", "ef4", "ef5", "ef6", "ef7", "ef8", "ef9",
  "em1", "em2", "em3", "enem", "vestibular", "concursos", "outros",
]);
const EXPLANATIONS = new Set(["adaptive", "basic", "intermediate", "advanced"]);
const DETAILS = new Set(["short", "normal", "detailed"]);

export type StudentProfile = { serie: string; explicacao: string; detalhe: string };

export function parseStudentProfile(raw: unknown): StudentProfile | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.serie !== "string" || !GRADES.has(r.serie)) return null;
  return {
    serie: r.serie,
    explicacao: typeof r.explicacao === "string" && EXPLANATIONS.has(r.explicacao) ? r.explicacao : "adaptive",
    detalhe: typeof r.detalhe === "string" && DETAILS.has(r.detalhe) ? r.detalhe : "normal",
  };
}

function gradeSentence(serie: string): string {
  const n = Number(serie.slice(2));
  if (/^ef[1-5]$/.test(serie)) {
    return `The student is in the ${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"} year of Brazilian elementary school (Ensino Fundamental I, about ${n + 5} years old).`;
  }
  if (/^ef[6-9]$/.test(serie)) {
    return `The student is in the ${n}th year of Brazilian middle school (Ensino Fundamental II, about ${n + 5} years old).`;
  }
  if (/^em[1-3]$/.test(serie)) {
    return `The student is in the ${n}${n === 1 ? "st" : n === 2 ? "nd" : "rd"} year of Brazilian high school (Ensino Médio, about ${n + 14} years old).`;
  }
  if (serie === "enem") {
    return "The student is preparing for ENEM. When relevant, connect the content to the ENEM areas and their competências e habilidades, without inventing their codes.";
  }
  if (serie === "vestibular") return "The student is preparing for Brazilian university entrance exams (vestibulares).";
  if (serie === "concursos") return "The student is preparing for Brazilian public service exams (concursos públicos).";
  return "The student studies on their own for personal goals.";
}

/** Bloco de instruções para o prompt; vazio quando não há perfil. */
export function studentProfileInstruction(p: StudentProfile | null): string {
  if (!p) return "";
  const young = /^ef[1-5]$/.test(p.serie);
  const lines = [gradeSentence(p.serie)];
  if (young) {
    lines.push("Use short sentences, one idea at a time, friendly words and everyday examples (food, games, family, school). Define every new word.");
  }
  if (p.explicacao === "basic") {
    lines.push(young
      ? "Keep explanations at the simplest level."
      : "The student asked for basic explanations: use plain words and everyday examples, but keep a respectful tone for their age — never childish.");
  } else if (p.explicacao === "intermediate") {
    lines.push("Use intermediate explanations: correct terms with brief definitions and one worked example.");
  } else if (p.explicacao === "advanced") {
    lines.push("Go deeper: formal terminology, nuances, harder examples and connections between topics, still appropriate for the student's age.");
  } else {
    lines.push("Match the difficulty of the explanations to the student's school year.");
  }
  if (p.detalhe === "short") lines.push("Keep the text concise: fewer and shorter paragraphs, only what matters most.");
  if (p.detalhe === "detailed") lines.push("Be detailed: more steps, more examples and more context.");
  return `\nSTUDENT PROFILE (adapts language, examples and length; the academic level calibration still sets the content depth):\n- ${lines.join("\n- ")}\n`;
}
