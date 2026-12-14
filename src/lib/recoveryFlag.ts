import { supabase } from "@/integrations/supabase/client";

const KEY = "lb_password_recovery";

/**
 * O login do Supabase lê o link de recuperação assim que o site abre e avisa com PASSWORD_RECOVERY
 * uma única vez. A página de nova senha carrega depois (sob demanda) e perdia esse aviso, mostrando
 * "link inválido" mesmo com o link certo. Este vigia é ligado na abertura e guarda o aviso.
 */
export function watchPasswordRecovery() {
  try {
    if (/[#&?]type=recovery\b/.test(window.location.hash + window.location.search)) sessionStorage.setItem(KEY, "1");
  } catch { /* sessionStorage indisponível */ }
  supabase.auth.onAuthStateChange((event) => {
    if (event !== "PASSWORD_RECOVERY") return;
    try { sessionStorage.setItem(KEY, "1"); } catch { /* ignora */ }
  });
}

export const cameFromRecovery = () => {
  try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; }
};

export const clearRecoveryFlag = () => {
  try { sessionStorage.removeItem(KEY); } catch { /* ignora */ }
};

// Liga já ao ser importado (main.tsx importa este arquivo primeiro), antes de o login ler o link.
watchPasswordRecovery();
