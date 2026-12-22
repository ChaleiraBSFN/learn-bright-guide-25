// Narração da videoaula com voz natural (Gemini TTS). Um pedido por aula inteira, transmitido
// enquanto a voz é gerada, e guardado no fim: a mesma aula nunca gasta a cota de voz duas vezes.
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { getGeminiKeys } from "../_shared/gemini-pool.ts";
import { audioDelta, header, join, LIVE, pack, Packer, parseLines, parseVoice, readPcm, sampleText, transcript, type VoiceId } from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const audio = (body: BodyInit, from: string) => new Response(body, { headers: { ...corsHeaders, "Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no", "X-Voice-Source": from } });

const VERSION = 2;
const API = "https://generativelanguage.googleapis.com/v1beta";
/** Vozes com sotaque do lugar, da biblioteca do Gemini. Idioma fora da lista usa as vozes gerais. */
const REGIONAL: Record<string, Partial<Record<VoiceId, string>>> = {};
const GENERAL: Record<VoiceId, string> = { f: "Sulafat", m: "Achird" };
// O guia do Gemini recomenda estilo curto ou nenhum: instrução demais é o que deixa a fala artificial.
const STYLE = "casual, friendly";
const LIVE_MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];
const LAST_MODEL = "gemini-2.5-flash-preview-tts";
const RATE = 24000;
const BUCKET = "lesson-audio";
const KEEP_DAYS = 45;
/** Sem nenhum som até aqui, tenta a próxima chave ou modelo. */
const FIRST_SOUND_MS = 12_000;
const DEADLINE_MS = 110_000;

const cooling = new Map<string, number>();

const hash = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))).map((b) => b.toString(16).padStart(2, "0")).join("");
const asUuid = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
const fromBase64 = (data: string) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));

async function refused(response: Response, pair: string, label: string) {
  const reason = await response.text().catch(() => "");
  console.warn(`[LessonVoice] ${label} status ${response.status} ${reason.slice(0, 300)}`);
  // Cota diária: não adianta insistir por um bom tempo.
  if (response.status === 429) cooling.set(pair, Date.now() + (/PerDay/i.test(reason) ? 30 : 1) * 60_000);
  return response.status === 429 || response.status === 403;
}

/** Começa a transmissão e só devolve quando o primeiro som chega; assim a troca de modelo é invisível para o aluno. */
async function openLive(lines: string[], voice: string): Promise<{ first: Uint8Array; rest: AsyncGenerator<Uint8Array>; from: string } | null> {
  const keys = getGeminiKeys(), until = Date.now() + 40_000;
  for (const model of LIVE_MODELS) {
    for (const [k, key] of keys.entries()) {
      const pair = `${k}:${model}`;
      if (Date.now() > until) return null;
      if ((cooling.get(pair) ?? 0) > Date.now()) continue;
      const stop = new AbortController(), began = Date.now();
      const early = setTimeout(() => stop.abort(), FIRST_SOUND_MS);
      try {
        const response = await fetch(`${API}/interactions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          signal: stop.signal,
          body: JSON.stringify({
            model, stream: true, store: false,
            input: [{ type: "user_input", content: [{ type: "text", text: transcript(lines, true), annotations: [{ type: "speech_metadata", style: STYLE }] }] }],
            response_format: { type: "audio" },
            generation_config: { speech_config: [{ voice }] },
          }),
        });
        if (!response.ok || !response.body) {
          if (await refused(response, pair, `${model} chave ${k + 1}`)) continue;
          break;
        }
        const rest = chunks(response.body);
        const start = await rest.next();
        clearTimeout(early);
        if (start.done) { console.warn(`[LessonVoice] ${model} sem áudio`); break; }
        setTimeout(() => stop.abort(), DEADLINE_MS);
        return { first: start.value, rest, from: `${model};${Date.now() - began}ms` };
      } catch (e) {
        console.warn(`[LessonVoice] ${model} falhou: ${e instanceof Error ? e.name : "erro"}`);
        break;
      } finally { clearTimeout(early); }
    }
  }
  return null;
}

async function* chunks(body: ReadableStream<Uint8Array>): AsyncGenerator<Uint8Array> {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    text += value ?? "";
    const lines = text.split(/\r?\n/);
    text = done ? "" : lines.pop() ?? "";
    for (const line of lines) { const data = audioDelta(line); if (data) yield fromBase64(data); }
    if (done) return;
  }
}

/** Reserva: o modelo antigo entrega tudo de uma vez. */
async function whole(lines: string[], voice: VoiceId): Promise<Uint8Array | null> {
  for (const [k, key] of getGeminiKeys().entries()) {
    const pair = `${k}:${LAST_MODEL}`;
    if ((cooling.get(pair) ?? 0) > Date.now()) continue;
    try {
      const response = await fetch(`${API}/models/${LAST_MODEL}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(70_000),
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: transcript(lines, false) }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: GENERAL[voice] } } } },
        }),
      });
      if (!response.ok) { if (await refused(response, pair, `${LAST_MODEL} chave ${k + 1}`)) continue; return null; }
      const data = await response.json();
      const part = (data.candidates?.[0]?.content?.parts ?? []).find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data)?.inlineData;
      const pcm = part ? readPcm(fromBase64(part.data), String(part.mimeType ?? "")) : null;
      return pcm && longEnough(pcm.samples.length / pcm.rate, lines) ? pack(pcm) : null;
    } catch (e) {
      console.warn(`[LessonVoice] ${LAST_MODEL} falhou: ${e instanceof Error ? e.name : "erro"}`);
      return null;
    }
  }
  return null;
}

