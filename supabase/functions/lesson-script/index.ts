// Roteiro desenhado da videoaula: a IA escolhe os desenhos, os movimentos e a fala; o site anima.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { callGeminiPool, getGeminiKeys } from "../_shared/gemini-pool.ts";
import { parseStudentProfile, studentProfileInstruction } from "../_shared/student-profile.ts";
import { langName, parseLesson } from "../_shared/lesson-input.ts";
import { goodScript, scriptPrompt } from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extra } });
const VERSION = 3;
const KEEP_DAYS = 45;
/** O modelo maior desenha melhor; se ele demorar, o rápido entra em paralelo e vale quem terminar antes. */
const BEST = ["gemini-3.8-flash", "gemini-3.6-flash"], QUICK = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];
const PATIENCE_MS = 7_000;

const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const asUuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
const read = (text: string) => JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const body = await req.json().catch(() => null);
    const lesson = parseLesson(body);
    if (!lesson) return json({ error: "invalid" }, 400);
    const lang = langName(body.idioma), perfil = parseStudentProfile(body.perfil);

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const cacheKey = await hash(JSON.stringify(["lesson-script", VERSION, lesson, lang, perfil]));
    const { data: cached } = await admin.from("ai_response_cache").select("response").eq("cache_key", cacheKey).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (cached?.response) return json(cached.response);

    let userId: string | null = null;
    const authorization = req.headers.get("Authorization");
    if (authorization?.startsWith("Bearer ")) {
      const { data } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } }).auth.getUser();
      userId = data?.user?.id ?? null;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown";
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      _user_id: userId ?? asUuid(await hash(`anon_${ip}`)), _endpoint: "lesson-script", _max_requests: userId ? 30 : 12, _window_minutes: 60,
    });
    if (allowed === false) return json({ error: "rate_limited" }, 429);

    const prompt = scriptPrompt(lesson.tema, lesson.material, lang, studentProfileInstruction(perfil));
    const tries: string[] = [];
    let hurry = () => {};
    const ask = async (models: string[], timeoutMs: number) => {
      const { text } = await callGeminiPool({
        models, keys: getGeminiKeys(), label: "LessonScript", prompt, maxTokens: 9000, temperature: 0.8, timeoutMs,
        noThinking: true, thinkingLevel: "low", accept: (t) => goodScript(read(t)),
        onTry: (model, status, ms) => {
          tries.push(`${model}:${status}:${ms}`);
          // Modelo sobrecarregado: não espera o prazo para chamar o rápido.
          if (status !== 200) hurry();
        },
      });
      if (!text || !goodScript(read(text))) throw new Error("sem roteiro");
      return text;
    };
    const best = ask(BEST, 40_000).catch((e) => { hurry(); throw e; });
    const quick = new Promise<void>((go) => { hurry = go; setTimeout(go, PATIENCE_MS); }).then(() => ask(QUICK, 30_000));
    const text = await Promise.any([best, quick]).catch(() => null);
    const script = text ? read(text) : null;
    if (!goodScript(script)) return json({ error: "unavailable" }, 503, { "X-Script-Tries": tries.join(" ").slice(0, 400) });
    const { error } = await admin.from("ai_response_cache").upsert(
      { cache_key: cacheKey, endpoint: "lesson-script", response: script, expires_at: new Date(Date.now() + KEEP_DAYS * 86_400_000).toISOString() }, { onConflict: "cache_key" });
    if (error) console.warn("[LessonScript] não guardou:", error.message);
    return json(script, 200, { "X-Script-Tries": tries.join(" ").slice(0, 400) });
  } catch (e) {
    console.error("[LessonScript]", e instanceof Error ? e.message : "erro");
    return json({ error: "unavailable" }, 503);
  }
});
