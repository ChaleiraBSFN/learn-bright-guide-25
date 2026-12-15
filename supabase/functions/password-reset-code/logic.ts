/** Regras puras da recuperação de senha por código (testadas em node). */

const HOUR = 3600_000;
const MAX_PER_EMAIL = 6;
const MAX_PER_IP = 20;

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** Decide se um novo código pode ser enviado, a partir dos pedidos da última hora. */
export function rateDecision({ emailTimes, ipTimes, now }: { emailTimes: number[]; ipTimes: number[]; now: number }):
  { allowed: true } | { allowed: false; retryAfter: number } {
  const recent = (times: number[]) => times.filter((t) => now - t < HOUR).sort((a, b) => a - b);
  const byEmail = recent(emailTimes);
  const byIp = recent(ipTimes);
  const waits: number[] = [];
  if (byEmail.length >= MAX_PER_EMAIL) waits.push(HOUR - (now - byEmail[byEmail.length - MAX_PER_EMAIL]));
  if (byIp.length >= MAX_PER_IP) waits.push(HOUR - (now - byIp[byIp.length - MAX_PER_IP]));
  if (!waits.length) return { allowed: true };
  return { allowed: false, retryAfter: Math.ceil(Math.max(...waits) / 1000) };
}

const COPY = {
  "pt-BR": {
    subject: "Seu código para criar uma nova senha",
    title: "Criar uma nova senha",
    intro: "Use este código no Learn Buddy para criar uma nova senha:",
    expire: "O código vale por pouco tempo e só pode ser usado uma vez.",
    ignore: "Se você não pediu isso, ignore este e-mail. Sua senha continua a mesma.",
  },
  en: {
    subject: "Your code to create a new password",
    title: "Create a new password",
    intro: "Use this code on Learn Buddy to create a new password:",
    expire: "The code is valid for a short time and can only be used once.",
    ignore: "If you didn't ask for this, ignore this email. Your password stays the same.",
  },
  es: {
    subject: "Tu código para crear una nueva contraseña",
    title: "Crear una nueva contraseña",
    intro: "Usa este código en Learn Buddy para crear una nueva contraseña:",
    expire: "El código vale por poco tiempo y solo se puede usar una vez.",
    ignore: "Si no lo pediste, ignora este correo. Tu contraseña sigue igual.",
  },
} as const;

/** Monta o e-mail com o código. O código é só dígitos, então nunca entra HTML de fora. */
export function resetEmail(code: string, lang: unknown) {
  if (!/^\d{4,10}$/.test(code)) throw new Error("invalid code");
  const key = typeof lang === "string" && lang.toLowerCase().startsWith("en") ? "en"
    : typeof lang === "string" && lang.toLowerCase().startsWith("es") ? "es"
    : "pt-BR";
  const c = COPY[key];
  const html = `<!DOCTYPE html><html><body style="margin:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1f2937">
<div style="max-width:480px;margin:0 auto;padding:32px 20px">
<div style="background:#ffffff;border-radius:16px;padding:32px 24px;text-align:center">
<p style="margin:0 0 4px;font-size:14px;color:#6b7280">Learn Buddy</p>
<h1 style="margin:0 0 16px;font-size:22px">${c.title}</h1>
<p style="margin:0 0 20px;font-size:15px">${c.intro}</p>
<p style="margin:0 0 20px;font-size:34px;font-weight:700;letter-spacing:8px;font-family:Menlo,Consolas,monospace">${code}</p>
<p style="margin:0 0 8px;font-size:13px;color:#6b7280">${c.expire}</p>
<p style="margin:0;font-size:13px;color:#6b7280">${c.ignore}</p>
</div></div></body></html>`;
  const text = `${c.title}\n\n${c.intro}\n\n${code}\n\n${c.expire}\n${c.ignore}`;
  return { subject: c.subject, html, text };
}

/** O login respondeu que não existe conta com esse e-mail (e não um erro qualquer do servidor). */
export function isMissingAccount(err: { message?: string; code?: string; status?: number } | null | undefined): boolean {
  if (!err) return false;
  if (err.code === "user_not_found") return true;
  return /not.?found/i.test(err.message ?? "") && (err.status === undefined || err.status === 404 || err.status === 400 || err.status === 422);
}

export type Delivery = "sent" | "delivered" | "failed" | "unknown";

/** Traduz o último evento do Resend no que a tela mostra ao aluno. */
export function deliveryStatus(lastEvent: unknown): Delivery {
  if (typeof lastEvent !== "string") return "unknown";
  if (["delivered", "opened", "clicked", "complained"].includes(lastEvent)) return "delivered";
  if (["bounced", "failed", "canceled"].includes(lastEvent)) return "failed";
  return "sent";
}

/** Id de e-mail do Resend (UUID); qualquer outra coisa é recusada antes de chamar a API. */
export function isEmailId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export type Sender =
  | { kind: "gmail"; user: string; pass: string }
  | { kind: "resend"; from: string; key: string };

/**
 * Por onde sai o e-mail com o código: o Gmail do site (GMAIL_USER + GMAIL_APP_PASSWORD, uma
 * "senha de app" do Google) tem prioridade; senão o Resend com domínio verificado; senão nenhum,
 * e o site manda o e-mail com link do próprio login.
 */
export function pickSender(env: Record<string, string | undefined>): Sender | null {
  const user = normalizeEmail(env.GMAIL_USER);
  const pass = (env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");
  if (user && pass) return { kind: "gmail", user, pass };
  if (env.RESET_CODE_FROM && env.RESEND_API_KEY) return { kind: "resend", from: env.RESET_CODE_FROM, key: env.RESEND_API_KEY };
  return null;
}

export type SmtpFailure = "auth" | "timeout" | "connection" | "other";

/** Classifica a falha do envio pelo Gmail sem repassar a mensagem original (que pode ter dados da conta). */
export function smtpFailureReason(err: unknown): SmtpFailure {
  const e = (typeof err === "object" && err !== null ? err : {}) as { code?: string; message?: string };
  const code = e.code ?? "";
  const msg = (e.message ?? "").toLowerCase();
  if (code === "EAUTH" || msg.includes("invalid login") || msg.includes("username and password")) return "auth";
  if (code === "ETIMEDOUT" || msg.includes("timeout")) return "timeout";
  if (code === "ECONNECTION" || code === "ESOCKET" || msg.includes("econnrefused") || msg.includes("econnreset")) return "connection";
  return "other";
}
