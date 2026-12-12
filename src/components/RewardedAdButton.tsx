import { useCallback, useEffect, useRef, useState } from "react";
import { Gift, Loader2, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useToast } from "@/hooks/use-toast";
import { getAdConsent } from "@/lib/adConsent";
import { isValidAdUnitPath } from "@/lib/siteSettings";
import { tx } from "@/i18n/tx";

/* Tipos mínimos do Google Publisher Tag (anúncio premiado do Ad Manager). */
type GptSlot = { addService: (s: unknown) => GptSlot };
type RewardedEvent = { slot: GptSlot; makeRewardedVisible?: () => void; isEmpty?: boolean };
interface GoogleTag {
  cmd: Array<() => void>;
  enums: { OutOfPageFormat: { REWARDED: number } };
  defineOutOfPageSlot: (path: string, format: number) => GptSlot | null;
  pubads: () => {
    addEventListener: (name: string, cb: (e: RewardedEvent) => void) => void;
    removeEventListener?: (name: string, cb: (e: RewardedEvent) => void) => void;
    setPrivacySettings?: (s: Record<string, unknown>) => void;
  };
  enableServices: () => void;
  display: (slot: GptSlot) => void;
  destroySlots: (slots: GptSlot[]) => void;
}
declare global { interface Window { googletag?: GoogleTag } }

const GPT_SRC = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";
const loadGpt = () =>
  new Promise<GoogleTag>((resolve, reject) => {
    window.googletag = window.googletag || ({ cmd: [] } as unknown as GoogleTag);
    if (!document.querySelector(`script[src="${GPT_SRC}"]`)) {
      const s = document.createElement("script");
      s.src = GPT_SRC;
      s.async = true;
      s.crossOrigin = "anonymous";
      s.onerror = () => reject(new Error("gpt_failed"));
      document.head.appendChild(s);
    }
    window.googletag.cmd.push(() => resolve(window.googletag!));
  });

type Phase = "idle" | "loading" | "ready" | "playing";

/**
 * "Assistir anúncio e ganhar créditos" — formato premiado oficial do Google Ad Manager.
 * O aluno escolhe assistir; o Google avisa quando ele terminou (rewardedSlotGranted)
 * e só então pedimos os créditos ao servidor (que aplica limite diário e intervalo).
 * Nunca aparece para assinantes Pro nem sem login.
 */
export function RewardedAdButton({ className = "" }: { className?: string }) {
  const { user } = useAuth();
  const { isBuddy } = useSubscription();
  const { settings } = useSiteSettings();
  const { toast } = useToast();
  const cfg = settings.rewardedAds;
  const [phase, setPhase] = useState<Phase>("idle");
  const readyRef = useRef<RewardedEvent | null>(null);
  const slotRef = useRef<GptSlot | null>(null);
  const grantedRef = useRef(false);

  const cleanup = useCallback(() => {
    if (slotRef.current && window.googletag) window.googletag.destroySlots([slotRef.current]);
    slotRef.current = null;
    readyRef.current = null;
    setPhase("idle");
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const claim = useCallback(async () => {
    const { data, error } = await supabase.functions.invoke("claim-ad-reward");
    const result = data as { success?: boolean; error?: string; credits_granted?: number; credits_remaining?: number } | null;
    if (!error && result?.success) {
      window.dispatchEvent(new CustomEvent("credits_changed", { detail: { newTotal: result.credits_remaining } }));
      toast({ title: `+${result.credits_granted} créditos! 🎉`, description: tx("Obrigado por apoiar o Learn Buddy.") });
    } else {
      const reason = result?.error === "daily_limit" ? "Você já usou todos os anúncios de hoje. Volte amanhã!" : "Não foi possível liberar os créditos agora.";
      toast({ title: tx("Ops"), description: reason, variant: "destructive" });
    }
  }, [toast]);

  const start = async () => {
    if (phase !== "idle") return;
    setPhase("loading");
    grantedRef.current = false;
    try {
      const gt = await loadGpt();
      const slot = gt.defineOutOfPageSlot(cfg.adUnitPath.trim(), gt.enums.OutOfPageFormat.REWARDED);
      if (!slot) throw new Error("unsupported");
      slotRef.current = slot;
      slot.addService(gt.pubads());
      if (getAdConsent() !== "personalized") gt.pubads().setPrivacySettings?.({ nonPersonalizedAds: true });

      const pub = gt.pubads();
      pub.addEventListener("rewardedSlotReady", (e) => {
        if (e.slot !== slotRef.current) return;
        readyRef.current = e;
        setPhase("ready");
      });
      pub.addEventListener("rewardedSlotGranted", (e) => {
        if (e.slot !== slotRef.current) return;
        grantedRef.current = true;
      });
      pub.addEventListener("rewardedSlotClosed", (e) => {
        if (e.slot !== slotRef.current) return;
        if (grantedRef.current) void claim();
        cleanup();
      });
      pub.addEventListener("slotRenderEnded", (e) => {
        if (e.slot !== slotRef.current || !e.isEmpty) return;
        toast({ title: tx("Sem anúncio disponível agora"), description: tx("Tente de novo daqui a pouco.") });
        cleanup();
      });
      gt.enableServices();
      gt.display(slot);
    } catch {
      toast({ title: tx("Anúncio indisponível"), description: tx("Seu navegador ou bloqueador impediu o anúncio."), variant: "destructive" });
      cleanup();
    }
  };

  const watch = () => {
    setPhase("playing");
    readyRef.current?.makeRewardedVisible?.();
  };

  if (!user || isBuddy || !cfg.enabled || !isValidAdUnitPath(cfg.adUnitPath)) return null;

  return (
    <div className={`liquid-glass flex flex-wrap items-center gap-3 rounded-2xl p-4 ${className}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
        <Gift className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Ganhe {cfg.creditsPerAd} créditos</p>
        <p className="text-xs text-muted-foreground">Assista a um anúncio curto até o fim. Até {cfg.dailyLimit} por dia.</p>
      </div>
      {phase === "ready" ? (
        <Button onClick={watch} className="gap-2 rounded-full"><PlayCircle className="h-4 w-4" /> {tx("Assistir agora")}</Button>
      ) : (
        <Button onClick={start} disabled={phase !== "idle"} variant="outline" className="gap-2 rounded-full">
          {phase === "idle" ? <><PlayCircle className="h-4 w-4" /> {tx("Assistir anúncio")}</> : <><Loader2 className="h-4 w-4 animate-spin" /> {tx("Preparando…")}</>}
        </Button>
      )}
    </div>
  );
}
