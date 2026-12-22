// Perfil do aluno (ano escolar e preferências) vindo do site.
// Só códigos fixos entram no prompt: nada que o navegador escreva vai como texto livre.

const GRADES = new Set([
  "ef1", "ef2", "ef3", "ef4", "ef5", "ef6", "ef7", "ef8", "ef9",
  "em1", "em2", "em3", "enem", "vestibular", "concursos", "outros",
]);
const EXPLANATIONS = new Set(["adaptive", "basic", "intermediate", "advanced"]);
const DETAILS = new Set(["short", "normal", "detailed"]);

const GOALS: Record<string, string> = {
  grades: "The student's goal is to improve school grades: connect to what is usually taught and tested in class.",
  exam: "The student is preparing for an upcoming school exam: highlight what is most likely to be tested and typical traps.",
  enem: "The student's goal is ENEM/vestibular: use the style of those questions.",
  recover: "The student is catching up on overdue content: briefly recall the prerequisites before each new idea.",
  learn: "The student learns out of curiosity: include one surprising real-world connection.",
};
const STYLES: Record<string, string> = {
  visual: "They learn best by seeing: favour drawings, tables, schemes and worked calculations over prose.",
  practice: "They learn best by practising: favour worked examples and short challenges.",
  video: "They learn best from short narrated lessons: keep a clear sequence with one idea per step.",
  reading: "They learn best by reading: give well-organized, essential summaries.",
  chat: "They learn best by talking: use a conversational tone and end with one short check question.",
};
const SUBJECTS: Record<string, string> = {
  math: "math", portuguese: "Portuguese", science: "science", biology: "biology", physics: "physics", chemistry: "chemistry",
  history: "history", geography: "geography", english: "English", writing: "essay writing",
};
const known = (table: Record<string, string>, v: unknown): string | undefined =>
  typeof v === "string" && Object.hasOwn(table, v) ? v : undefined;

export type StudentProfile = { serie: string; explicacao: string; detalhe: string; objetivo?: string; jeito?: string; dificuldades?: string[] };

export function parseStudentProfile(raw: unknown): StudentProfile | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.serie !== "string" || !GRADES.has(r.serie)) return null;
  const objetivo = known(GOALS, r.objetivo), jeito = known(STYLES, r.jeito);
  const dificuldades = Array.isArray(r.dificuldades) ? [...new Set(r.dificuldades)].filter((s) => known(SUBJECTS, s)).slice(0, 3) as string[] : [];
  return {
    serie: r.serie,
    explicacao: typeof r.explicacao === "string" && EXPLANATIONS.has(r.explicacao) ? r.explicacao : "adaptive",
    detalhe: typeof r.detalhe === "string" && DETAILS.has(r.detalhe) ? r.detalhe : "normal",
    ...(objetivo && { objetivo }), ...(jeito && { jeito }), ...(dificuldades.length > 0 && { dificuldades }),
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
  if (p.objetivo) lines.push(GOALS[p.objetivo]);
  if (p.jeito) lines.push(STYLES[p.jeito]);
  if (p.dificuldades?.length) lines.push(`Subjects the student finds hard: ${p.dificuldades.map((s) => SUBJECTS[s]).join(", ")}. If the topic belongs to one of them, go in smaller steps and be encouraging.`);
  if (p.detalhe === "short") lines.push("Keep the text concise: fewer and shorter paragraphs, only what matters most.");
  if (p.detalhe === "detailed") lines.push("Be detailed: more steps, more examples and more context.");
  return `\nSTUDENT PROFILE (adapts language, examples and length; the academic level calibration still sets the content depth):\n- ${lines.join("\n- ")}\n`;
}
