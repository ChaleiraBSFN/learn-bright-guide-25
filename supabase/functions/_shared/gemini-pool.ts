import { resolveGeminiModel } from "./gemini-models.ts";
// Shared Gemini free-tier throughput pool.
// Strategy: for each model (fastest first), try every API key in round-robin order,
// skipping key+model pairs that were rate-limited recently (per-isolate cooldown).
// Keys in the same Google project share quotas; rotating keys does not multiply them.

const cooldowns = new Map<string, number>();
let cursor = 0;

const COOLDOWN_MS = 45_000;

export function getGeminiKeys(): string[] {
  return [
    Deno.env.get("GOOGLE_GEMINI_API_KEY"),
    Deno.env.get("GOOGLE_GEMINI_API_KEY_2"),
    Deno.env.get("GOOGLE_GEMINI_API_KEY_3"),
    Deno.env.get("GOOGLE_GEMINI_API_KEY_4"),
    Deno.env.get("GOOGLE_GEMINI_API_KEY_5"),
  ].filter((key): key is string => Boolean(key)).filter((key, index, all) => all.indexOf(key) === index);
}

function pairId(key: string, model: string) {
  return `${key.slice(-6)}:${model}`;
}

function isCooling(key: string, model: string) {
  const until = cooldowns.get(pairId(key, model));
  return !!until && until > Date.now();
}

function markCooling(key: string, model: string) {
  cooldowns.set(pairId(key, model), Date.now() + COOLDOWN_MS);
}

export interface GeminiCallOptions {
  models: string[];
  keys: string[];
  prompt: string;
  maxTokens: number;
  temperature?: number;
  imagemBase64?: string | null;
  jsonMode?: boolean;
  timeoutMs?: number;
  label?: string;
  /**
   * Premium priority: number of key/model pairs to call in parallel.
   * The first successful answer wins, cutting perceived latency a lot.
   */
  race?: number;
  /** Desliga o "pensamento" nos modelos gemini-2.5 (os outros seguem como estão). */
  noThinking?: boolean;
  /** Quanto os modelos gemini-3 "pensam" antes de responder; sem isso vale o padrão de cada um. */
  thinkingLevel?: "low" | "medium";
  /**
   * Diz se a resposta serve (ex.: JSON válido e completo). Uma resposta recusada,
   * ou cortada no limite de tokens, não vence a corrida: o pool tenta outro par.
   */
  accept?: (text: string) => boolean;
  /** Avisa o resultado de cada tentativa (para medir tempo e falhas). */
  onTry?: (model: string, status: number, ms: number) => void;
}

export interface GeminiCallResult {
  text: string | null;
  lastStatus: number;
}

function buildParts(prompt: string, imagemBase64?: string | null) {
  const parts: any[] = [{ text: prompt }];
  if (imagemBase64) {
    let mimeType = "image/jpeg";
    let data = imagemBase64;
    if (imagemBase64.startsWith("data:")) {
      const m = imagemBase64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
      if (m && m.length === 3) {
        mimeType = m[1];
        data = m[2];
      }
    }
    parts.push({ inlineData: { mimeType, data } });
  }
  return parts;
}

function safeAccept(accept: (text: string) => boolean, text: string) {
  try { return accept(text); } catch { return false; }
}

/**
 * Calls Gemini rotating across all keys for each model.
 * Returns as soon as one key/model pair answers.
 */
