import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuddyArt, EggArt } from "./BuddyArt";
import { HatchDialog } from "./HatchDialog";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { speciesById, type StudyResult } from "@/lib/buddys";
import { claimGift, loadGift, type GiftInfo } from "@/lib/buddysServer";
import { daysUntil, formatGiftDay, giftPhase } from "@/lib/buddyGiftDay";
import { tx } from "@/i18n/tx";

export interface BuddyGiftBannerViewProps {
  gift: GiftInfo;
  loggedIn: boolean;
  claiming: boolean;
  onClaim: () => void;
  onSignup: () => void;
  onOpenCollection: () => void;
}

/** Só o visual do anúncio; quem decide o dia e o resgate é o servidor. */
export function BuddyGiftBannerView({ gift, loggedIn, claiming, onClaim, onSignup, onOpenCollection }: BuddyGiftBannerViewProps) {
  const { i18n } = useTranslation();
  const phase = giftPhase(gift.day, gift.today);
  if (phase === "after") return null;

  const dayLabel = formatGiftDay(gift.day, i18n.language);
  const left = daysUntil(gift.day, gift.today);
  const shown = speciesById(gift.claimed ? gift.claimedSpecies : gift.species);

  let title: string;
  let sub: string;
  if (phase === "before") {
    title = tx("{dia}: quem tiver conta resgata um Buddy de presente!").replace("{dia}", dayLabel);
    sub = tx("Só nesse dia — no dia seguinte acaba.");
  } else if (gift.claimed) {
    title = tx("Presente resgatado ✓");
    sub = shown ? tx("{nome} já está na sua coleção.").replace("{nome}", shown.name) : tx("Obrigado por estudar com a gente!");
  } else if (loggedIn) {
    title = tx("Seu presente chegou!");
    sub = tx("Resgate hoje — amanhã acaba.");
  } else {
    title = tx("Hoje tem presente: um Buddy para quem tiver conta!");
    sub = tx("Crie sua conta e resgate hoje — amanhã acaba.");
  }

  return (
    <section
      data-testid="buddy-gift-banner"
      aria-label={tx("Presente de Buddy")}
      className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-primary/10 via-card/70 to-secondary/10 p-2.5 ring-1 ring-primary/25 sm:gap-4 sm:rounded-3xl sm:p-5"
    >
      {/* No celular: faixa de uma linha; etiquetas e recado só no PC. */}
      <div className="flex w-11 shrink-0 items-center justify-center sm:w-20">
        {shown ? (
          <>
            <span className="sm:hidden"><BuddyArt species={shown} shiny={gift.claimed ? gift.claimedShiny : gift.shiny} stage="filhote" size={44} still /></span>
            <span className="hidden sm:block"><BuddyArt species={shown} shiny={gift.claimed ? gift.claimedShiny : gift.shiny} stage="filhote" size={72} still /></span>
          </>
        ) : (
          <>
            <span className="sm:hidden"><EggArt tier={gift.tier} progress={phase === "today" ? 1 : 0.5} size={40} still /></span>
            <span className="hidden sm:block"><EggArt tier={gift.tier} progress={phase === "today" ? 1 : 0.5} size={64} still /></span>
          </>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
        <p className="flex items-start gap-2 font-display text-sm font-black leading-tight sm:text-lg sm:leading-snug">
          <Gift className="mt-0.5 hidden h-5 w-5 shrink-0 text-primary sm:block" aria-hidden="true" />
          <span className="line-clamp-2 sm:line-clamp-none">{title}</span>
        </p>
        <p className="line-clamp-1 text-xs font-semibold text-muted-foreground sm:line-clamp-none sm:text-sm">{sub}</p>
        <div className="hidden flex-wrap gap-1.5 pt-1 sm:flex">
          {phase === "before" && (
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
              {left === 1 ? tx("Falta 1 dia") : tx("Faltam {n} dias").replace("{n}", String(left))}
            </span>
          )}
          {!gift.claimed && shown && (
            <span className="rounded-full bg-secondary/15 px-2.5 py-0.5 text-xs font-bold text-secondary">{shown.name}</span>
          )}
          {!gift.claimed && !shown && (
            <span className="rounded-full bg-secondary/15 px-2.5 py-0.5 text-xs font-bold text-secondary">{tx("Buddy surpresa")}</span>
          )}
          {!gift.claimed && gift.shiny && (
            <span className="rounded-full bg-[#FDE047]/20 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-[#FDE047]">✨ {tx("Brilhante garantido")}</span>
          )}
        </div>
        {gift.message && !gift.claimed && <p className="hidden pt-1 text-sm italic text-muted-foreground sm:block">“{gift.message}”</p>}
      </div>
      <div className="shrink-0 empty:hidden">
        {phase === "today" && loggedIn && !gift.claimed && (
          <Button variant="hero" className="h-9 gap-2 rounded-full px-4 sm:h-10" onClick={onClaim} disabled={claiming}>
            <Gift className="h-4 w-4" />
            {claiming ? tx("Abrindo o presente…") : (
              <><span className="sm:hidden">{tx("Resgatar")}</span><span className="hidden sm:inline">{tx("Resgatar meu Buddy")}</span></>
            )}
          </Button>
        )}
        {!loggedIn && (
          <Button variant="hero" className="h-9 rounded-full px-4 sm:h-10" onClick={onSignup}>{tx("Criar conta")}</Button>
        )}
        {gift.claimed && (
          <Button variant="outline" className="h-9 rounded-full px-4 sm:h-10" onClick={onOpenCollection}>
            <span className="sm:hidden">{tx("Ver")}</span><span className="hidden sm:inline">{tx("Ver meus Buddys")}</span>
          </Button>
        )}
      </div>
    </section>
  );
}

/** Anúncio do presente de Buddy na página inicial (antes e durante o dia marcado). */
export function BuddyGiftBanner() {
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const navigate = useNavigate();
  const { toast } = useToast();
  const [gift, setGift] = useState<GiftInfo | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [result, setResult] = useState<StudyResult | null>(null);

  const refresh = useCallback(async () => setGift(await loadGift()), []);
  useEffect(() => { void refresh(); }, [refresh, uid]);

  const claim = async () => {
    if (!uid || !gift || claiming) return;
    setClaiming(true);
    try {
      const r = await claimGift(uid);
      if (r.result?.hatched) {
        setResult(r.result);
        setGift({ ...gift, claimed: true, claimedSpecies: r.result.hatched.species.id, claimedShiny: r.result.hatched.shiny });
      } else {
        toast({ title: r.already ? tx("Você já resgatou este presente.") : tx("Você já tem todos os Buddys desse ovo!") });
        await refresh();
      }
    } catch (e) {
      const ended = e instanceof Error && e.message === "no_gift_today";
      toast({ title: ended ? tx("O presente de hoje já acabou.") : tx("Não deu para abrir o presente agora. Tente de novo."), variant: "destructive" });
      if (ended) await refresh();
    } finally {
      setClaiming(false);
    }
  };

  if (!gift) return null;
  return (
    <>
      <BuddyGiftBannerView
        gift={gift}
        loggedIn={!!uid}
        claiming={claiming}
        onClaim={() => void claim()}
        onSignup={() => navigate("/auth")}
        onOpenCollection={() => navigate("/buddys")}
      />
      <HatchDialog result={result} onClose={() => setResult(null)} gift={{ message: gift.message }} />
    </>
  );
}
