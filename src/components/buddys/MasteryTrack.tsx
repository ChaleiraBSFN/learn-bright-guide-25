import { useEffect, useRef, type ReactNode } from "react";
import { Check, Crown, Frame, Lock, Shield, Sparkles, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { MASTERY_LEVELS, METAL_COLOR, levelPoints, masteryFrame, masteryOf, masteryTitle, type MasteryRewardKind } from "@/lib/buddyMastery";
import { RARITY, stageOf, type OwnedBuddy, type Species } from "@/lib/buddys";
import { tx } from "@/i18n/tx";

const REWARD_ICON: Record<MasteryRewardKind, typeof Crown> = {
  titulo: Crown,
  emblema: Shield,
  moldura: Frame,
  xp: Zap,
  aura: Sparkles,
};

/** Moldura de maestria em volta do desenho (bronze, prata, ouro; Mestre com aura girando). */
export function MasteryRing({ level, size, children }: { level: number; size: number; children: ReactNode }) {
  const frame = masteryFrame(level);
  if (!frame) return <>{children}</>;
  const c = METAL_COLOR[frame];
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size + 14, height: size + 14 }}>
      {frame === "mestre" && (
        <span aria-hidden="true" className="absolute inset-0 rounded-full opacity-80 blur-[2px] motion-safe:animate-[spin_6s_linear_infinite]"
          style={{ background: "conic-gradient(from 0deg, #F43F5E, #F59E0B, #22C55E, #38BDF8, #8B5CF6, #E879F9, #F43F5E)" }} />
      )}
      <span aria-hidden="true" className="absolute inset-[3px] rounded-full bg-background" style={{ boxShadow: `inset 0 0 0 3px ${c}, 0 0 18px -6px ${c}` }} />
      <span className="relative">{children}</span>
    </span>
  );
}

