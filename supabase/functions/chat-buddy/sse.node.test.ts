import { test } from "node:test";
import assert from "node:assert/strict";
import { geminiSseToText } from "./sse.ts";

const enc = new TextEncoder();
const sse = (t: string) => enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n`);

test("transforma o SSE do Gemini em texto puro", async () => {
  const src = new ReadableStream<Uint8Array>({
    start(c) { c.enqueue(sse("Olá")); c.enqueue(enc.encode("data: [DONE]\n")); c.enqueue(sse(" mundo")); c.close(); },
  });
  const text = await new Response(geminiSseToText(src)).text();
  assert.equal(text, "Olá mundo");
});

test("aluno fechando a resposta no meio não gera erro solto no servidor", async () => {
  const unhandled: unknown[] = [];
  const onUnhandled = (e: unknown) => unhandled.push(e);
  process.on("unhandledRejection", onUnhandled);
  let sourceCancelled = false;
  const src = new ReadableStream<Uint8Array>({
    start(c) { c.enqueue(sse("parte 1")); },
    cancel() { sourceCancelled = true; },
  });
  const reader = geminiSseToText(src).getReader();
  await reader.read();
  await reader.cancel();
  await new Promise((r) => setTimeout(r, 20));
  process.off("unhandledRejection", onUnhandled);
  assert.deepEqual(unhandled, []);
  assert.equal(sourceCancelled, true);
});
