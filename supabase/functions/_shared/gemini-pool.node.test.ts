// Roda com: node --test supabase/functions/_shared/gemini-pool.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { callGeminiPool } from "./gemini-pool.ts";

type Reply = { status?: number; text?: string; finish?: string; delay?: number };

const LISTA = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3-flash"].map((n) => ({
  name: `models/${n}`,
  supportedGenerationMethods: ["generateContent"],
}));

function mock(reply: (model: string, body: any) => Reply) {
  const calls: { model: string; body: any }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("pageSize")) return Response.json({ models: LISTA });
    const model = url.match(/models\/([^:]+):generateContent/)?.[1] ?? "";
    const body = JSON.parse(String(init?.body ?? "{}"));
    calls.push({ model, body });
    const r = reply(model, body);
    if (r.delay) await new Promise((res) => setTimeout(res, r.delay));
    if (init?.signal?.aborted) throw new Error("aborted");
    if (r.status && r.status !== 200) return new Response("{}", { status: r.status });
    return Response.json({ candidates: [{ finishReason: r.finish ?? "STOP", content: { parts: [{ text: r.text ?? "" }] } }] });
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

test("a corrida ignora resposta cortada no limite e fica com a completa", async () => {
  const m = mock((model) => model === "gemini-2.5-flash-lite"
    ? { text: '{"a":', finish: "MAX_TOKENS", delay: 1 }
    : { text: '{"a":1}', delay: 15 });
  try {
    const r = await callGeminiPool({ keys: ["k1-aaaaaa", "k2-bbbbbb"], models: ["gemini-2.5-flash-lite", "gemini-2.5-flash"], prompt: "p", maxTokens: 100, race: 2 });
    assert.equal(r.text, '{"a":1}');
  } finally { m.restore(); }
});

test("accept recusa resposta inválida e o pool tenta outro modelo", async () => {
  const m = mock((model) => model === "gemini-2.5-flash-lite" ? { text: "nada" } : { text: '{"ok":true}' });
  try {
    const r = await callGeminiPool({
      keys: ["k3-cccccc"], models: ["gemini-2.5-flash-lite", "gemini-2.5-flash"], prompt: "p", maxTokens: 100,
      accept: (t) => t.startsWith("{"),
    });
    assert.equal(r.text, '{"ok":true}');
  } finally { m.restore(); }
});

test("um modelo com erro 404 não encerra a busca: tenta o próximo", async () => {
  const m = mock((model) => model === "gemini-2.5-flash-lite" ? { status: 404 } : { text: "certo" });
  try {
    const r = await callGeminiPool({ keys: ["k4-dddddd"], models: ["gemini-2.5-flash-lite", "gemini-2.5-flash"], prompt: "p", maxTokens: 100 });
    assert.equal(r.text, "certo");
  } finally { m.restore(); }
});

test("sem pensamento só vai para modelos 2.5; os mais novos não recebem thinkingBudget", async () => {
  const m = mock((model) => model === "gemini-3-flash" ? { text: "ok3" } : { status: 503 });
  try {
    const r = await callGeminiPool({ keys: ["k5-eeeeee"], models: ["gemini-2.5-flash", "gemini-3-flash"], prompt: "p", maxTokens: 100, noThinking: true });
    assert.equal(r.text, "ok3");
    const v25 = m.calls.find((c) => c.model === "gemini-2.5-flash");
    const v3 = m.calls.find((c) => c.model === "gemini-3-flash");
    assert.deepEqual(v25?.body.generationConfig.thinkingConfig, { thinkingBudget: 0 });
    assert.equal(v3?.body.generationConfig.thinkingConfig, undefined);
  } finally { m.restore(); }
});

test("se só houver resposta cortada, ela ainda volta como último recurso", async () => {
  const m = mock(() => ({ text: '{"x":[1,2', finish: "MAX_TOKENS" }));
  try {
    const r = await callGeminiPool({ keys: ["k6-ffffff"], models: ["gemini-2.5-flash"], prompt: "p", maxTokens: 100 });
    assert.equal(r.text, '{"x":[1,2');
  } finally { m.restore(); }
});
