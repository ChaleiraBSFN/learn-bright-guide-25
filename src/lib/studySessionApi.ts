import { sanitizeFigure, type QuestionFigure } from "@/lib/questionFigure";
import { supabase } from "@/integrations/supabase/client";
import { normalizeAnalysis, type PhotoAnalysis } from "@/lib/photoStudy";

export interface SessionQuestion {
  pergunta: string;
  dica: string;
  /** gráfico ou tabela que a pergunta cita (desenhado pelo site) */
  figura?: QuestionFigure | null;
}

export interface SessionEvaluation {
  nota: number;
  correta: boolean;
  feedback: string;
  respostaModelo: string;
  /** o essencial em 1 frase; acertar isso já vale nota 7 ou mais */
  respostaBreve?: string;
  proximaPergunta: string;
  proximaDica: string;
  /** Só vem para assinantes Pro (decidido no servidor). */
  melhorar?: string;
  conceitos?: string[];
}

interface BaseParams {
  tema: string;
  /** Matéria escolhida na rotina (ex.: "Matemática"). */
  materia?: string;
  nivel: string;
  idioma: string;
  anteriores: string[];
  numero: number;
  /** Perguntas de uma foto do aluno que servem de modelo para exercícios novos. */
  referencias?: string[];
}

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`;
  return headers;
}

function pickJson(text: string): any {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

/**
 * Plano B: enquanto a função "study-session" não estiver publicada,
 * usa o chat do Buddy pedindo a resposta em JSON.
 */
async function viaChat(prompt: string, idioma: string): Promise<any> {
  const res = await fetch(`${FN_URL}/chat-buddy`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({ messages: [{ role: "user", text: prompt }], idioma }),
  });
  if (!res.ok) throw new Error("Não consegui falar com o Buddy agora. Tente de novo.");
  const text = await res.text();
  const data = pickJson(text);
  if (!data) throw new Error("O Buddy respondeu num formato inesperado. Tente de novo.");
  return data;
}

// Lembra que a função dedicada não está publicada, para não pagar um 404 em toda pergunta.
let sessionFnMissing = (() => { try { return sessionStorage.getItem("lb_session_fn_missing") === "1"; } catch { return false; } })();
const markMissing = () => { sessionFnMissing = true; try { sessionStorage.setItem("lb_session_fn_missing", "1"); } catch { /* */ } };

async function callSession(body: Record<string, unknown>): Promise<any | null> {
  if (sessionFnMissing) return null;
  try {
    const res = await fetch(`${FN_URL}/study-session`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify(body),
    });
    if (res.status === 404) { markMissing(); return null; } // função ainda não publicada
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error || "Falha ao gerar pergunta.");
    return data;
  } catch (e) {
    // CORS/rede quando a função não existe também caem aqui
    if (e instanceof TypeError) { markMissing(); return null; }
    throw e;
  }
}

const avoidList = (anteriores: string[]) =>
  anteriores.length ? ` Não repita estas perguntas: ${anteriores.join(" | ")}.` : "";

// ===== Perguntas em até ~2,5 s =====
// 1) A pergunta seguinte já começa a ser gerada assim que a atual aparece (warmQuestion).
// 2) Se a IA não responder dentro do orçamento, sai na hora uma pergunta aberta sobre o tema
//    (a correção continua sendo feita pela IA), e a resposta da IA que chegar depois
//    fica guardada para ser a próxima pergunta.
const QUESTION_BUDGET_MS = 2500;
const firstKey = (p: Pick<BaseParams, "tema" | "nivel" | "idioma" | "referencias">) =>
  `${p.tema.trim().toLowerCase()}|${p.nivel}|${p.idioma}|${(p.referencias ?? []).join("|").slice(0, 200)}`;
const pending = new Map<string, Promise<SessionQuestion>>();
const spares = new Map<string, SessionQuestion[]>();

export function warmQuestion(p: BaseParams) {
  if (!p.tema) return;
  const k = `${firstKey(p)}#${p.numero}`;
  if (pending.has(k)) return;
  const job = generateQuestion(p);
  job.catch(() => pending.delete(k));
  pending.set(k, job);
}

