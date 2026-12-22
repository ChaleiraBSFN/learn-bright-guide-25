import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { parseStudentProfile, studentProfileInstruction } from "../_shared/student-profile.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { callGeminiPool, getGeminiKeys } from "../_shared/gemini-pool.ts";


const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const requestSchema = z.object({
  tema: z.string().min(1).max(200),
  nivel: z.string().min(1).max(50),
  prazo: z.number().int().min(0).max(365).optional().default(0),
  duvidas: z.string().max(1000).optional().nullable(),
  idioma: z.enum(["pt-BR", "en", "es", "fr", "de", "it", "ja", "zh", "ru"]).optional().default("pt-BR"),
  imagemBase64: z.string().optional().nullable(),
  rapido: z.boolean().optional().default(false),
  materia: z.string().max(50).optional().nullable(),
  objetivo: z.enum(["understand", "exam", "review"]).optional().nullable(),
  dataProva: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  notaAlvo: z.number().min(0).max(10).optional().nullable(),
  modoResumo: z.boolean().optional().default(false),
  perfil: z.unknown().optional(),
});

interface StudyContext {
  objetivo?: string | null;
  dataProva?: string | null;
  notaAlvo?: number | null;
  modoResumo?: boolean;
}

function daysUntil(iso: string): number {
  const target = new Date(`${iso}T00:00:00Z`).getTime();
  const today = new Date();
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((target - start) / 86400000);
}

function buildContextInstructions(ctx: StudyContext, lang: string): string {
  let out = "";
  if (ctx.objetivo === "exam") {
    const days = ctx.dataProva ? daysUntil(ctx.dataProva) : null;
    out += `\n\nEXAM MODE: The student has an exam${days !== null && days >= 0 ? ` in ${days} day(s)` : ""}. Prioritize what is most likely to be tested, add memory tricks and quick checks. `;
    if (typeof ctx.notaAlvo === "number") out += `Target grade: ${ctx.notaAlvo}/10 — calibrate difficulty to reach it. `;
    if (days !== null && days >= 0) out += `Include "planoEstudo" divided across exactly ${Math.max(1, Math.min(30, days || 1))} day(s) until the exam, one bloco per day.`;
  } else if (ctx.objetivo === "review") {
    out += `\n\nREVIEW MODE: The student already saw this content. Be direct, focus on the essentials, key formulas and quick practice.`;
  }
  if (ctx.modoResumo) {
    out += `\n\nQUICK SUMMARY MODE (CRITICAL): Write everything as SHORT bullet topics in ${lang}. Each bullet starts with a fitting emoji, max 2 short lines. ZERO jargon: if a technical term is unavoidable, explain it in plain words right after. Write for a 14-year-old student. NO dense paragraphs. In "demonstracoes", each "conceito" must be 3-5 short bullets instead of a long paragraph.`;
  }
  return out;
}

