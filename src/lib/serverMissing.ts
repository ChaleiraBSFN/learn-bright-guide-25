/**
 * Diz se um erro do servidor significa "essa função ou tabela ainda não existe no banco"
 * (a migração não foi aplicada), para a tela explicar isso em vez de mostrar um erro técnico.
 */
export function isServerMissing(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const { code, message } = e as { code?: unknown; message?: unknown };
  if (code === "PGRST202" || code === "PGRST205") return true;
  return typeof message === "string" && /schema cache|could not find the (function|table)/i.test(message);
}