export function prefetchFirstQuestion(p: BaseParams) {
  warmQuestion({ ...p, numero: 1, anteriores: [] });
}

const TEMPLATES: Record<string, Array<[string, string]>> = {
  pt: [
    ["Explique com suas palavras o que é {t}, como se fosse para um colega.", "Comece pela ideia principal, depois dê um detalhe."],
    ["Dê um exemplo do dia a dia em que {t} aparece e explique por quê.", "Pense em algo que você já viu ou viveu."],
    ["Qual é a ideia mais importante de {t}? Justifique em poucas frases.", "Se tivesse que resumir em uma frase, qual seria?"],
    ["Que erro alguém iniciante costuma cometer sobre {t}? Como evitá-lo?", "Pense no que confunde mais nesse assunto."],
    ["Como {t} se relaciona com outro assunto que você já estudou?", "Procure uma causa, consequência ou semelhança."],
    ["Por que {t} é importante? Dê pelo menos um motivo concreto.", "Pense em onde isso é usado na prática."],
    ["Descreva as etapas ou partes principais de {t}.", "Liste na ordem em que acontecem."],
    ["Se você tivesse que ensinar {t} em 1 minuto, o que diria?", "Use uma comparação simples."],
  ],
  en: [
    ["Explain in your own words what {t} is, as if to a classmate.", "Start with the main idea, then add one detail."],
    ["Give an everyday example where {t} shows up and explain why.", "Think of something you have seen or done."],
    ["What is the most important idea about {t}? Justify briefly.", "If you had one sentence, what would it be?"],
    ["What mistake do beginners make about {t}? How to avoid it?", "Think about what is most confusing."],
    ["Why does {t} matter? Give at least one concrete reason.", "Think about where it is used in practice."],
    ["Describe the main steps or parts of {t}.", "List them in order."],
  ],
  es: [
    ["Explica con tus palabras qué es {t}, como si fuera para un compañero.", "Empieza por la idea principal y añade un detalle."],
    ["Da un ejemplo cotidiano donde aparezca {t} y explica por qué.", "Piensa en algo que hayas visto o vivido."],
    ["¿Cuál es la idea más importante de {t}? Justifica brevemente.", "Si tuvieras una sola frase, ¿cuál sería?"],
    ["¿Qué error suelen cometer los principiantes sobre {t}?", "Piensa en lo que más confunde."],
    ["¿Por qué es importante {t}? Da al menos una razón concreta.", "Piensa dónde se usa en la práctica."],
    ["Describe las etapas o partes principales de {t}.", "Enuméralas en orden."],
  ],
};

export const isExactSubject = (materia = "", tema = "") =>
  /matem|f[ií]sic|qu[ií]mic|estat|financ|geometr|[aá]lgebr|c[aá]lcul|equa[cç]|fun[cç][aã]o|porcent|juros|math|physic|chemi/i.test(`${materia} ${tema}`);

// Perguntas reserva de exatas: pedem um exemplo numérico resolvido.
const CALC_TEMPLATES: Record<string, Array<[string, string]>> = {
  pt: [
    ["Invente um exemplo numérico de {t} e resolva passo a passo, mostrando a conta.", "Escolha números simples e escreva cada etapa."],
    ["Monte e resolva um exercício curto de {t} com números. Qual é o resultado?", "Escreva a fórmula antes de substituir os valores."],
    ["Mostre com uma conta como {t} funciona, usando valores que você escolher.", "Indique a unidade no resultado, se houver."],
  ],
  en: [
    ["Make up a numeric example of {t} and solve it step by step, showing the math.", "Pick simple numbers and write each step."],
    ["Create and solve a short {t} problem with numbers. What is the result?", "Write the formula before plugging in values."],
  ],
  es: [
    ["Inventa un ejemplo numérico de {t} y resuélvelo paso a paso, mostrando la cuenta.", "Elige números sencillos y escribe cada paso."],
    ["Plantea y resuelve un ejercicio corto de {t} con números. ¿Cuál es el resultado?", "Escribe la fórmula antes de sustituir los valores."],
  ],
};