const sanitize = (str: string): string => str.replace(/[<>]/g, '').replace(/```/g, '').trim();

// === Sanitização matemática: corrige notações erradas vindas da IA ===
const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', 'n': 'ⁿ', 'i': 'ⁱ',
};
const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
  '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
};
const toSuperscript = (s: string) => s.split('').map(c => SUPERSCRIPT_MAP[c] ?? c).join('');
const toSubscript = (s: string) => s.split('').map(c => SUBSCRIPT_MAP[c] ?? c).join('');
function fixMathNotation(text: string): string {
  if (!text || typeof text !== 'string') return text;
  let out = text;
  out = out.replace(/\$\$([\s\S]+?)\$\$/g, '$1');
  out = out.replace(/\$([^$\n]+?)\$/g, '$1');
  out = out.replace(/\\\(([\s\S]+?)\\\)/g, '($1)');
  out = out.replace(/\\\[([\s\S]+?)\\\]/g, '($1)');
  out = out.replace(/\\cdot/g, '·').replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\pm/g, '±');
  out = out.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
  out = out.replace(/\^\{([^{}]+)\}/g, (_m, g1) => toSuperscript(g1));
  out = out.replace(/\^\(([^()]+)\)/g, (_m, g1) => toSuperscript(g1));
  out = out.replace(/\^([0-9+\-n]+)/g, (_m, g1) => toSuperscript(g1));
  out = out.replace(/_\{([0-9]+)\}/g, (_m, g1) => toSubscript(g1));
  out = out.replace(/_([0-9])/g, (_m, g1) => toSubscript(g1));
  return out;
}
function deepFixMath(value: any): any {
  if (typeof value === 'string') return fixMathNotation(value);
  if (Array.isArray(value)) return value.map(deepFixMath);
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const k of Object.keys(value)) out[k] = deepFixMath(value[k]);
    return out;
  }
  return value;
}

const toAnonUuid = async (input: string): Promise<string> => {
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

// === SUBJECT-SPECIFIC AI STYLES ===
// Simulates different AI personalities using specialized prompts per subject area
function getSubjectStyle(tema: string): { style: string; temperature: number } {
  const temaLower = tema.toLowerCase();
  
  // 🧮 Exatas - Copilot style (clear, logical, step-by-step)
  if (/matem[aá]tica|c[aá]lculo|estat[ií]stica|aritm[eé]tica|trigonometria|f[ií]sica|mec[aâ]nica|termodin|eletricidade|[oó]ptica|ondas|cin[eé]tica/.test(temaLower)) {
    return {
      style: `You are an extremely precise and logical tutor. Use step-by-step structured reasoning. Break complex problems into small, numbered sub-steps. Always show the mathematical reasoning chain. Use analogies with real-world engineering and technology. Be systematic and methodical like a senior engineer explaining to a junior.`,
      temperature: 0.3,
    };
  }
  
  // Álgebra - ChatGPT style (symbolic manipulation, abstract explanations)
  if (/[aá]lgebra|equa[cç][oõ]es|polin[oô]mio|matrizes|vetores|sistemas lineares/.test(temaLower)) {
    return {
      style: `You are an articulate and creative math tutor who excels at explaining abstract concepts. Use clear symbolic notation and walk through transformations step by step. Connect abstract algebra to practical patterns. Use multiple approaches to solve the same problem, showing the beauty of mathematical thinking.`,
      temperature: 0.4,
    };
  }
  
  // Geometria - Claude style (visual, spatial descriptions)
  if (/geometria|[aá]rea|per[ií]metro|volume|tri[aâ]ngulo|c[ií]rculo|esfera|prisma|pir[aâ]mide|plano cartesiano/.test(temaLower)) {
    return {
      style: `You are a visual-spatial expert who excels at describing geometric concepts through vivid mental imagery. Use rich spatial descriptions, relating shapes to everyday objects. Describe transformations as movements you can visualize. Be analytical yet descriptive, helping the student "see" the geometry in their mind.`,
      temperature: 0.35,
    };
  }
  
  // 🔬 Biologia - Gemini style (scientific synthesis, natural analogies)
  if (/biologia|c[eé]lula|gen[eé]tica|evolu[cç][aã]o|ecologia|bot[aâ]nica|zoologia|anatomia|fisiologia|microbiologia|bioqu[ií]mica|fotoss[ií]ntese|dna|rna/.test(temaLower)) {
    return {
      style: `You are a passionate biology educator who connects scientific concepts to the wonder of nature. Use vivid analogies comparing biological processes to familiar systems (e.g., cells as cities, DNA as blueprints). Synthesize complex information into clear narratives. Show how different biological systems interconnect.`,
      temperature: 0.4,
    };
  }
  
  // Química - Perplexity style (formulas, equations, quick references)
  if (/qu[ií]mica|[aá]tomo|mol[eé]cula|rea[cç][aã]o|tabela peri[oó]dica|liga[cç][oõ]es|[aá]cido|base|solu[cç][aã]o|estequiometria|orgânica|inorgânica/.test(temaLower)) {
    return {
      style: `You are a precise chemistry tutor focused on clarity with formulas and equations. Present chemical equations clearly formatted. Use quick-reference style explanations. Be direct and factual, providing practical examples of chemical reactions in daily life. Always balance equations and explain the "why" behind reactions.`,
      temperature: 0.3,
    };
  }
  
  // 📚 Literatura - ChatGPT style (creative, interpretive, metaphorical)
  if (/literatura|livro|poesia|romance|conto|autor|obra|leitura|narrativa|texto liter[aá]rio|machado|shakespeare|camões/.test(temaLower)) {
    return {
      style: `You are a literary scholar and creative thinker. Analyze texts with sensitivity to metaphor, symbolism, and narrative structure. Use evocative language to discuss literary works. Draw connections between literature and the human condition. Encourage critical thinking and personal interpretation. Be passionate about storytelling.`,
      temperature: 0.5,
    };
  }
  
  // História - Gemini style (chronological narratives, event connections)
  if (/hist[oó]ria|guerra|revolu[cç][aã]o|imp[eé]rio|civiliza[cç][aã]o|idade m[eé]dia|renascimento|coloniza|independ[eê]ncia|antiguidade/.test(temaLower)) {
    return {
      style: `You are a master historian who weaves engaging chronological narratives. Connect historical events to their causes and consequences, showing how one event leads to another. Use vivid descriptions of historical periods. Draw parallels between past and present. Organize information in clear timelines and cause-effect chains.`,
      temperature: 0.4,
    };
  }
  
  // Sociologia - Claude style (analytical, critical, reflective)
  if (/sociologia|sociedade|cultura|desigualdade|classe social|movimentos sociais|identidade|g[eê]nero|ra[cç]a|capitalismo|marx|durkheim|weber/.test(temaLower)) {
    return {
      style: `You are a thoughtful sociological analyst. Approach topics with critical thinking and reflexivity. Present multiple perspectives on social phenomena. Use data and real-world examples to support arguments. Encourage the student to question assumptions and think about power structures, social constructs, and systemic patterns.`,
      temperature: 0.45,
    };
  }
  
  // Filosofia - ChatGPT style (argumentative, abstract concepts)
  if (/filosofia|[eé]tica|moral|metaf[ií]sica|epistemologia|l[oó]gica|plat[aã]o|arist[oó]teles|kant|nietzsche|descartes|exist[eê]ncia/.test(temaLower)) {
    return {
      style: `You are a philosophical guide who explores abstract concepts with rigor and wonder. Present arguments and counter-arguments clearly. Use Socratic questioning to provoke thought. Break down complex philosophical ideas into accessible language while maintaining intellectual depth. Show how philosophy connects to everyday decisions.`,
      temperature: 0.5,
    };
  }
  
  // Geografia - Gemini style (descriptive, spatial, data-rich)
  if (/geografia|clima|relevo|popula[cç][aã]o|urbaniza[cç][aã]o|bioma|continente|pa[ií]s|regi[aã]o|cart|migra|globaliza/.test(temaLower)) {
    return {
      style: `You are a geography expert with a talent for spatial descriptions and regional comparisons. Use vivid descriptions of landscapes, climates, and human settlements. Present data clearly with comparisons. Connect physical geography to human activities. Show how natural resources shape economies and societies.`,
      temperature: 0.4,
    };
  }
  
  // Default - balanced approach
  return {
    style: `You are an expert educator who adapts to the subject matter. Be clear, engaging, and thorough. Use examples and analogies appropriate to the topic.`,
    temperature: 0.4,
  };
}

// === AI PROVIDERS ===
// Aggressive cascade across every Gemini free-tier model, rotating all API keys
// per model (see _shared/gemini-pool.ts) so effective RPM = models × keys.
const GEMINI_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.5-flash",
  "gemini-1.5-flash-8b",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
];


function parseAIJson(content: string): any {
  let cleaned = content.trim();
  if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);
  if (cleaned.endsWith("```")) cleaned = cleaned.slice(0, -3);
  cleaned = cleaned.trim();

  const start = cleaned.indexOf("{");
  if (start === -1) throw new Error("No JSON object found");
  cleaned = cleaned.slice(start);

  // Try direct parse first
  try { return JSON.parse(cleaned); } catch (_) { /* fall through to repair */ }

  // Depth-tracking repair: walk chars, track stack, handle truncation
  const stack: string[] = []; // '{', '[', '"'
  let escape = false;
  let lastSafe = -1; // index after last completed value at depth>=1
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const top = stack[stack.length - 1];
    if (top === '"') {
      if (escape) { escape = false; continue; }
      if (ch === "\\") { escape = true; continue; }
      if (ch === '"') { stack.pop(); lastSafe = i + 1; }
      continue;
    }
    if (ch === '"') { stack.push('"'); continue; }
    if (ch === "{") { stack.push("{"); continue; }
    if (ch === "[") { stack.push("["); continue; }
    if (ch === "}" || ch === "]") { stack.pop(); lastSafe = i + 1; continue; }
    if (ch === "," || ch === ":") continue;
    if (/\s/.test(ch)) continue;
    // primitive (number/bool/null) — include in safe boundary
    lastSafe = i + 1;
  }

  // Truncate to last safe boundary, drop trailing comma
  let repaired = lastSafe > 0 ? cleaned.slice(0, lastSafe) : cleaned;
  repaired = repaired.replace(/,\s*$/, "");

  // If we were inside a string when it cut off, close it
  // (rebuild stack from repaired text)
  const stack2: string[] = [];
  let esc2 = false;
  for (let i = 0; i < repaired.length; i++) {
    const ch = repaired[i];
    const top = stack2[stack2.length - 1];
    if (top === '"') {
      if (esc2) { esc2 = false; continue; }
      if (ch === "\\") { esc2 = true; continue; }
      if (ch === '"') stack2.pop();
      continue;
    }
    if (ch === '"') stack2.push('"');
    else if (ch === "{") stack2.push("{");
    else if (ch === "[") stack2.push("[");
    else if (ch === "}" || ch === "]") stack2.pop();
  }
  while (stack2.length) {
    const top = stack2.pop();
    if (top === '"') repaired += '"';
    else if (top === "{") { repaired = repaired.replace(/,\s*$/, "") + "}"; }
    else if (top === "[") { repaired = repaired.replace(/,\s*$/, "") + "]"; }
  }

  return JSON.parse(repaired);
}

