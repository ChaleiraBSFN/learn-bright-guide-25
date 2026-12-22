// Notificações do navegador para os lembretes de prova. O aparelho é inscrito no servidor
// de notificações do próprio navegador; o texto de cada aviso vem do servidor.
import { supabase } from "@/integrations/supabase/client";

export type PushSupport = "ok" | "denied" | "ios-install" | "unsupported";
const SW_URL = "/push-sw.js";
// Tabelas novas ainda fora dos tipos gerados.
const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ error: Error | null }>;

export function pushSupport(): PushSupport {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // No iPhone o Safari só libera notificações para o site instalado na tela de início.
  if (ios && !window.matchMedia("(display-mode: standalone)").matches) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return Notification.permission === "denied" ? "denied" : "ok";
}

async function currentSubscription() {
  if (!("serviceWorker" in navigator)) return null;
  const registrations = await navigator.serviceWorker.getRegistrations();
  const ours = registrations.find((r) => (r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith(SW_URL));
  return (await ours?.pushManager?.getSubscription()) ?? null;
}

export const isPushOnHere = async () => "Notification" in window && Notification.permission === "granted" && !!(await currentSubscription());

const keyBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Pede a permissão e inscreve este aparelho. Precisa ser chamado por um clique do aluno. */
export async function enablePush(): Promise<"on" | "denied"> {
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  await navigator.serviceWorker.register(SW_URL);
  const registration = await navigator.serviceWorker.ready;
  const { data, error } = await supabase.functions.invoke("exam-reminders", { body: { action: "key" } });
  if (error || !data?.publicKey) throw error ?? new Error("sem chave");
  const options = { userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) };
  let sub: PushSubscription;
  try {
    sub = await registration.pushManager.subscribe(options);
  } catch {
    // Inscrição antiga com outra chave: descarta e tenta de novo.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    sub = await registration.pushManager.subscribe(options);
  }
  const { keys } = sub.toJSON();
  const saved = await rpc("save_push_subscription", { _endpoint: sub.endpoint, _p256dh: keys?.p256dh, _auth: keys?.auth });
  if (saved.error) { await sub.unsubscribe(); throw saved.error; }
  return "on";
}

/** Desliga só neste aparelho. Também roda ao sair da conta, para não avisar quem usa o aparelho depois. */
export async function disablePushHere() {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await rpc("delete_push_subscription", { _endpoint: sub.endpoint });
    await sub.unsubscribe();
  } catch { /* o servidor descarta o aparelho no próximo envio */ }
}

export async function sendTestPush(): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke("exam-reminders", { body: { action: "test" } });
  return !error && data?.delivered > 0;
}