function templateQuestion(p: BaseParams): SessionQuestion {
  const lang = p.idioma?.startsWith("en") ? "en" : p.idioma?.startsWith("es") ? "es" : "pt";
  // Em exatas, perguntas pares viram cálculo.
  const list = isExactSubject(p.materia, p.tema) && p.numero % 2 === 0 ? CALC_TEMPLATES[lang] : TEMPLATES[lang];
  const fill = (s: string) => s.replace("{t}", p.tema.trim());
  const unused = list.filter(([q]) => !p.anteriores.includes(fill(q)));
  const pool = unused.length ? unused : list;
  const [q, d] = pool[(p.numero - 1 + pool.length) % pool.length];
  return { pergunta: fill(q), dica: d };
}

export async function fetchQuestion(p: BaseParams, budgetMs = QUESTION_BUDGET_MS): Promise<SessionQuestion> {
  const key = firstKey(p);
  const spare = spares.get(key);
  while (spare?.length) {
    const q = spare.shift()!;
    if (!p.anteriores.includes(q.pergunta)) return q;
  }
  const k = `${key}#${p.numero}`;
  const job = pending.get(k) ?? generateQuestion(p);
  pending.delete(k);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((r) => { timer = setTimeout(() => r(null), budgetMs); });
  const won = await Promise.race([job.catch(() => null), timeout]);
  clearTimeout(timer);
  if (won) return won;
  job.then((q) => spares.set(key, [...(spares.get(key) ?? []), q].slice(-3))).catch(() => { /* fica com o modelo */ });
  return templateQuestion(p);
}
async function generateQuestion(p: BaseParams): Promise<SessionQuestion> {
  const data = await callSession({ action: "question", ...p });
  if (data?.pergunta) return { pergunta: data.pergunta, dica: data.dica || "", figura: sanitizeFigure(data.figura) };

  const fb = await viaChat(
    `IGNORE o formato de tópicos. Responda SOMENTE com um JSON puro, sem markdown: {"pergunta":"...","dica":"..."}. Não cite gráficos nem tabelas: escreva os dados no enunciado. ` +
      `Crie a pergunta nº ${p.numero} de uma sessão de estudo sobre "${p.materia ? `${p.materia} — ` : ""}${p.tema}" (nível ${p.nivel}): curta, que teste entendimento, respondível em até 4 frases. A dica tem até 15 palavras e não entrega a resposta.` +
      (isExactSubject(p.materia, p.tema) && p.numero % 2 === 0 ? ` Esta pergunta deve ser um CÁLCULO com números concretos no enunciado e resposta numérica (com unidade, se houver).` : "") +
      (p.referencias?.length ? ` Siga o estilo e o nível destas perguntas do aluno, mas crie uma NOVA (mude números e situação): ${p.referencias.join(" | ")}.` : "") +
      avoidList(p.anteriores),
    p.idioma,
  );
  if (!fb?.pergunta) throw new Error("Não consegui criar a pergunta. Tente de novo.");
  return { pergunta: String(fb.pergunta), dica: String(fb.dica || "") };
}

const CORRECT_LANGS = ["pt-BR", "en", "es", "fr", "de", "it", "ja", "zh", "ru"];

