// Filme da videoaula: roteiro e cenas em SVG animado, escritos pela IA e enviados conforme ficam prontos.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getGeminiKeys } from "../_shared/gemini-pool.ts";
import { parseStudentProfile, studentProfileInstruction } from "../_shared/student-profile.ts";
import { langName, parseLesson } from "../_shared/lesson-input.ts";
import { filmPrompt, readFilm } from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extra } });
const VERSION = 1;
const KEEP_DAYS = 90;
/** Todos com uso gratuito na API; os primeiros desenham melhor. */
const MODELS = ["gemini-4-hydrogen", "gemini-helium", "gemini-3.8-flash", "gemini-3.6-flash"];

const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const asUuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;

/** Abre a resposta em fluxo no primeiro par modelo/chave que aceitar. */
async function open(prompt: string, models: string[], level: string, tries: string[]): Promise<ReadableStreamDefaultReader<Uint8Array> | null> {
  for (const model of models) for (const key of getGeminiKeys()) {
    const began = Date.now(), wait = new AbortController(), timer = setTimeout(() => wait.abort(), 25_000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
        method: "POST", signal: wait.signal, headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 40000, thinkingConfig: { thinkingLevel: level } } }),
      });
      tries.push(`${model}:${r.status}:${Date.now() - began}`);
      if (r.ok && r.body) return r.body.getReader();
      await r.body?.cancel();
      // Modelo fora do ar, sem acesso ou sobrecarregado: as outras chaves dariam o mesmo.
      if (r.status !== 429 && r.status !== 403) break;
    } catch { tries.push(`${model}:0:${Date.now() - began}`); break; } finally { clearTimeout(timer); }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const body = await req.json().catch(() => null), lesson = parseLesson(body);
    if (!lesson) return json({ error: "invalid" }, 400);
    const lang = langName(body.idioma), perfil = parseStudentProfile(body.perfil);
    const models = MODELS.includes(body.modelo) ? [body.modelo as string] : MODELS;
    const level = ["low", "medium", "high"].includes(body.nivel) ? (body.nivel as string) : "low";

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const cacheKey = await hash(JSON.stringify(["lesson-film", VERSION, lesson, lang, perfil, models.length === 1 ? models[0] : "", level]));
    const { data: cached } = await admin.from("ai_response_cache").select("response").eq("cache_key", cacheKey).gt("expires_at", new Date().toISOString()).maybeSingle();
    const text = (cached?.response as { texto?: string } | undefined)?.texto;
    if (text) return new Response(text, { headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8", "X-Film-Source": "guardado" } });

    let userId: string | null = null;
    const authorization = req.headers.get("Authorization");
    if (authorization?.startsWith("Bearer ")) {
      const { data } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } }).auth.getUser();
      userId = data?.user?.id ?? null;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown";
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      _user_id: userId ?? asUuid(await hash(`anon_${ip}`)), _endpoint: "lesson-film", _max_requests: userId ? 12 : 8, _window_minutes: 60,
    });
    if (allowed === false) return json({ error: "rate_limited" }, 429);

    const tries: string[] = [];
    const reader = await open(filmPrompt(lesson.tema, lesson.material, lang, studentProfileInstruction(perfil)), models, level, tries);
    if (!reader) return json({ error: "unavailable" }, 503, { "X-Film-Source": tries.join(" ").slice(0, 400) });

    const encoder = new TextEncoder(), decoder = new TextDecoder();
    let all = "", rest = "", gone = false;
    const stream = new ReadableStream<Uint8Array>({
      async start(out) {
        const line = (l: string) => {
          if (!l.startsWith("data:")) return;
          try {
            const parts = JSON.parse(l.slice(5))?.candidates?.[0]?.content?.parts ?? [];
            const piece = parts.filter((p: { text?: string; thought?: boolean }) => p?.text && !p.thought).map((p: { text: string }) => p.text).join("");
            if (piece) { all += piece; if (!gone) try { out.enqueue(encoder.encode(piece)); } catch { gone = true; } }
          } catch { /* linha incompleta: segue */ }
        };
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            rest += decoder.decode(value, { stream: true });
            const lines = rest.split(/\r?\n/); rest = lines.pop() ?? "";
            lines.forEach(line);
          }
          line(rest);
          const film = readFilm(all, true);
          // Só guarda aula inteira; uma cortada no meio é refeita da próxima vez.
          if (film && film.cenas.every((c) => c.svg || c.tipo === "pergunta")) {
            const { error } = await admin.from("ai_response_cache").upsert({ cache_key: cacheKey, endpoint: "lesson-film", response: { texto: all }, expires_at: new Date(Date.now() + KEEP_DAYS * 86_400_000).toISOString() }, { onConflict: "cache_key" });
            if (error) console.warn("[LessonFilm] não guardou:", error.message);
          }
        } catch (e) { console.warn("[LessonFilm] fluxo cortado:", e instanceof Error ? e.message : ""); }
        try { out.close(); } catch { /* o aluno já saiu */ }
      },
      cancel() { gone = true; },
    });
    return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Film-Source": tries.join(" ").slice(0, 400) } });
  } catch (e) {
    console.error("[LessonFilm]", e instanceof Error ? e.message : "erro");
    return json({ error: "unavailable" }, 503);
  }
});