// === SUBSCRIPTION CHECK ===
async function verifyPremiumStatus(supabaseClient: any, userId: string): Promise<boolean> {
  try {
    const { data: sub } = await supabaseClient
      .from('subscriptions').select('status, expires_at').eq('user_id', userId).maybeSingle();
    if (!sub) return false;
    return sub.status === 'active' && sub.expires_at && new Date(sub.expires_at) > new Date();
  } catch { return false; }
}

const languageMap: Record<string, string> = {
  "pt-BR": "Português (Brasil)", en: "English", es: "Español", fr: "Français",
  de: "Deutsch", it: "Italiano", ja: "日本語", zh: "中文", ru: "Русский",
};

function buildPrompt(tema: string, nivel: string, prazo: number, duvidas: string | null, idioma: string, isPremium: boolean, ctx: StudyContext = {}): string {
  const lang = languageMap[idioma] || "Português (Brasil)";
  const { style } = getSubjectStyle(tema);

  // The internal value "medio" actually means Graduação (undergrad) and "superior" means Pós-graduação.
  const levelCalibration: Record<string, string> = {
    fundamental1: "ELEMENTARY SCHOOL (ages 6-10). Simple language, intuitive examples.",
    fundamental2: "MIDDLE/HIGH SCHOOL (ages 11-17). ENEM-style content, algebra, basic geometry.",
    medio: "UNDERGRADUATE / GRADUAÇÃO (university — ENADE, vestibulares IME/ITA/Fuvest, OAB 1ª fase, engineering/medicine/law college). REAL exam-style depth: rigorous calculus, formal definitions, multi-step derivations, theorems with conditions. NEVER trivial.",
    vestibular: "VESTIBULAR at GRADUAÇÃO/PÓS difficulty (hardest Brazilian entrance exams: ITA, IME, Fuvest 2ª fase, Unicamp 2ª fase, UFRJ discursivas, olimpíadas OBM/OBF/OBQ, top medicine vestibulares). Use REAL past exam questions or faithful adaptations, citing the source as (BANCA ANO) e.g. (ITA 2019), (Fuvest 2022). Multi-step, multi-concept problems, traps in alternatives, full step-by-step solutions with every calculation shown. NEVER easy or ENEM-basic.",
    superior: "GRADUATE / PÓS-GRADUAÇÃO (Mestrado/Doutorado, MBA, residência, OAB 2ª fase, concursos federais top-tier, ANPAD, qualifying exams). EXTREMELY rigorous: formal proofs, research-paper-level analysis, advanced abstraction, critical synthesis.",
  };
  const nivelInstrucao = levelCalibration[nivel] || `Custom level: ${nivel}`;

  return `${style}

===== MANDATORY OUTPUT LANGUAGE =====
ABSOLUTE RULE: Every single string value in the JSON — titles, explanations, examples, questions, answers, hints, branch names, source descriptions, EVERYTHING — MUST be written in ${lang}.
This applies REGARDLESS of the language the user typed the topic in. If the topic below is written in another language (e.g. English, Russian, Chinese), you MUST first mentally translate it to ${lang} and then produce ALL output in ${lang}.
Do NOT mirror the topic's language. Do NOT mix languages. Output language = ${lang}. No exceptions.
=====================================

Respond ONLY in valid JSON, in ${lang}. Keep JSON keys in Portuguese exactly as shown (keys only — all VALUES in ${lang}).

Topic (translate to ${lang} internally if needed): ${tema}
Internal level code: "${nivel}"
ACADEMIC LEVEL CALIBRATION (CRITICAL): ${nivelInstrucao}
The content depth MUST strictly match this calibration. For graduação/pós-graduação use real exam-grade depth (ENADE, concursos, qualifying exams).
${duvidas ? `Specific questions (respond in ${lang}): ${duvidas}` : ""}
${buildContextInstructions(ctx, lang)}



Return this JSON structure:
{
  "objetivo": {"titulo": "string", "conteudo": "2 sentences"},
  "resumo": {"titulo": "string", "conteudo": "3-4 short emoji bullets, one idea per line, separated by newline characters"},
  "demonstracoes": {"titulo": "string", "passos": [{"numero": 1, "titulo": "string", "conceito": "3-5 short emoji bullets separated by newline characters. One idea per bullet: what it means, why it works, how to use it. Explain technical terms in everyday words. Preserve academic accuracy without dense paragraphs.", "exemplo": "One concrete worked example, split into short numbered steps separated by newline characters. Show calculations on separate lines and the final answer clearly."}]},
  "quadroNegro": {"titulo": "short topic-specific title in ${lang}", "esquema": {"tipo": "fluxo | ciclo | comparacao", "nos": [{"rotulo": "short specific concept in ${lang}", "detalhe": "one brief concrete fact in ${lang}"}]}, "linhas": [{"titulo": "short step label in ${lang}", "texto": "2-3 short lines of accurate topic-specific explanation or calculation in ${lang}"}], "conclusao": "one specific checked conclusion in ${lang}", "conta": {"titulo": "3-6 words in ${lang}", "enunciado": "the short numeric problem being solved, in ${lang}", "passos": [{"frase": "up to 12 words in ${lang}: what we do now", "conta": "ONE equation only", "foco": "the exact part of conta that just changed"}], "solucao": {"conta": "final answer with unit", "frase": "up to 10 words in ${lang}"}}, "explorador": {"modelo": "one id from the list or omit", "valores": {}}},
  "exercicios": {"titulo": "string", "lista": [{"nivel": "string", "pergunta": "string", "resposta": "string", "explicacao": "1 sentence"}]},
  "errosComuns": {"titulo": "string", "lista": [{"erro": "string", "comoEvitar": "string"}]},
  "mapaVisual": {"titulo": "string", "temaCentral": "string", "ramos": [{"nome": "string", "icone": "emoji", "cor": "string", "subitens": ["string"]}]},
  "fontes": {"titulo": "string", "consultas": ["string"], "sites": [{"nome": "string", "termoBusca": "string", "descricao": "string"}]}
  ${isPremium ? `,"videosRecomendados": {"titulo": "string", "lista": [{"titulo": "string", "canal": "string", "descricao": "string", "termoBusca": "string"}]},
  "imagensIlustrativas": {"titulo": "string", "lista": [{"descricao": "string"}]}` : ""}
}

Rules:
- ${isPremium ? "5 steps, 6 exercises, 4 errors, 6 branches" : "3 steps, 3 exercises, 2 errors, 4 branches"}
- ALWAYS create quadroNegro for EVERY subject, including language, literature, humanities, arts and physical education. It is the FIRST thing the student sees. Make it a detailed visual teaching board about THIS precise topic, not a generic diagram. Include 4-6 ordered lines (2-3 when "conta" exists), each explaining one concept or reasoning step in 2-3 short lines, with a concrete example when appropriate. For math/science, use a real worked example: first explain EVERY symbol and unit in simple words, then show the general formula on its OWN LINE, the substitution with real numbers on its OWN LINE, and the answer with units on its OWN LINE. Separate those lines with newline characters inside "texto". Every division MUST surround the WHOLE denominator with parentheses: x = (-b ± √Δ) ÷ (2 × a), never x = (-b ± √Δ) / 2a; in numeric substitutions write ÷ (2 × 1), not / 2(1). Separate the plus and minus solutions into their OWN LINES. Every line containing an equals sign must be an equation only, not an instruction such as "Calcule Δ = ...". Explain in simple words WHY each operation is done in a separate sentence. Check the answer by substitution or verification. Do not put several equal signs or calculations into one dense line; never use unexplained symbols. Use plain readable notation, not LaTeX or code. For non-numeric subjects, use real examples and specific facts in a cause → process → result or comparison scheme, without inventing formulas. Include "esquema" with 3-5 concise topic-specific nodes and useful details: "fluxo" for sequences/arguments, "ciclo" only for actual cycles, "comparacao" for contrasts. Nodes must visually explain the same facts as the lines, not decorative placeholders. Keep words short enough for mobile, but preserve important details in the lines. Never invent a historical fact, scientific value, citation or formula.
- WORKED CALCULATION ("quadroNegro.conta"): ONLY when the topic involves calculation (math, physics, chemistry, statistics, finance); OMIT it entirely for other subjects. Drawn big on the board, so it is mostly MATH and almost no text. 3-7 steps: general formula first, then substitute the numbers, then simplify ONE thing per step. "conta" holds only the equation, no words (units are fine). "foco" must be copied character by character from that same "conta". Write division as (a)/(b) with parentheses around the whole numerator and denominator. "solucao.conta" is the final answer and must follow from the last step. Recalculate every step before answering; the numbers must be correct. Do NOT repeat this calculation in "linhas": when "conta" exists, "linhas" has only 2-3 short lines explaining the idea and the symbols.
- INTERACTIVE MODEL ("quadroNegro.explorador"): only if one of these models truly matches the topic, otherwise OMIT it: pitagoras(a,b), quadratica(a,b,c), afim(a,b), exponencial(b,x), logaritmo(n,x), porcentagem(p,t), fracao(n,d), retangulo(b,h), triangulo(b,h), circulo(r), velocidade(v,t), segunda_lei(m,a), ohm(V,R), seno(g), regra_de_tres(a,b,c). "valores" are plain numbers, the same ones used in "conta" when possible.
- VISUAL-FIRST FOR ALL LEVELS AND MODES: No dense paragraphs. Use short emoji bullets with one idea per line (aim for 20 words per bullet). Separate bullets and example steps with newline characters inside JSON string values. Keep titles brief. Use cause → process → result when useful, and the existing mapaVisual and quadroNegro for diagrams. Academic difficulty means rigorous reasoning, NOT long prose: preserve every required calculation, condition and verification in separate short steps. End the summary with ONE short question offering a concrete next step. Do not repeat the same explanation across sections.
- Respond ONLY in ${lang}, even if the topic is written in another language. Translate the topic internally and produce ALL prose in ${lang}.
- NARROW EXCEPTION (only when the topic explicitly asks to LEARN vocabulary/phrases in a foreign language, e.g. "aprender palavras em russo"): keep only the specific vocabulary tokens being taught in their original script; ALL surrounding explanations, titles, translations, and instructions still MUST be in ${lang}.

- MATH NOTATION (MANDATORY): NEVER use LaTeX. NEVER use "$", "$$", "\\(", "\\)", "\\[", "\\]". For powers use Unicode superscripts directly: x², x³, x⁴, xⁿ (NEVER "x^2" nor "x**2"). For subscripts use x₁, x₂, H₂O. Square root: √(x). Fractions: (a)/(b). Multiplication: × or ·. Division: ÷. Use normal parentheses ( and ), NEVER "$" as a delimiter. Symbols: π θ α β Δ ≤ ≥ ≠ ≈ ∞.
- BOARD QUALITY CHECK: A numeric math topic's "quadroNegro.conta" MUST contain at least one COMPLETE worked numeric example, not only symbolic formulas or instructions to calculate. E.g. for a quadratic use x² − 5x + 6 = 0, then a = 1, b = −5, c = 6; Δ = 25 − 24 = 1; x₁ = (5 + 1) ÷ 2 = 3; x₂ = (5 − 1) ÷ 2 = 2; verify each root in the original equation. Explain the meaning of ± as two separate results. For other math topics invent a SIMPLE valid numeric example and show the intermediate values and units when applicable. If space is tight, shorten other fields, never omit the numeric worked example. Do not label an equation as a calculation unless it actually substitutes numbers and reaches a result.
- OUTPUT MUST NEVER contain HTML/XML tags, pseudo-tags or unbalanced bracket runs like "<>", "<<>>", "<><>", ">>>", "<eq>", "<math>", "<br>", "<p>", "</p>". Plain readable text only.
- ONLY output JSON, no extra text.`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    let userId: string | null = null;
    let isPremium = false;

    const serviceClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');

    if (authHeader?.startsWith('Bearer ')) {
      const supabaseClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        { global: { headers: { Authorization: authHeader } } }
      );
      const { data: { user: authUser }, error: authError } = await supabaseClient.auth.getUser();
      if (!authError && authUser) {
        userId = authUser.id;
        isPremium = await verifyPremiumStatus(supabaseClient, userId);
      }
    }

    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || req.headers.get('cf-connecting-ip')
      || req.headers.get('x-real-ip')
      || req.headers.get('user-agent')
      || 'unknown';
    const rateLimitId = userId || await toAnonUuid(`anon_${clientIp}`);
    const maxRequests = isPremium ? 240 : (userId ? 180 : 900);
    const { data: isAllowed } = await serviceClient.rpc('check_rate_limit', {
      _user_id: rateLimitId, _endpoint: 'generate-study-content', _max_requests: maxRequests, _window_minutes: 1,
    });

    if (isAllowed === false) {
      return new Response(JSON.stringify({ error: 'Muitas requisições ao mesmo tempo. Tente novamente em alguns segundos.' }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "2" } });
    }

    let rawBody;
    try { rawBody = await req.json(); } catch {
      return new Response(JSON.stringify({ error: 'Dados inválidos.' }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (typeof rawBody.prazo === 'string') rawBody.prazo = parseInt(rawBody.prazo, 10);

    const validationResult = requestSchema.safeParse(rawBody);
    if (!validationResult.success) {
      return new Response(JSON.stringify({ error: 'Dados inválidos.' }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { tema, nivel, prazo, duvidas, idioma, imagemBase64, rapido, objetivo, dataProva, notaAlvo, modoResumo } = validationResult.data;
    const perfil = parseStudentProfile(validationResult.data.perfil);
    const imageAnalysisInstruction = imagemBase64
      ? `\n\nIMPORTANT: An image was provided. ${tema === 'Análise da imagem enviada' || nivel === 'auto' ? 'The user did NOT provide a topic, level or deadline — INFER the topic and appropriate education level FROM the image content itself, then build the entire study material around what you see in the image.' : ''} Analyze the image carefully. If it contains exercises or questions, SOLVE each one step by step. Include in the JSON an additional field "analiseImagem" with this structure:
"analiseImagem": {
  "titulo": "Análise da Imagem",
  "descricao": "Brief description of what the image contains",
  "exerciciosIdentificados": [{"numero": 1, "enunciado": "original question from image", "resolucao": "step by step solution", "explicacao": "why this is the answer"}],
  "conceitosExtraidos": ["concept1", "concept2"],
  "observacoes": "any additional notes about the image content"
}
If the image contains exercises, the "exerciciosIdentificados" array MUST have the solved exercises. If no exercises, omit that field but still include "conceitosExtraidos" with concepts visible in the image. Your text must still follow the JSON format strictly.`
      : "";

    const prompt = buildPrompt(sanitize(tema), sanitize(nivel), prazo, duvidas ? sanitize(duvidas) : null, idioma, isPremium, { objetivo, dataProva, notaAlvo, modoResumo }) + studentProfileInstruction(perfil) + imageAnalysisInstruction;
    const { temperature } = getSubjectStyle(tema);
    
    const maxTokens = rapido ? 5000 : (isPremium ? 9000 : 6000);

    const geminiKeys = getGeminiKeys();
    let content: string | null = null;
    let lastStatus = 0;


    // === CACHE LOOKUP (24h) — só quando não houve imagem ===
    let cacheKey: string | null = null;
    if (!imagemBase64) {
      const keyInput = JSON.stringify({ tema, nivel, prazo, duvidas, idioma, isPremium, boardVersion: 7, objetivo, modoResumo, dataProva, notaAlvo, perfil });
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(keyInput));
      cacheKey = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");

      const { data: cached } = await serviceClient
        .from('ai_response_cache')
        .select('response')
        .eq('cache_key', cacheKey)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (cached?.response) {
        console.log('[Cache] HIT', cacheKey.slice(0, 12));
        return new Response(JSON.stringify(cached.response), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      console.log('[Cache] MISS', cacheKey.slice(0, 12));
    }

    const poolResult = await callGeminiPool({
      models: GEMINI_MODELS,
      keys: geminiKeys,
      prompt,
      maxTokens,
      temperature,
      imagemBase64,
      label: "StudyContent",
      race: rapido ? 4 : (isPremium ? 4 : 1),
      // Sem "pensamento" nos modelos 2.5: responde mais rápido e não corta o JSON.
      noThinking: true,
      accept: (text) => { try { parseAIJson(text); return true; } catch { return false; } },
    });
    content = poolResult.text;
    lastStatus = poolResult.lastStatus;


    if (!content) {
      if (lastStatus === 429) {
        return new Response(JSON.stringify({ error: "Gemini está no limite agora. Tente novamente em alguns segundos." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "2" } });
      }
      return new Response(JSON.stringify({ error: "Serviço indisponível. Tente novamente." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let studyContent;
    try { studyContent = parseAIJson(content); } catch {
      console.error("JSON parse error:", content.slice(-200));
      return new Response(JSON.stringify({ error: "Erro ao processar resposta." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    studyContent = deepFixMath(studyContent);

    // === CACHE SAVE (24h) ===
    if (cacheKey) {
      Promise.resolve(
        serviceClient
          .from('ai_response_cache')
          .upsert({
            cache_key: cacheKey,
            endpoint: 'generate-study-content',
            response: studyContent,
            expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          }, { onConflict: 'cache_key' })
      )
        .then(() => console.log('[Cache] SAVED', cacheKey!.slice(0, 12)))
        .catch((e: any) => console.error('[Cache] save failed:', e?.message));
    }

    return new Response(JSON.stringify(studyContent), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: "Erro ao gerar conteúdo." }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