export async function evaluateAnswer(
  p: BaseParams & { pergunta: string; resposta: string },
  opts: { withNext?: boolean } = {},
): Promise<SessionEvaluation> {
  const withNext = opts.withNext ?? true;
  const data = await callSession({ action: "evaluate", ...p, semProxima: !withNext });
  const normalize = (d: any): SessionEvaluation => {
    const nota = Math.max(0, Math.min(10, Math.round(Number(d.nota) || 0)));
    return {
      nota,
      correta: nota >= 7, // regra do site: nota 7 ou mais conta como acerto
      feedback: String(d.feedback || ""),
      respostaBreve: d.respostaBreve ? String(d.respostaBreve).slice(0, 400) : undefined,
      respostaModelo: String(d.respostaModelo || ""),
      proximaPergunta: String(d.proximaPergunta || ""),
      proximaDica: String(d.proximaDica || ""),
      melhorar: d.melhorar ? String(d.melhorar).slice(0, 600) : undefined,
      conceitos: Array.isArray(d.conceitos) ? d.conceitos.slice(0, 3).map((c: unknown) => String(c).slice(0, 60)) : undefined,
    };
  };
  if (data && "nota" in data) return normalize(data);

  // Plano B rápido: corretor dedicado (já publicado) — só corrige, sem criar pergunta.
  try {
    const res = await fetch(`${FN_URL}/correct-exercise`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({
        pergunta: p.pergunta.slice(0, 2000),
        respostaUsuario: (p.resposta || "(em branco)").slice(0, 5000),
        respostaEsperada: `Avalie pelo conhecimento correto sobre "${p.tema}" para o nível ${p.nivel}. Se a resposta tiver a ideia central correta, mesmo curta e com palavras simples, dê nota 7 ou mais. Se envolver cálculo, confira a conta e o resultado.`,
        idioma: CORRECT_LANGS.includes(p.idioma) ? p.idioma : "pt-BR",
      }),
    });
    const c = res.ok ? await res.json().catch(() => null) : null;
    if (c && "nota" in c) {
      return normalize({ nota: c.nota, feedback: c.feedback, respostaModelo: c.correcao || "" });
    }
  } catch { /* cai no chat */ }

  const fb = await viaChat(
    `IGNORE o formato de tópicos. Responda SOMENTE com um JSON puro, sem markdown, no formato ` +
      `{"nota":0-10,"correta":true|false,"feedback":"2 a 3 frases","respostaBreve":"o essencial em 1 frase curta","respostaModelo":"resposta completa em até 4 frases"${withNext ? ',"proximaPergunta":"...","proximaDica":"..."' : ""}}. ` +
      `Corrija com gentileza a resposta de um estudante (nível ${p.nivel}) sobre "${p.tema}". Se a resposta tiver a ideia central da resposta breve, mesmo simples, a nota é no mínimo 7. ` +
      `Pergunta: "${p.pergunta}". Resposta do estudante: "${p.resposta || "(em branco)"}". ` +
      (withNext ? `Depois crie a próxima pergunta (nº ${p.numero + 1}), um pouco mais difícil.` + avoidList(p.anteriores) : ""),
    p.idioma,
  );
  return normalize(fb);
}

// ===== Estudo por foto =====
const PHOTO_PROMPT =
  'IGNORE o formato de tópicos. Responda SOMENTE com um JSON puro, sem markdown: {"tema":"tema curto","materia":"matéria","descricao":"1 frase sobre a foto","conceitos":["..."],"perguntas":[{"enunciado":"...","dica":"..."}]}. ' +
  "Leia todas as perguntas ou exercícios da foto, na ordem, transcrevendo cada enunciado fielmente (com números, unidades e alternativas). " +
  "Para cada uma, uma dica de até 20 palavras que não entrega a resposta. Se a foto só tiver teoria, crie de 3 a 5 perguntas sobre ela. No máximo 12 perguntas.";

/**
 * Lê a foto do material (data URL já reduzida) e devolve tema e perguntas.
 * Se a função da rotina ainda não sabe analisar fotos, usa o chat do Buddy, que já aceita imagens.
 */
export async function analyzePhoto(imagem: string, nivel: string, idioma: string): Promise<PhotoAnalysis> {
  let raw: unknown = null;
  try {
    raw = await callSession({ action: "analyze", imagem, nivel, idioma });
  } catch (e) {
    if (e instanceof Error && !/inválid/i.test(e.message)) throw e; // versão antiga da função recusa a ação nova
  }
  let analysis = normalizeAnalysis(raw);
  if (!analysis) {
    const m = imagem.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
    if (!m) throw new Error("Envie uma foto em JPG, PNG ou WEBP.");
    const res = await fetch(`${FN_URL}/chat-buddy`, {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({ messages: [{ role: "user", text: PHOTO_PROMPT, images: [{ mimeType: m[1], data: m[2] }] }], idioma }),
    });
    if (!res.ok) throw new Error("Não consegui falar com o Buddy agora. Tente de novo.");
    analysis = normalizeAnalysis(pickJson(await res.text()));
  }
  if (!analysis) throw new Error("Não consegui entender a foto. Tente uma foto mais nítida.");
  return analysis;
}
