/** Converte o SSE do Gemini (streamGenerateContent?alt=sse) em texto puro, pedaço a pedaço. */
export function geminiSseToText(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  // O leitor trava o corpo de origem: cancelar tem de passar por ele (body.cancel() rejeitaria,
  // e a rejeição sem tratamento derrubava o loop do servidor quando o aluno fechava a resposta).
  const reader = body.getReader();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const decoder = new TextDecoder();
      const encoder = new TextEncoder();
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const payload = trimmed.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const parts = JSON.parse(payload)?.candidates?.[0]?.content?.parts;
              if (Array.isArray(parts)) {
                for (const p of parts) {
                  if (typeof p?.text === "string" && p.text.length > 0) controller.enqueue(encoder.encode(p.text));
                }
              }
            } catch { /* pedaço malformado */ }
          }
        }
        controller.close();
      } catch (e) {
        // Aluno fechou a resposta: não é erro.
        if (!(e instanceof Error && e.name === "AbortError")) console.error("[chat-buddy] stream error", e);
        try { controller.close(); } catch { /* já fechado */ }
      }
    },
    cancel(reason) {
      return reader.cancel(reason).catch(() => { /* origem já fechada */ });
    },
  });
}
