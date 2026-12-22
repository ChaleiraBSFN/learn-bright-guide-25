import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { DEFAULT_STUDY_PROFILE, aiProfilePayload, inheritedProfile, parseStudyProfile, type StudyProfile } from "@/lib/studyProfile";
import { adaptiveExplanation, readScores } from "@/lib/studyPerformance";

// Com login: fica nos dados da conta (vale em qualquer aparelho); a cópia neste
// navegador é só um atalho. Sem login: fica só neste navegador.
const STORAGE_KEY = "lb_study_profile";
const EVENT = "lb_study_profile_changed";

const readLocal = (): StudyProfile => {
  try {
    return parseStudyProfile(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null"));
  } catch {
    return { ...DEFAULT_STUDY_PROFILE };
  }
};

const writeLocal = (p: StudyProfile) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* modo privado */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: p }));
};

/** Perfil atual sem React (para montar pedidos à IA). */
export const currentStudyProfile = readLocal;

export function useStudyProfile() {
  const { user, loading } = useAuth();
  const [profile, setProfile] = useState<StudyProfile>(readLocal);
  const accountRaw = user?.user_metadata?.study_profile;

  // Ao entrar: a conta manda; se a conta ainda não respondeu o ano, leva o deste aparelho para ela.
  useEffect(() => {
    if (loading || !user) return;
    const fromAccount = parseStudyProfile(accountRaw);
    if (fromAccount.answered) {
      writeLocal(fromAccount);
      setProfile(fromAccount);
    } else {
      const local = readLocal();
      if (local.answered) {
        const next = inheritedProfile(local);
        writeLocal(next);
        void supabase.auth.updateUser({ data: { study_profile: next } });
      }
    }
  }, [loading, user, accountRaw]);

  useEffect(() => {
    const onChange = (e: Event) => setProfile((e as CustomEvent<StudyProfile>).detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);

  const save = useCallback(async (patch: Partial<StudyProfile>) => {
    const next = parseStudyProfile({ ...readLocal(), ...patch, answered: true });
    writeLocal(next);
    if (user) {
      const { error } = await supabase.auth.updateUser({ data: { study_profile: next } });
      if (error) return false;
    }
    return true;
  }, [user]);

  /** Enquanto o login carrega, ainda não dá para saber se a conta já respondeu. */
  const ready = !loading;
  /** A conta ainda não passou pelas perguntas para conhecer o aluno. */
  const mustMeet = ready && !!user && !parseStudyProfile(accountRaw).onboarded;
  return { profile, save, ready, mustMeet };
}

/**
 * Perfil que vai para a IA. Com "Adaptativa", o nível das explicações segue os
 * últimos resultados de exercícios deste aluno neste navegador.
 */
export function useAiProfile() {
  const { user } = useAuth();
  const owner = user?.id ?? null;
  return useCallback(() => {
    const p = readLocal();
    const auto = p.explanation === "adaptive" ? adaptiveExplanation(readScores(owner)) : null;
    return aiProfilePayload(auto ? { ...p, explanation: auto } : p);
  }, [owner]);
}
