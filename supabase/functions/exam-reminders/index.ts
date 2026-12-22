import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { dueExams, localClock, reminderMessage, shouldSendNow, testMessage, type ReminderExam } from "./logic.ts";
import { createVapidKeys, encryptPayload, isPushEndpoint, vapidHeader, type PushTarget } from "./webpush.ts";

/**
 * Lembretes do calendário de provas por notificação do navegador.
 * - { action: "key" }: chave pública para o site inscrever o aparelho (criada no primeiro uso);
 * - { action: "test" }: com a sessão do aluno, manda um aviso de teste para os aparelhos dele;
 * - { action: "run" }: só o agendador do banco chama (cabeçalho x-cron-token), de hora em hora.
 * As chaves ficam na tabela exam_reminder_keys, que só o servidor lê.
 */
const SITE = "https://studdybuddy.com.br";
const PAGE = 500;

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

interface Keys { cron_token: string; vapid_public: string; vapid_private: JsonWebKey }

async function loadKeys(): Promise<Keys> {
  const read = async () => {
    const { data, error } = await admin.from("exam_reminder_keys").select("cron_token, vapid_public, vapid_private").single();
    if (error) throw error;
    return data as Keys;
  };
  const keys = await read();
  if (keys.vapid_public) return keys;
  const fresh = await createVapidKeys();
  // Só grava se ainda estiver vazia: dois acessos juntos não podem trocar a chave um do outro.
  const { error } = await admin.from("exam_reminder_keys")
    .update({ vapid_public: fresh.publicKey, vapid_private: fresh.privateJwk }).is("vapid_public", null);
  if (error) throw error;
  return await read();
}

/** Devolve quantos aparelhos receberam; apaga os que o navegador já descartou. */
async function sendTo(userId: string, message: { title: string; body: string }, keys: Keys): Promise<number> {
  const { data, error } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", userId);
  if (error) throw error;
  const results = await Promise.all((data as PushTarget[]).filter((d) => isPushEndpoint(d.endpoint)).map(async (device) => {
    try {
      const res = await fetch(device.endpoint, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
        headers: {
          Authorization: await vapidHeader(device.endpoint, keys.vapid_public, keys.vapid_private, SITE),
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: "21600",
          Urgency: "normal",
        },
        body: await encryptPayload(device, JSON.stringify({ ...message, url: "/calendario" })),
      });
      await res.body?.cancel();
      if (res.status === 404 || res.status === 410) await admin.from("push_subscriptions").delete().eq("endpoint", device.endpoint);
      else if (!res.ok) console.error("[exam-reminders] push", res.status, new URL(device.endpoint).hostname);
      return res.ok;
    } catch (e) {
      console.error("[exam-reminders] push", e instanceof Error ? e.message : e);
      return false;
    }
  }));
  return results.filter(Boolean).length;
}

async function run(keys: Keys) {
  const now = new Date();
  let sent = 0;
  for (let from = 0; ; from += PAGE) {
    const { data: prefs, error } = await admin.from("exam_reminder_prefs").select("user_id, hour, timezone, lang")
      .eq("enabled", true).order("user_id").range(from, from + PAGE - 1);
    if (error) throw error;
    const ready = prefs.map((p) => ({ ...p, clock: localClock(now, p.timezone) })).filter((p) => shouldSendNow(p.clock, p.hour));
    for (const pref of ready) {
      try {
        const { day } = pref.clock;
        const { data: exams } = await admin.from("exam_events").select("id, subject, topics, exam_date, lead_days, done_days, created_at")
          .eq("user_id", pref.user_id).gt("exam_date", day);
        const due = dueExams((exams ?? []) as ReminderExam[], day);
        if (!due.length) continue;
        // Reserva o dia antes de enviar: duas rodadas ao mesmo tempo não avisam duas vezes.
        const { error: taken } = await admin.from("exam_reminder_log").insert({ user_id: pref.user_id, day });
        if (taken) continue;
        const delivered = await sendTo(pref.user_id, reminderMessage(due, day, pref.lang), keys);
        if (delivered) sent++;
        else await admin.from("exam_reminder_log").delete().eq("user_id", pref.user_id).eq("day", day);
      } catch (e) {
        console.error("[exam-reminders] aluno pulado", e instanceof Error ? e.message : e);
      }
    }
    if (prefs.length < PAGE) break;
  }
  await admin.from("exam_reminder_log").delete().lt("day", new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10));
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  try {
    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const { action } = await req.json().catch(() => ({}));
    const keys = await loadKeys();

    if (action === "key") return json({ publicKey: keys.vapid_public });

    if (action === "run") {
      if (req.headers.get("x-cron-token") !== keys.cron_token) return json({ error: "forbidden" }, 403);
      return json({ sent: await run(keys) });
    }

    if (action === "test") {
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
      const { data: { user } } = await admin.auth.getUser(token);
      if (!user) return json({ error: "unauthorized" }, 401);
      const { data: pref } = await admin.from("exam_reminder_prefs").select("lang").eq("user_id", user.id).maybeSingle();
      return json({ delivered: await sendTo(user.id, testMessage(pref?.lang ?? "pt-BR"), keys) });
    }
    return json({ error: "invalid_action" }, 400);
  } catch (e) {
    console.error("[exam-reminders]", e instanceof Error ? e.message : e);
    return json({ error: "internal" }, 500);
  }
});
