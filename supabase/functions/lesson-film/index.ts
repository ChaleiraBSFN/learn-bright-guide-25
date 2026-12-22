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
const VERSION = 2;
const KEEP_DAYS = 90;
type Option = { model: string; level: string };
/** Todos com uso gratuito na API; os primeiros desenham melhor. */
const OPTIONS: Option[] = [{ model: "gemini-helium", level: "medium" }, { model: "gemini-helium", level: "low" }, { model: "gemini-3.8-flash", level: "low" }, { model: "gemini-4-hydrogen", level: "low" }];

const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const asUuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;

/** Sem resposta neste tempo, a próxima opção começa junto; a primeira que responder fica, as outras param. */
const HEDGE_MS = 14_000;
const LIMIT_MS = 45_000;

async function ask(prompt: string, { model, level }: Option, signal: AbortSignal, tries: string[]): Promise<Response> {
  const began = Date.now(), note = (status: number) => tries.push(`${model}/${level}:${status}:${Date.now() - began}`);
  for (const key of getGeminiKeys()) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
      method: "POST", signal, headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 40000, thinkingConfig: { thinkingLevel: level } } }),
    }).catch((e) => { note(0); throw e; });
    note(r.status);
    if (r.ok && r.body) return r;
    await r.body?.cancel();
    // Modelo fora do ar ou sobrecarregado: as outras chaves dariam o mesmo.
    if (r.status !== 429 && r.status !== 403) break;
  }
  throw new Error("sem resposta");
}

/** Abre a resposta em fluxo na primeira opção que aceitar. */
function open(prompt: string, options: Option[], tries: string[]): Promise<ReadableStreamDefaultReader<Uint8Array> | null> {
  return new Promise((resolve) => {
    const calls: AbortController[] = [];
    let next = 0, running = 0, over = false, hedge: ReturnType<typeof setTimeout> | undefined;
    const finish = (r: Response | null, mine?: AbortController) => {
      if (over) { void r?.body?.cancel(); return; }
      over = true; clearTimeout(hedge); clearTimeout(limit);
      calls.forEach((c) => { if (c !== mine) c.abort(); });
      resolve(r?.body?.getReader() ?? null);
    };
    const start = () => {
      clearTimeout(hedge);
      if (over || next >= options.length) { if (!running) finish(null); return; }
      const call = new AbortController(), option = options[next++];
      calls.push(call); running++;
      hedge = setTimeout(start, HEDGE_MS);
      ask(prompt, option, call.signal, tries).then((r) => { running--; finish(r, call); }, () => { running--; if (!over) start(); });
    };
    const limit = setTimeout(() => finish(null), LIMIT_MS);
    start();
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const body = await req.json().catch(() => null), lesson = parseLesson(body);
    if (!lesson) return json({ error: "invalid" }, 400);
    const lang = langName(body.idioma), perfil = parseStudentProfile(body.perfil);

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const cacheKey = await hash(JSON.stringify(["lesson-film", VERSION, lesson, lang, perfil]));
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
    const reader = await open(filmPrompt(lesson.tema, lesson.material, lang, studentProfileInstruction(perfil)), OPTIONS, tries);
    if (!reader) return json({ error: "unavailable" }, 503, { "X-Film-Source": tries.join(" ").slice(0, 400) });

    const encoder = new TextEncoder(), decoder = new TextDecoder();
    let all = "", rest = "", gone = false;
    const stream = new ReadableStream<Uint8Array>({
      start(out) {
        const line = (l: string) => {
          if (!l.startsWith("data:")) return;
          try {
            const parts = JSON.parse(l.slice(5))?.candidates?.[0]?.content?.parts ?? [];
            const piece = parts.filter((p: { text?: string; thought?: boolean }) => p?.text && !p.thought).map((p: { text: string }) => p.text).join("");
            if (piece) { all += piece; if (!gone) try { out.enqueue(encoder.encode(piece)); } catch { gone = true; } }
          } catch { /* linha incompleta: segue */ }
        };
        const work = async () => {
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
        };
        // Quem fecha a aula no meio não perde o desenho: o filme termina e fica guardado para o próximo.
        const job = work().catch(() => {});
        (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime?.waitUntil(job);
      },
      cancel() { gone = true; },
    });
    return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Film-Source": tries.join(" ").slice(0, 400) } });
  } catch (e) {
    console.error("[LessonFilm]", e instanceof Error ? e.message : "erro");
    return json({ error: "unavailable" }, 503);
  }
});
