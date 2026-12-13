import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BuddyArt, EggArt } from "./BuddyArt";
import { FAMILIES, MAX_COPIES, RARITY, RARITY_PERKS, perkLines, type StudyResult } from "@/lib/buddys";
import { eventBySpecies } from "@/lib/buddyEvents";
import { tx } from "@/i18n/tx";

const CONFETTI = Array.from({ length: 18 }, (_, i) => i);

/** Nascimento (ou evolução) de um Buddy: ovo balança, racha e o Buddy aparece. Com `gift`, é o presente da equipe. */
export function HatchDialog({ result, onClose, gift }: { result: StudyResult | null; onClose: () => void; gift?: { message: string | null } }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const open = !!(result && (result.hatched || result.evolved));
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!open) { setRevealed(false); return; }
    if (!result?.hatched || reduce) { setRevealed(true); return; }
    const t = setTimeout(() => setRevealed(true), 1700);
    return () => clearTimeout(t);
  }, [open, result, reduce]);

  if (!result) return null;
  const sp = result.hatched?.species ?? result.evolved?.species;
  if (!sp) return null;
  const rarity = RARITY[sp.rarity];
  const supremo = sp.rarity === "supremo";
  const shiny = !!result.hatched?.shiny;
  const title = result.hatched
    ? supremo ? tx("Um Buddy SUPREMO nasceu!") : (result.hatched.isNew ? tx("Um Buddy novo nasceu!") : tx("Nasceu outro {nome}!").replace("{nome}", sp.name))
    : tx("{nome} evoluiu!").replace("{nome}", sp.name);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="overflow-hidden rounded-3xl text-center sm:max-w-sm">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" style={{ background: `radial-gradient(60% 50% at 50% 35%, ${FAMILIES[sp.family].color}40, transparent)` }} />
        <div className="relative mx-auto grid h-48 w-48 place-items-center">
          <AnimatePresence mode="wait">
            {!revealed ? (
              <motion.div key="egg" initial={{ scale: 0.9 }} animate={{ scale: 1, rotate: [0, -8, 8, -10, 10, -6, 0] }} exit={{ scale: 1.4, opacity: 0 }} transition={{ duration: 1.5 }}>
                <EggArt tier={result.tier?.key ?? null} progress={1} size={170} still />
              </motion.div>
            ) : (
              <motion.div key="buddy" initial={reduce ? false : { scale: 0.3, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
                <BuddyArt species={sp} shiny={shiny} stage={result.evolved && !result.hatched ? (result.evolved.stage === "Mestre" ? "mestre" : "jovem") : "filhote"} size={180} />
              </motion.div>
            )}
          </AnimatePresence>
          {revealed && !reduce && CONFETTI.map((i) => {
            const a = (i / CONFETTI.length) * Math.PI * 2;
            return (
              <motion.span key={i} className="absolute h-2 w-2 rounded-full"
                style={{ background: i % 3 === 0 ? rarity.color : i % 3 === 1 ? FAMILIES[sp.family].color : "#FFFFFF" }}
                initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos(a) * 110, y: Math.sin(a) * 90, opacity: 0 }} transition={{ duration: 1.1, ease: "easeOut" }} />
            );
          })}
        </div>
        {revealed ? (
          <div className="space-y-2">
            <span className="inline-block rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider" style={{ background: `${rarity.color}26`, color: rarity.color }}>
              {tx(rarity.label)} · {tx(FAMILIES[sp.family].label)}
            </span>
            {eventBySpecies(sp.id) && <span className="ml-1.5 inline-block rounded-full bg-gradient-to-r from-[#FACC15]/25 to-[#EF4444]/25 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#FBBF24]">🎉 {tx("Evento de {evento}").replace("{evento}", tx(eventBySpecies(sp.id)!.label))}</span>}
            {shiny && <span className="ml-1.5 inline-block rounded-full bg-[#FDE047]/20 px-3 py-1 text-xs font-black uppercase tracking-wider text-[#FDE047]">✨ {tx("Brilhante")}</span>}
            {result.tier && <p className="text-xs font-semibold text-muted-foreground">{tx(result.tier.label)} · {result.tier.min >= 120 ? tx("2 h ou mais") : `${result.tier.min} min`}</p>}
            {gift && (
              <p className="text-sm font-black text-primary">🎁 {tx("Presente da equipe Learn Buddy")}</p>
            )}
            {gift?.message && <p className="text-sm italic text-muted-foreground">“{gift.message}”</p>}
            <DialogTitle className="font-display text-2xl font-black">{title}</DialogTitle>
            <p className="lb-ink font-display text-3xl font-black" style={{ color: FAMILIES[sp.family].color }}>{sp.name}</p>
            <DialogDescription className="text-sm">{tx(sp.desc)}</DialogDescription>
            {result.evolved && result.hatched && (
              <p className="text-sm font-semibold text-secondary">{tx("E seu companheiro {nome} virou {fase}!").replace("{nome}", result.evolved.species.name).replace("{fase}", tx(result.evolved.stage))}</p>
            )}
            <div className="flex flex-wrap justify-center gap-1">
              {perkLines(RARITY_PERKS[sp.rarity]).map((l) => (
                <span key={l.key} className="rounded-full bg-secondary/15 px-2 py-0.5 text-[11px] font-bold text-secondary">{tx(l.text).replace("{n}", String(l.value))}</span>
              ))}
            </div>
            {result.hatched && !result.hatched.isNew && (
              <p className="text-xs text-muted-foreground">
                {tx("Cópia {n} de {t}: +3% de XP no benefício dele e mais perto de evoluir.").replace("{n}", String(result.hatched.copies)).replace("{t}", String(MAX_COPIES))}
              </p>
            )}
            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button variant="hero" className="flex-1 rounded-full" onClick={() => { onClose(); navigate("/buddys"); }}>{tx("Ver meus Buddys")}</Button>
              <Button variant="outline" className="flex-1 rounded-full" onClick={onClose}>{tx("Continuar")}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <DialogTitle className="font-display text-2xl font-black">{tx("O ovo está chocando…")}</DialogTitle>
            <DialogDescription>{gift ? tx("Um presente chegou para você!") : tx("Seus minutos de estudo deram resultado!")}</DialogDescription>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
