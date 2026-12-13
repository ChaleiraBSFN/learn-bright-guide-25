import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuddyArt, EggArt } from "./BuddyArt";
import { RARITY, TIERS, speciesById, type TierKey } from "@/lib/buddys";
import { tx } from "@/i18n/tx";
import { useSiteSettings } from "@/hooks/useSiteSettings";

/** Buddy de exemplo que cada ovo pode chocar. */
const SAMPLE: Record<TierKey, { id: string; shiny?: boolean }> = {
  pingo: { id: "brotinho" },
  broto: { id: "petalinha" },
  estrela: { id: "prismo" },
  cometa: { id: "aurora", shiny: true },
  coroa: { id: "cronos" },
  supremo: { id: "imperador" },
};

/** Banner que passa sozinho mostrando cada ovo por tempo de estudo e o Buddy que ele choca. */
export function BuddysBanner({ className = "" }: { className?: string }) {
  const navigate = useNavigate();
  const routineOn = useSiteSettings().settings.features.routineEnabled;
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = TIERS.length;
  const t = TIERS[i];
  const sp = speciesById(SAMPLE[t.key].id)!;
  const sup = t.key === "supremo";
  const go = (d: number) => setI((v) => (v + d + n) % n);

  useEffect(() => {
    if (paused || reduce) return;
    const id = window.setInterval(() => { if (!document.hidden) setI((v) => (v + 1) % n); }, 4000);
    return () => window.clearInterval(id);
  }, [paused, reduce, n]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={tx("Buddys: um ovo para cada tempo de estudo")}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)} onBlurCapture={() => setPaused(false)}
      className={`relative overflow-hidden rounded-3xl p-5 text-left ring-1 ring-foreground/10 sm:p-6 ${className}`}
      style={{ background: sup ? "linear-gradient(135deg, #C026D333, #8B5CF633 45%, #F59E0B22)" : `linear-gradient(135deg, ${t.colors[1]}33, transparent 70%)` }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full blur-3xl" style={{ background: `${t.colors[1]}55` }} />
      <div className="relative flex items-center gap-4 sm:gap-6">
        <AnimatePresence mode="wait">
          <motion.div key={t.key} className="flex shrink-0 items-center"
            initial={reduce ? false : { opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -20 }} transition={{ duration: 0.35 }}>
            <EggArt tier={t.key} size={74} still />
            <ArrowRight className="mx-0.5 h-5 w-5 text-muted-foreground" />
            <BuddyArt species={sp} stage="mestre" shiny={SAMPLE[t.key].shiny} size={96} />
          </motion.div>
        </AnimatePresence>
        <div className="min-w-0 flex-1">
          <p className="lb-ink text-xs font-black uppercase tracking-wider" style={{ color: t.colors[1] }}>
            {tx("Novo · Buddys")} · {t.min >= 120 ? tx("2 h ou mais") : `${t.min} min`}
          </p>
          <h3 className="font-display text-xl font-black leading-tight sm:text-2xl">
            {sup ? <span className="bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#8B5CF6] bg-clip-text text-transparent">{tx(t.label)}</span> : tx(t.label)}
          </h3>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{tx(t.desc)}</p>
          <p className="mt-1 text-xs font-semibold">
            {tx("Exemplo:")} {sp.name} <span className="lb-ink" style={{ color: RARITY[sp.rarity].color }}>· {tx(RARITY[sp.rarity].label)}</span>{SAMPLE[t.key].shiny ? ` · ✨ ${tx("Brilhante")}` : ""}
          </p>
        </div>
      </div>
      <div className="relative mt-4 flex flex-wrap items-center gap-2">
        {routineOn && <Button size="sm" variant="hero" className="gap-1.5 rounded-full" onClick={() => navigate("/rotina")}><Play className="h-4 w-4" />{tx("Estudar e chocar")}</Button>}
        <Button size="sm" variant="outline" className="rounded-full" onClick={() => navigate("/buddys")}>{tx("Ver meus Buddys")}</Button>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" aria-label={tx("Anterior")} onClick={() => go(-1)} className="grid h-8 w-8 place-items-center rounded-full bg-card/70 ring-1 ring-foreground/10 active:scale-95"><ChevronLeft className="h-4 w-4" /></button>
          <div className="flex gap-1 px-1" role="tablist" aria-label={tx("Escolher ovo")}>
            {TIERS.map((x, k) => (
              <button key={x.key} type="button" role="tab" aria-selected={k === i} aria-label={tx(x.label)} onClick={() => setI(k)}
                className={`h-2 rounded-full transition-all ${k === i ? "w-5" : "w-2 bg-foreground/25"}`} style={k === i ? { background: x.colors[1] } : undefined} />
            ))}
          </div>
          <button type="button" aria-label={tx("Próximo")} onClick={() => go(1)} className="grid h-8 w-8 place-items-center rounded-full bg-card/70 ring-1 ring-foreground/10 active:scale-95"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
    </section>
  );
}