/** Selo pequeno com o nível de maestria (para os cards da coleção). */
export function MasteryBadge({ level, className = "" }: { level: number; className?: string }) {
  if (level <= 0) return null;
  const lv = MASTERY_LEVELS[level - 1];
  const c = METAL_COLOR[lv.metal];
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-px text-[10px] font-black tabular-nums ${className}`}
      style={{ background: `${c}2E`, color: c, boxShadow: `inset 0 0 0 1px ${c}66` }} title={tx("Maestria: {nivel}").replace("{nivel}", tx(lv.name))}>
      {level >= 10 ? <Crown className="h-2.5 w-2.5" /> : <Shield className="h-2.5 w-2.5" />}{level}
    </span>
  );
}

interface Props {
  species: Species | null;
  own: OwnedBuddy | undefined;
  isActive: boolean;
  signedIn: boolean;
  onClose: () => void;
  onChoose: (sp: Species) => void;
}

/** Trilha de maestria de um Buddy: 10 níveis (Bronze I → Mestre), com prêmios e progresso. */
export function MasteryTrack({ species, own, isActive, signedIn, onClose, onChoose }: Props) {
  const sp = species;
  const m = sp ? masteryOf(sp, own?.mastery ?? 0) : null;
  const title = m ? masteryTitle(m.level) : null;
  const currentRef = useRef<HTMLLIElement>(null);
  // Abre já mostrando o nível em que o aluno está.
  useEffect(() => {
    if (!sp) return;
    const id = window.setTimeout(() => currentRef.current?.scrollIntoView({ block: "center" }), 60);
    return () => window.clearTimeout(id);
  }, [sp]);
  return (
    <Dialog open={!!sp} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[calc(100svh-1.5rem)] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-3xl p-0 sm:max-w-md">
        {sp && m && (
          <>
            <div className="relative shrink-0 border-b border-foreground/10 px-5 pb-4 pt-5"
              style={{ background: `linear-gradient(160deg, ${(m.current ? METAL_COLOR[m.current.metal] : RARITY[sp.rarity].color)}33, transparent 70%)` }}>
              <div className="flex items-center gap-4 pr-6">
                <MasteryRing level={m.level} size={84}>
                  <BuddyArt species={sp} stage={stageOf(own?.xp ?? 0).key} shiny={!!own?.useShiny} size={84} />
                </MasteryRing>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx("Trilha de maestria")}</p>
                  <DialogTitle className="font-display text-2xl font-black leading-tight">{sp.name}</DialogTitle>
                  <DialogDescription className="lb-ink text-sm font-semibold" style={{ color: m.current ? METAL_COLOR[m.current.metal] : undefined }}>
                    {m.current ? tx(m.current.name) : tx("Ainda sem nível")}
                    {title && <span className="font-normal text-muted-foreground"> · {tx(title).replace("{nome}", sp.name)}</span>}
                  </DialogDescription>
                </div>
              </div>
              <div className="mt-3 space-y-1">
                <div className="flex justify-between text-xs font-semibold tabular-nums text-muted-foreground">
                  <span>{tx("{n} de {t} pontos").replace("{n}", String(m.points)).replace("{t}", String(m.total))}</span>
                  <span>{m.done ? tx("Maestria completa!") : tx("Faltam {n} para {nivel}").replace("{n}", String(m.to - m.points)).replace("{nivel}", tx(m.next!.name))}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-[#D08A4E] via-[#FBBF24] to-[#E879F9]" style={{ width: `${Math.round((m.points / m.total) * 100)}%` }} />
                </div>
              </div>
            </div>

            <ol className="flex-1 space-y-0 overflow-y-auto overscroll-contain px-5 py-4">
              {MASTERY_LEVELS.map((lv, i) => {
                const need = levelPoints(sp.rarity, lv);
                const got = m.level >= lv.level;
                const current = m.level + 1 === lv.level;
                const c = METAL_COLOR[lv.metal];
                const Icon = REWARD_ICON[lv.reward.kind];
                const last = i === MASTERY_LEVELS.length - 1;
                return (
                  <li key={lv.level} ref={current || (m.done && last) ? currentRef : undefined} className="relative flex gap-3 pb-3">
                    {!last && (
                      <span aria-hidden="true" className="absolute left-[17px] top-9 bottom-0 w-0.5 rounded-full"
                        style={{ background: got ? c : "hsl(var(--foreground) / 0.12)" }} />
                    )}
                    <span className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black tabular-nums ${current ? "motion-safe:animate-pulse" : ""}`}
                      style={got ? { background: c, color: "#111827", boxShadow: `0 0 16px -4px ${c}` } : { background: "hsl(var(--card))", color: current ? c : "hsl(var(--muted-foreground))", boxShadow: `inset 0 0 0 2px ${current ? c : "hsl(var(--foreground) / 0.15)"}` }}>
                      {got ? <Check className="h-4 w-4" /> : lv.level}
                    </span>
                    <div className={`min-w-0 flex-1 rounded-2xl p-3 ring-1 ${current ? "bg-card ring-2" : got ? "bg-card/70 ring-foreground/10" : "bg-card/30 ring-foreground/5"}`}
                      style={current ? { boxShadow: `inset 0 0 0 1px ${c}` } : undefined}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="lb-ink font-display text-sm font-black" style={{ color: got || current ? c : undefined }}>{tx(lv.name)}</p>
                        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{got ? tx("Conquistado") : tx("{n} pts").replace("{n}", String(need))}</span>
                      </div>
                      <p className={`mt-1 flex items-start gap-1.5 text-xs ${got ? "text-foreground" : "text-muted-foreground"}`}>
                        {got || current ? <Icon className="mt-px h-3.5 w-3.5 shrink-0" style={{ color: c }} /> : <Lock className="mt-px h-3.5 w-3.5 shrink-0" />}
                        {tx(lv.reward.text).replace("{nome}", sp.name)}
                      </p>
                      {current && (
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                          <div className="h-full rounded-full" style={{ width: `${Math.round(m.progress * 100)}%`, background: c }} />
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>

            <div className="shrink-0 space-y-2 border-t border-foreground/10 px-5 py-4 text-left">
              <p className="text-xs text-muted-foreground">{tx("Ganhe pontos estudando com {nome} como companheiro: 1 por minuto no cronômetro e 2 por resposta certa. Ao completar a trilha, você entra no Top global de Maestria.").replace("{nome}", sp.name)}</p>
              {!signedIn ? (
                <p className="text-xs font-semibold text-accent">{tx("Entre na sua conta para a maestria contar e aparecer no ranking.")}</p>
              ) : !own ? null : isActive ? (
                <p className="text-xs font-semibold text-primary">{tx("{nome} é seu companheiro: cada sessão já conta para esta trilha.").replace("{nome}", sp.name)}</p>
              ) : (
                <Button variant="hero" className="w-full rounded-full" onClick={() => onChoose(sp)}>{tx("Escolher como companheiro")}</Button>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
