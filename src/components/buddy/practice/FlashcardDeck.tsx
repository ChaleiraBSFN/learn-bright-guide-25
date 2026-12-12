import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, LayoutGrid, Shuffle, SquareStack, ThumbsDown, ThumbsUp, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BuddyCard } from "@/lib/buddyPractice";
import { tx } from "@/i18n/tx";

/**
 * Baralho de flashcards: um cartão por vez com giro 3D, "sei / ainda não"
 * e atalhos de teclado (espaço vira, ← → navega, 1 ainda não, 2 sei).
 */
export function FlashcardDeck({ cards }: { cards: BuddyCard[] }) {
  const reduce = useReducedMotion();
  const [order, setOrder] = useState(() => cards.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Record<number, boolean>>({});
  const [onlyReview, setOnlyReview] = useState(false);
  const [grid, setGrid] = useState(false);
  const [dir, setDir] = useState(1);

  const deck = useMemo(() => order.filter((i) => !onlyReview || !known[i]), [order, onlyReview, known]);
  const idx = deck[Math.min(pos, Math.max(0, deck.length - 1))];
  const card = idx !== undefined ? cards[idx] : undefined;
  const knownCount = Object.values(known).filter(Boolean).length;
  const done = knownCount === cards.length;

  const go = useCallback((delta: number) => {
    setDir(delta);
    setFlipped(false);
    setPos((p) => (deck.length ? (p + delta + deck.length) % deck.length : 0));
  }, [deck.length]);

  const mark = useCallback((value: boolean) => {
    if (idx === undefined) return;
    setKnown((k) => ({ ...k, [idx]: value }));
    window.setTimeout(() => go(1), 180);
  }, [idx, go]);

  useEffect(() => {
    if (grid) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f); }
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "1") mark(false);
      else if (e.key === "2") mark(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [grid, go, mark]);

  const shuffle = () => {
    setOrder((o) => [...o].sort(() => Math.random() - 0.5));
    setPos(0);
    setFlipped(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx("🃏 Seus flashcards")}</p>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={shuffle} aria-label={tx("Embaralhar")}><Shuffle className="h-4 w-4" /></Button>
          <Button size="sm" variant="ghost" onClick={() => setGrid((g) => !g)} aria-label={grid ? "Modo foco" : "Ver todos"}>
            {grid ? <SquareStack className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Progresso de domínio */}
      <div>
        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
          <span>{knownCount} de {cards.length} dominados</span>
          {!grid && deck.length > 0 && <span className="tabular-nums">{Math.min(pos, deck.length - 1) + 1}/{deck.length}</span>}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-secondary to-primary"
            animate={{ width: `${(knownCount / cards.length) * 100}%` }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
      </div>

      {done && (
        <motion.div initial={reduce ? false : { scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex items-center gap-3 rounded-2xl border border-secondary/40 bg-secondary/10 p-4">
          <Trophy className="h-7 w-7 shrink-0 text-accent" />
          <div>
            <p className="font-display font-bold">{tx("Baralho dominado! 🎉")}</p>
            <p className="text-sm text-muted-foreground">{tx("Volte amanhã para revisar e fixar de vez.")}</p>
          </div>
        </motion.div>
      )}

      {grid ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {cards.map((c, i) => (
            <FlipCard key={i} card={c} index={i} small known={known[i]} />
          ))}
        </div>
      ) : card ? (
        <>
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div
              key={idx}
              custom={dir}
              initial={reduce ? false : { opacity: 0, x: dir * 40, rotate: dir * 2 }}
              animate={{ opacity: 1, x: 0, rotate: 0 }}
              exit={reduce ? undefined : { opacity: 0, x: dir * -40, rotate: dir * -2 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              <FlipCard card={card} index={idx} flipped={flipped} onFlip={() => setFlipped((f) => !f)} known={known[idx]} />
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-between gap-2">
            <Button variant="ghost" size="icon" onClick={() => go(-1)} aria-label={tx("Anterior")}><ChevronLeft className="h-5 w-5" /></Button>
            <div className="flex flex-1 justify-center gap-2">
              <Button variant="outline" onClick={() => mark(false)} className="gap-2 rounded-full border-accent/40 text-accent hover:bg-accent/10 hover:text-accent">
                <ThumbsDown className="h-4 w-4" /> Ainda não
              </Button>
              <Button onClick={() => mark(true)} className="gap-2 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/90">
                <ThumbsUp className="h-4 w-4" /> Já sei
              </Button>
            </div>
            <Button variant="ghost" size="icon" onClick={() => go(1)} aria-label={tx("Próximo")}><ChevronRight className="h-5 w-5" /></Button>
          </div>
          <p className="hidden text-center text-[11px] text-muted-foreground sm:block">{tx("Espaço vira · ← → navega · 1 ainda não · 2 já sei")}</p>
        </>
      ) : (
        <p className="rounded-xl bg-muted/40 p-4 text-center text-sm text-muted-foreground">{tx("Nenhum cartão para revisar agora.")}</p>
      )}

      <Button size="sm" variant="outline" aria-pressed={onlyReview} onClick={() => { setOnlyReview((v) => !v); setPos(0); }}>
        {onlyReview ? "Mostrar todos" : `Só os que faltam (${cards.length - knownCount})`}
      </Button>
    </div>
  );
}

function FlipCard({
  card, index, flipped: controlled, onFlip, known, small = false,
}: { card: BuddyCard; index: number; flipped?: boolean; onFlip?: () => void; known?: boolean; small?: boolean }) {
  const [own, setOwn] = useState(false);
  const flipped = controlled ?? own;
  const toggle = onFlip ?? (() => setOwn((f) => !f));
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={flipped ? "Mostrar pergunta" : "Mostrar resposta"}
      className={`flip-card group block w-full text-left ${small ? "h-44" : "h-64 sm:h-72"}`}
    >
      <div className={`flip-card__inner ${flipped ? "is-flipped" : ""}`}>
        <div className="flip-card__face liquid-glass flex flex-col p-5">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>{card.emoji || "🃏"} {card.tag || `Cartão ${index + 1}`}</span>
            {known !== undefined && <span className={known ? "text-secondary" : "text-accent"}>{known ? "✓ sei" : "revisar"}</span>}
          </div>
          <p className={`my-auto text-center font-display font-bold leading-snug ${small ? "text-base" : "text-xl sm:text-2xl"}`}>{card.front}</p>
          <span className="text-center text-[11px] text-muted-foreground">{tx("Toque para virar")}</span>
        </div>
        <div className="flip-card__face flip-card__back flex flex-col rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/20 via-card to-secondary/15 p-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-primary">{tx("Resposta")}</span>
          <p className={`my-auto text-center font-medium leading-relaxed ${small ? "text-sm" : "text-base sm:text-lg"}`}>{card.back}</p>
          {card.tip && <p className="rounded-xl bg-accent/15 px-3 py-2 text-xs">💡 {card.tip}</p>}
        </div>
      </div>
    </button>
  );
}
