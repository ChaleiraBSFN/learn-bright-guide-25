import { supabase } from "@/integrations/supabase/client";

export interface SessionQuestion {
  pergunta: string;
  dica: string;
}

export interface SessionEvaluation {
  nota: number;
  correta: boolean;
  feedback: string;
  respostaModelo: string;
  proximaPergunta: string;
  proximaDica: string;
  /** Só vem para assinantes Pro (decidido no servidor). */
  melhorar?: string;
  conceitos?: string[];
}

interface BaseParams {
  tema: string;
  nivel: string;
  idioma: string;
  anteriores: string[];
  numero: number;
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
const firstKey = (p: Pick<BaseParams, "tema" | "nivel" | "idioma">) => `${p.tema.trim().toLowerCase()}|${p.nivel}|${p.idioma}`;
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

function templateQuestion(p: BaseParams): SessionQuestion {
  const lang = p.idioma?.startsWith("en") ? "en" : p.idioma?.startsWith("es") ? "es" : "pt";
  const list = TEMPLATES[lang];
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
  if (data?.pergunta) return { pergunta: data.pergunta, dica: data.dica || "" };

  const fb = await viaChat(
    `IGNORE o formato de tópicos. Responda SOMENTE com um JSON puro, sem markdown: {"pergunta":"...","dica":"..."}. ` +
      `Crie a pergunta nº ${p.numero} de uma sessão de estudo sobre "${p.tema}" (nível ${p.nivel}): curta, que teste entendimento, respondível em até 4 frases. A dica tem até 15 palavras e não entrega a resposta.` +
      avoidList(p.anteriores),
    p.idioma,
  );
  if (!fb?.pergunta) throw new Error("Não consegui criar a pergunta. Tente de novo.");
  return { pergunta: String(fb.pergunta), dica: String(fb.dica || "") };
}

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
      respostaModelo: String(d.respostaModelo || ""),
      proximaPergunta: String(d.proximaPergunta || ""),
      proximaDica: String(d.proximaDica || ""),
      melhorar: d.melhorar ? String(d.melhorar).slice(0, 600) : undefined,
      conceitos: Array.isArray(d.conceitos) ? d.conceitos.slice(0, 3).map((c: unknown) => String(c).slice(0, 60)) : undefined,
    };
  };
  if (data && "nota" in data) return normalize(data);

  const fb = await viaChat(
    `IGNORE o formato de tópicos. Responda SOMENTE com um JSON puro, sem markdown, no formato ` +
      `{"nota":0-10,"correta":true|false,"feedback":"2 a 3 frases","respostaModelo":"até 3 frases"${withNext ? ',"proximaPergunta":"...","proximaDica":"..."' : ""}}. ` +
      `Corrija com gentileza a resposta de um estudante (nível ${p.nivel}) sobre "${p.tema}". ` +
      `Pergunta: "${p.pergunta}". Resposta do estudante: "${p.resposta || "(em branco)"}". ` +
      (withNext ? `Depois crie a próxima pergunta (nº ${p.numero + 1}), um pouco mais difícil.` + avoidList(p.anteriores) : ""),
    p.idioma,
  );
  return normalize(fb);
}
