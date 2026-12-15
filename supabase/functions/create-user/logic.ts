/** Regras puras do cadastro (testadas em node). */

export type SignupErrorCode = "weak_password" | "rate" | "generic";

/**
 * Traduz o erro do login em algo que o aluno pode corrigir. Senha fraca/vazada e limite de envio
 * são informados; o resto fica genérico para não revelar se o e-mail já tem conta.
 */
export function signupErrorCode(err: { code?: string; message?: string; status?: number } | null | undefined): SignupErrorCode {
  if (!err) return "generic";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();
  if (code === "weak_password" || msg.includes("weak") || msg.includes("at least")) return "weak_password";
  if (err.status === 429 || code.startsWith("over_") || msg.includes("rate limit")) return "rate";
  return "generic";
}
