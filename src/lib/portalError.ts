/** Por que o portal de assinatura do Stripe não abriu, para mostrar a mensagem certa ao aluno. */
export type PortalFailure = "test_mode" | "no_customer" | "email_not_verified" | "generic";

export function portalFailure({ testMode, code }: { testMode: boolean; code?: unknown }): PortalFailure {
  // O Pro de teste do admin é liberado sem pagamento: não existe assinatura no Stripe para gerenciar.
  if (testMode) return "test_mode";
  if (code === "no_customer") return "no_customer";
  if (code === "email_not_verified") return "email_not_verified";
  return "generic";
}
