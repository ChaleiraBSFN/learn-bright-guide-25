import { tx } from "@/i18n/tx";

export const SITE_URL = "https://studdybuddy.com.br";

/** Compartilha o site: menu nativo do celular quando existe, senão abre o WhatsApp. */
export async function shareSite(text?: string) {
  const msg = text ?? tx("Tô estudando com o Learn Buddy: a IA explica qualquer matéria, faz perguntas e corrige na hora. É grátis!");
  const url = `${SITE_URL}/?utm_source=convite&utm_medium=share`;
  if (typeof navigator !== "undefined" && navigator.share) {
    try { await navigator.share({ title: "Learn Buddy", text: msg, url }); return; } catch { /* cancelado: cai no WhatsApp só se não houver menu */ return; }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${msg} ${url}`)}`, "_blank", "noopener,noreferrer");
}
