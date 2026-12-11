import Stripe from "npm:stripe@18.5.0";

/** Domínios para onde o Stripe pode mandar o aluno de volta depois do pagamento. */
const ALLOWED_ORIGINS = [
  "https://studdybuddy.com.br",
  "https://www.studdybuddy.com.br",
  "https://learnbuddy.com.br",
  "https://www.learnbuddy.com.br",
  "https://learn-bright-guide-25.lovable.app",
];

export const safeOrigin = (origin: string | null) =>
  origin && (ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[\w-]+\.lovable\.app$/.test(origin) || /^http:\/\/localhost:\d+$/.test(origin))
    ? origin
    : ALLOWED_ORIGINS[0];

/** Só confia no e-mail da conta se ele foi confirmado (impede alguém de "pegar" o Pro de outra pessoa com o mesmo e-mail). */
export const hasVerifiedEmail = (user: { email?: string | null; email_confirmed_at?: string | null; confirmed_at?: string | null }) =>
  Boolean(user.email && (user.email_confirmed_at || user.confirmed_at));

/**
 * Encontra o cliente Stripe desta conta.
 * 1º pelo id da conta gravado nos metadados (checkouts novos); 2º pelo e-mail confirmado (clientes antigos).
 */
export async function findCustomerId(stripe: Stripe, user: { id: string; email: string }): Promise<string | undefined> {
  try {
    const byMeta = await stripe.customers.search({ query: `metadata['user_id']:'${user.id}'`, limit: 1 });
    if (byMeta.data[0]) return byMeta.data[0].id;
  } catch {
    // busca pode não estar disponível em algumas contas; cai para o e-mail
  }
  const byEmail = await stripe.customers.list({ email: user.email, limit: 1 });
  const customer = byEmail.data[0];
  if (!customer) return undefined;
  // Cliente já ligado a OUTRA conta do site: não reutiliza.
  const linked = customer.metadata?.user_id;
  if (linked && linked !== user.id) return undefined;
  if (!linked) {
    try { await stripe.customers.update(customer.id, { metadata: { ...customer.metadata, user_id: user.id } }); } catch { /* opcional */ }
  }
  return customer.id;
}
