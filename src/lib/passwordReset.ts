/** Regras da recuperação de senha por código no site (testadas em node). */

/** Só os dígitos do código, como o aluno digitou ou colou. */
export const cleanCode = (value: string) => value.replace(/\D/g, "").slice(0, 10);

export type ResetErrorKind = "code_invalid" | "weak" | "same" | "rate" | "session" | "generic";

/** Traduz o erro do login do Supabase para a mensagem que o aluno vai ver. */
export function resetErrorKind(err: { code?: string; message?: string; status?: number } | null | undefined): ResetErrorKind {
  if (!err) return "generic";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  if (err.status === 429 || code.startsWith("over_") || msg.includes("rate limit")) return "rate";
  if (code === "otp_expired" || code === "otp_disabled" || msg.includes("expired or is invalid") || msg.includes("token")) return "code_invalid";
  if (code === "same_password" || msg.includes("different from the old")) return "same";
  if (code === "weak_password" || msg.includes("weak") || msg.includes("at least")) return "weak";
  if (code === "session_not_found" || msg.includes("session missing")) return "session";
  return "generic";
}