export async function callGeminiPool(opts: GeminiCallOptions): Promise<GeminiCallResult> {
  const {
    models,
    keys,
    prompt,
    maxTokens,
    temperature = 0.4,
    imagemBase64,
    jsonMode = true,
    timeoutMs = 90_000,
    label = "Gemini",
    race = 1,
    noThinking = false,
    thinkingLevel,
    accept,
    onTry,
  } = opts;

  if (keys.length === 0) return { text: null, lastStatus: 0 };

  let lastStatus = 0;
  const parts = buildParts(prompt, imagemBase64);
  // Desliga o "pensamento" só nos modelos 2.5: ele soma segundos de espera e gasta
  // o limite de tokens, cortando o JSON. Modelos mais novos podem recusar thinkingBudget 0.
  const bodyFor = (model: string) => JSON.stringify({
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
      ...(noThinking && model.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      ...(thinkingLevel && model.startsWith("gemini-3") ? { thinkingConfig: { thinkingLevel } } : {}),
    },
  });
  // Resposta cortada ou recusada fica guardada só como último recurso.
  let fallback: string | null = null;
  const deadline = Date.now() + timeoutMs;

  // Rotate the starting key so concurrent invocations don't all hammer key #1.
  const start = cursor++ % keys.length;
  const attempted = new Set<string>();
  const active = new Set<AbortController>();

  const single = async (key: string, model: string): Promise<GeminiCallResult> => {
    const began = Date.now();
    const resolvedModel = await resolveGeminiModel(model, key);
    const id = pairId(key, resolvedModel);
    if (attempted.has(id) || isCooling(key, resolvedModel)) return { text: null, lastStatus: 429 };
    attempted.add(id);
    const controller = new AbortController();
    active.add(controller);
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${resolvedModel}:generateContent?key=${key}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: bodyFor(resolvedModel), signal: controller.signal },
      );
      onTry?.(resolvedModel, response.status, Date.now() - began);
      if (response.ok) {
        const data = await response.json();
        const candidate = data.candidates?.[0];
        const text: string | undefined = (candidate?.content?.parts ?? [])
          .filter((p: any) => typeof p?.text === "string" && !p.thought)
          .map((p: any) => p.text)
          .join("");
        if (!text) return { text: null, lastStatus: 200 };
        const ok = candidate?.finishReason !== "MAX_TOKENS" && (accept ? safeAccept(accept, text) : true);
        if (ok) return { text, lastStatus: 200 };
        fallback ??= text;
        console.warn(`[${label}] ${resolvedModel} answer rejected (${candidate?.finishReason ?? "?"})`);
        return { text: null, lastStatus: 200 };
      }
      if (response.status === 429) markCooling(key, resolvedModel);
      return { text: null, lastStatus: response.status };
    } catch (e: any) {
      onTry?.(resolvedModel, 0, Date.now() - began);
      if (!controller.signal.aborted) console.error(`[${label}] request failed`);
      return { text: null, lastStatus: 0 };
    } finally {
      clearTimeout(timeoutId);
      active.delete(controller);
    }
  };

  // Priority mode: fire several fast key/model pairs at once and return the FIRST
  // successful answer without waiting for the slower ones to settle.
  if (race > 1 && keys.length > 0) {
    const pairs: Array<{ key: string; model: string }> = [];
    const fastModels = models.slice(0, 3);
    for (let i = 0; i < race; i++) {
      const model = fastModels[i % fastModels.length];
      const key = keys[(start + i) % keys.length];
      if (!isCooling(key, model)) pairs.push({ key, model });
    }
    if (pairs.length > 0) {
      const started = Date.now();
      const winner = await new Promise<GeminiCallResult | null>((resolve) => {
        let pending = pairs.length;
        let settled = false;
        for (const p of pairs) {
          single(p.key, p.model)
            .then((r) => {
              if (r.text && !settled) {
                settled = true;
                for (const controller of active) controller.abort();
                resolve(r);
                return;
              }
              if (r.lastStatus) lastStatus = r.lastStatus;
              if (--pending === 0 && !settled) {
                settled = true;
                resolve(null);
              }
            })
            .catch(() => {
              if (--pending === 0 && !settled) {
                settled = true;
                resolve(null);
              }
            });
        }
      });
      if (winner) {
        console.log(`[${label}] priority race hit in ${Date.now() - started}ms (${pairs.length} parallel)`);
        return winner;
      }
    }
  }

  // Cascata: um modelo que falha (404 de modelo aposentado, resposta cortada, 5xx)
  // não encerra a busca; passa ao próximo, até o prazo total.
  for (const model of models) {
    for (let i = 0; i < keys.length; i++) {
      if (Date.now() > deadline) break;
      const key = keys[(start + i) % keys.length];
      const result = await single(key, model);
      if (result.text) return result;
      if (result.lastStatus) lastStatus = result.lastStatus;
      // Erro do pedido para este modelo (404/400): as outras chaves dariam o mesmo.
      if (result.lastStatus === 404 || result.lastStatus === 400) break;
    }
  }

  if (fallback) return { text: fallback, lastStatus: 200 };
  return { text: null, lastStatus };
}
