// Narração da videoaula com voz natural (Gemini TTS). Um pedido por aula inteira, e o áudio
// fica guardado: a mesma aula nunca gasta a cota de voz duas vezes.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getGeminiKeys } from "../_shared/gemini-pool.ts";
import { pack, parseLines, readPcm, transcript } from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const audio = (body: Uint8Array | Blob) => new Response(body, { headers: { ...corsHeaders, "Content-Type": "application/octet-stream" } });

const VERSION = 1;
const VOICE = "Sulafat"; // calorosa
const STYLE = "friendly, clear teacher";
const MODELS = [
  { id: "gemini-3.8-flash-tts", modern: true },
  { id: "gemini-3.8-flash-lite-tts", modern: true },
  { id: "gemini-2.5-flash-preview-tts", modern: false },
];
const BUCKET = "lesson-audio";
const KEEP_DAYS = 45;
const DEADLINE_MS = 110_000;

const cooling = new Map<string, number>();

const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const asUuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;

async function synthesize(lines: string[]): Promise<Uint8Array | null> {
  const until = Date.now() + DEADLINE_MS;
  const keys = getGeminiKeys();
  for (const model of MODELS) {
    for (const [k, key] of keys.entries()) {
      const pair = `${k}:${model.id}`, left = until - Date.now();
      if (left < 8000) return null;
      if ((cooling.get(pair) ?? 0) > Date.now()) continue;
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.id}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: AbortSignal.timeout(Math.min(left, 70_000)),
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: transcript(lines, model.modern), ...(model.modern ? { speech_metadata: { style: STYLE } } : {}) }] }],
            generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } },
          }),
        });
        if (!response.ok) {
          const reason = await response.text();
          console.warn(`[LessonVoice] ${model.id} key ${k + 1} status ${response.status} ${reason.slice(0, 300)}`);
          // Cota diária: não adianta insistir por um bom tempo. Outros erros do pedido valem para todas as chaves.
          if (response.status === 429) { cooling.set(pair, Date.now() + (/PerDay/i.test(reason) ? 30 : 1) * 60_000); continue; }
          if (response.status === 403) continue;
          break;
        }
        const data = await response.json();
        const part = (data.candidates?.[0]?.content?.parts ?? []).find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data)?.inlineData;
        const pcm = part ? readPcm(Uint8Array.from(atob(part.data), (c) => c.charCodeAt(0)), String(part.mimeType ?? "")) : null;
        // Áudio curto demais para o texto = resposta cortada; tenta o próximo modelo.
        if (pcm && pcm.samples.length / pcm.rate > lines.join(" ").length / 40) {
          console.log(`[LessonVoice] ${model.id} ok, ${Math.round(pcm.samples.length / pcm.rate)}s de áudio`);
          return pack(pcm);
        }
        console.warn(`[LessonVoice] ${model.id} sem áudio aproveitável`);
        break;
      } catch (e) {
        console.warn(`[LessonVoice] ${model.id} falhou: ${e instanceof Error ? e.name : "erro"}`);
        break;
      }
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const body = await req.json().catch(() => null);
    const lines = parseLines(body?.lines);
    if (!lines) return json({ error: "invalid" }, 400);

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const file = `${await hash(JSON.stringify([VERSION, VOICE, STYLE, lines]))}.lba`;
    const cached = await admin.storage.from(BUCKET).download(file);
    if (cached.data) return audio(cached.data);

    // Só a geração nova conta no limite; rever uma aula pronta é livre.
    let userId: string | null = null;
    const authorization = req.headers.get("Authorization");
    if (authorization?.startsWith("Bearer ")) {
      const { data } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } }).auth.getUser();
      userId = data?.user?.id ?? null;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown";
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      _user_id: userId ?? asUuid(await hash(`anon_${ip}`)), _endpoint: "lesson-voice", _max_requests: userId ? 10 : 4, _window_minutes: 60,
    });
    if (allowed === false) return json({ error: "rate_limited" }, 429);

    const sound = await synthesize(lines);
    if (!sound) return json({ error: "unavailable" }, 503);

    const save = async () => {
      const put = () => admin.storage.from(BUCKET).upload(file, sound, { contentType: "application/octet-stream", upsert: true });
      if ((await put()).error) {
        await admin.storage.createBucket(BUCKET, { public: false });
        const again = await put();
        if (again.error) console.warn("[LessonVoice] não guardou o áudio:", again.error.message);
      }
      const { data: oldest } = await admin.storage.from(BUCKET).list("", { limit: 50, sortBy: { column: "created_at", order: "asc" } });
      const limit = Date.now() - KEEP_DAYS * 86_400_000;
      const expired = (oldest ?? []).filter((f) => f.created_at && Date.parse(f.created_at) < limit).map((f) => f.name);
      if (expired.length) await admin.storage.from(BUCKET).remove(expired);
    };
    const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (runtime) runtime.waitUntil(save().catch(() => {})); else await save();
    return audio(sound);
  } catch (e) {
    console.error("[LessonVoice]", e instanceof Error ? e.message : "erro");
    return json({ error: "unavailable" }, 503);
  }
});
