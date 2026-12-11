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

// Primeira pergunta pré-carregada enquanto o aluno ainda está na tela "Pronto para focar?".
const prefetched = new Map<string, Promise<SessionQuestion>>();
const firstKey = (p: Pick<BaseParams, "tema" | "nivel" | "idioma">) => `||`;

export function prefetchFirstQuestion(p: BaseParams) {
  const key = firstKey(p);
  if (!p.tema || prefetched.has(key)) return;
  const job = generateQuestion({ ...p, numero: 1, anteriores: [] });
  job.catch(() => prefetched.delete(key));
  prefetched.set(key, job);
}

export async function fetchQuestion(p: BaseParams): Promise<SessionQuestion> {
  if (p.numero === 1) {
    const key = firstKey(p);
    const ready = prefetched.get(key);
    if (ready) { prefetched.delete(key); try { return await ready; } catch { /* gera de novo */ } }
  }
  return generateQuestion(p);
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
      correta: typeof d.correta === "boolean" ? d.correta : nota >= 6,
      feedback: String(d.feedback || ""),
      respostaModelo: String(d.respostaModelo || ""),
      proximaPergunta: String(d.proximaPergunta || ""),
      proximaDica: String(d.proximaDica || ""),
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
