import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { BUDDYS_EVENT, loadBuddys, type BuddyState } from "@/lib/buddys";
import { fetchServerBuddys } from "@/lib/buddysServer";

/**
 * Coleção de Buddys da conta atual. Com login, a coleção vem do servidor (e fica copiada no aparelho);
 * sem login, fica só neste aparelho.
 */
export function useBuddys() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const [state, setState] = useState<BuddyState>(() => loadBuddys(uid));
  useEffect(() => {
    const sync = () => setState(loadBuddys(uid));
    sync();
    if (uid) void fetchServerBuddys(uid);
    window.addEventListener(BUDDYS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BUDDYS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [uid]);
  return { uid, state };
}