/** Áudio curto demais para o texto = resposta cortada; não pode ficar guardado. */
const longEnough = (seconds: number, lines: string[]) => seconds > lines.join(" ").length / 40;

/** Lista das vozes da biblioteca do Gemini para um idioma: informação pública, para escolher as vozes de REGIONAL. */
async function catalog(lang: string, gender: string) {
  const query = new URLSearchParams({ language_code: lang, gender, type: "prebuilt", page_size: "200" });
  for (const key of getGeminiKeys()) {
    const response = await fetch(`${API}/voices?${query}`, { headers: { "x-goog-api-key": key }, signal: AbortSignal.timeout(15_000) });
    if (response.ok) {
      const { voices } = await response.json();
      return (voices ?? []).map((v: Record<string, unknown>) => ({ id: v.id, name: v.display_name, accent: v.accent, gender: v.gender, pitch: v.pitch, persona: v.persona, contexts: v.contexts ?? v.context, description: v.description }));
    }
    console.warn(`[LessonVoice] vozes: status ${response.status} ${(await response.text()).slice(0, 200)}`);
  }
  return [];
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const body = await req.json().catch(() => null);
    if (body?.catalog === true) {
      const lang = String(body.lang ?? ""), gender = body.gender === "male" ? "male" : "female";
      return /^[a-z]{2}-[A-Z]{2}$/.test(lang) ? json({ voices: await catalog(lang, gender) }) : json({ error: "invalid" }, 400);
    }
    const lang = String(body?.lang ?? "pt").slice(0, 2);
    const lines = body?.sample === true ? [sampleText(lang)] : parseLines(body?.lines);
    if (!lines) return json({ error: "invalid" }, 400);
    const choice = parseVoice(body?.voice), voice = REGIONAL[lang]?.[choice] ?? GENERAL[choice];

    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const file = `${await hash(JSON.stringify([VERSION, voice, STYLE, lines]))}.lba`;
    const cached = await admin.storage.from(BUCKET).download(file);
    if (cached.data) return audio(cached.data, "guardado");

    // Só a geração nova conta no limite; rever uma aula pronta é livre.
    let userId: string | null = null;
    const authorization = req.headers.get("Authorization");
    if (authorization?.startsWith("Bearer ")) {
      const { data } = await createClient(url, Deno.env.get("SUPABASE_ANON_KEY") ?? "", { global: { headers: { Authorization: authorization } } }).auth.getUser();
      userId = data?.user?.id ?? null;
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || "unknown";
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      _user_id: userId ?? asUuid(await hash(`anon_${ip}`)), _endpoint: "lesson-voice", _max_requests: userId ? 12 : 6, _window_minutes: 60,
    });
    if (allowed === false) return json({ error: "rate_limited" }, 429);

    const save = async (sound: Uint8Array) => {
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
    const later = (job: Promise<unknown>) => { const safe = job.catch(() => {}); runtime?.waitUntil(safe); return safe; };

    const live = await openLive(lines, voice);
    if (!live) {
      const sound = await whole(lines, choice);
      if (!sound) return json({ error: "unavailable" }, 503);
      await (runtime ? void later(save(sound)) : save(sound));
      return audio(sound, LAST_MODEL);
    }

    // A geração segue até o fim mesmo que o aluno feche a aula: assim o áudio fica guardado inteiro.
    const packer = new Packer(), parts: Uint8Array[] = [];
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>(undefined, { highWaterMark: 1 << 24, size: (c) => c?.length ?? 0 });
    const writer = writable.getWriter();
    const send = (part: Uint8Array) => { if (part.length) { parts.push(part); writer.write(part).catch(() => {}); } };
    writer.write(header(RATE, LIVE)).catch(() => {});
    const job = later((async () => {
      let whole = false;
      try {
        send(packer.bytes(live.first));
        for await (const chunk of live.rest) send(packer.bytes(chunk));
        whole = true;
      } catch (e) { console.warn(`[LessonVoice] transmissão interrompida: ${e instanceof Error ? e.name : "erro"}`); }
      send(packer.end());
      await writer.close().catch(() => {});
      const seconds = packer.count / RATE;
      console.log(`[LessonVoice] ${live.from}, ${Math.round(seconds)}s de áudio`);
      if (whole && longEnough(seconds, lines)) await save(join([header(RATE, packer.count), ...parts]));
    })());
    if (body?.stream === true) return audio(readable, live.from);
    // Página antiga ainda aberta: espera o áudio completo no formato que ela conhece.
    void readable.cancel().catch(() => {});
    await job;
    return audio(join([header(RATE, packer.count), ...parts]), live.from);
  } catch (e) {
    console.error("[LessonVoice]", e instanceof Error ? e.message : "erro");
    return json({ error: "unavailable" }, 503);
  }
});
