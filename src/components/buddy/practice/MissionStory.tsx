import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Award, RotateCcw, SkipForward, Sparkles, Zap, X, Maximize2, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BuddyMaterial } from "@/lib/buddyPractice";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { useBuddys } from "@/hooks/useBuddys";
import { speciesById, stageOf } from "@/lib/buddys";
import { tx } from "@/i18n/tx";

type Mission = Required<Pick<BuddyMaterial, "scenes">> & Pick<BuddyMaterial, "title" | "intro" | "badge">;

/** Vidas pelo tamanho da missão: básica 3, intermediária 4, avançada 5. */
export const livesFor = (chapters: number) => (chapters <= 5 ? 3 : chapters <= 8 ? 4 : 5);

/** Texto que aparece letra por letra (pula com um toque). */
function Typewriter({ text, speed = 16, onDone }: { text: string; speed?: number; onDone?: () => void }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (reduce) { setN(text.length); done.current?.(); return; }
    setN(0);
    const id = window.setInterval(() => setN((v) => (v >= text.length ? v : v + 2)), speed);
    return () => window.clearInterval(id);
  }, [text, speed, reduce]);
  useEffect(() => { if (n >= text.length) done.current?.(); }, [n, text.length]);
  return (
    <span onClick={() => setN(text.length)} className="grid cursor-text">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">{text}</span>
      <span className="col-start-1 row-start-1">
        {text.slice(0, n)}
        {n < text.length && <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-current align-middle" />}
      </span>
    </span>
  );
}

/** O companheiro do aluno (ou uma estrela, para quem ainda não chocou nenhum). */
function Companion({ size }: { size: number }) {
  const { state } = useBuddys();
  const sp = speciesById(state.active);
  const own = sp ? state.owned[sp.id] : undefined;
  if (sp && own) return <BuddyArt species={sp} stage={stageOf(own.xp).key} shiny={!!own.useShiny} size={size} still />;
  return (
    <span className="grid place-items-center rounded-full bg-gradient-to-br from-buddy to-primary text-white shadow-[0_0_30px_hsl(var(--buddy)/0.7)]" style={{ width: size * 0.7, height: size * 0.7 }}>
      <Sparkles style={{ width: size * 0.35, height: size * 0.35 }} />
    </span>
  );
}

/** Coração de cristal: brilha cheio, se parte em cacos quando a vida é perdida. */
function LifeHeart({ full, index }: { full: boolean; index: number }) {
  const reduce = useReducedMotion();
  const id = `lh-${index}`;
  const path = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.2 1.7-2 3.2-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z";
  return (
    <span className="relative inline-block h-7 w-7">
      <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF8FB1" />
            <stop offset="55%" stopColor="#F43F5E" />
            <stop offset="100%" stopColor="#9F1239" />
          </linearGradient>
        </defs>
        <path d={path} fill="none" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.6" className="text-foreground" />
      </svg>
      <AnimatePresence>
        {full && (
          <motion.svg
            key="full"
            viewBox="0 0 24 24"
            className="absolute inset-0 h-full w-full"
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            transition={reduce ? undefined : { type: "spring", stiffness: 400, damping: 14, delay: index * 0.08 }}
            exit={reduce ? { opacity: 0 } : { scale: 1.5, opacity: 0, rotate: -12, transition: { duration: 0.45 } }}
          >
            <path d={path} fill={`url(#${id})`} />
            <path d="M7 7.2c-1.4.3-2.3 1.6-2.2 3" stroke="#fff" strokeOpacity="0.75" strokeWidth="1.4" strokeLinecap="round" fill="none" />
          </motion.svg>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {!full && !reduce && (
          <motion.span key="shards" className="pointer-events-none absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.9 }}>
            {[[-12, -10], [12, -12], [-10, 12], [12, 10]].map(([x, y], k) => (
              <motion.span key={k} className="absolute left-1/2 top-1/2 h-2 w-2 rounded-[2px] bg-rose-500" initial={{ x: 0, y: 0, rotate: 0 }} animate={{ x, y, rotate: 90 }} transition={{ duration: 0.6 }} />
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/**
 * Abertura em tela cheia: o Buddy pula do botão "para dentro do monitor", encosta no vidro,
 * dá tchauzinho, abre um portal e mergulha nele, puxando o aluno para a história.
 * Toque, Esc ou "Pular" encerram na hora.
 */
const BASE_S = 5.4; // linha do tempo de referência (os "at" abaixo)
const INTRO_S = 3.6; // duração real: breve para o aluno
const at = (s: number) => s / BASE_S;
/** Aparelho modesto: menos partículas, sem túnel. */
const LITE = typeof navigator !== "undefined" && (navigator.hardwareConcurrency || 8) <= 4;
function PortalIntro({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (reduce) { const t = window.setTimeout(() => done.current(), 30); return () => window.clearTimeout(t); }
    const t = window.setTimeout(() => done.current(), INTRO_S * 1000);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") done.current(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(t); window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [reduce]);
  const sparks = useMemo(() => Array.from({ length: LITE ? 0 : 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2 + (i % 3) * 0.2;
    const r = 46 + (i % 4) * 9;
    return { x: `${Math.cos(a) * r}vw`, y: `${Math.sin(a) * r}vh`, d: (i % 5) * 0.12, c: ["#a5f3fc", "#c4b5fd", "#fde68a", "#f9a8d4"][i % 4] };
  }), []);
  if (reduce || typeof document === "undefined") return null;
  const T = { duration: INTRO_S, ease: "easeInOut" as const };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[200] cursor-pointer overflow-hidden"
      onClick={() => done.current()}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.4 } }}
      role="presentation"
    >
      {/* o "vidro" do monitor escurece e ganha um leve tom do portal */}
      <motion.div
        className="absolute inset-0 bg-[rgb(7,7,24)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.82, 0.9, 0.95] }}
        transition={{ ...T, times: [0, at(0.4), at(2), 1] }}
      />
      <div aria-hidden="true" className="absolute inset-0 opacity-60 [background-image:radial-gradient(1.5px_1.5px_at_12%_20%,#fff,transparent),radial-gradient(1px_1px_at_30%_70%,#fff,transparent),radial-gradient(1.5px_1.5px_at_55%_15%,#c7d2fe,transparent),radial-gradient(1px_1px_at_75%_80%,#fff,transparent),radial-gradient(1.5px_1.5px_at_88%_35%,#fde68a,transparent),radial-gradient(1px_1px_at_45%_45%,#fff,transparent)]" />

      {/* tremida do vidro quando o Buddy encosta */}
      <motion.div
        className="absolute inset-0 will-change-transform"
        animate={{ x: [0, 0, -10, 9, -6, 4, 0, 0], y: [0, 0, 6, -5, 3, -2, 0, 0] }}
        transition={{ ...T, times: [0, at(1.3), at(1.36), at(1.42), at(1.48), at(1.54), at(1.62), 1] }}
      >
        {/* PORTAL (atrás do Buddy) */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            className="relative h-[min(56vw,420px)] w-[min(56vw,420px)] will-change-transform"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 0, 1.12, 0.96, 1, 1.08, 1, 14], opacity: [0, 0, 1, 1, 1, 1, 1, 1], rotate: [0, 0, 20, 0, 0, 0, 0, 0] }}
            transition={{ ...T, times: [0, at(1.9), at(2.5), at(2.75), at(3.6), at(3.85), at(4.05), at(5.1)] }}
          >
            <motion.div className="absolute -inset-[18%] rounded-full bg-[radial-gradient(circle,rgba(167,139,250,0.55),transparent_62%)]"
              animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.1, repeat: Infinity }} />
            <motion.div
              className="absolute inset-0 rounded-full"
              style={{ background: "conic-gradient(from 0deg, #22d3ee, #6366f1, #a855f7, #ec4899, #f59e0b, #22d3ee)" }}
              animate={{ rotate: 360 }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
            />
            <motion.div
              className="absolute inset-[6%] rounded-full"
              style={{ background: "conic-gradient(from 90deg, transparent 0 20%, rgba(255,255,255,0.7) 25%, transparent 30% 55%, rgba(255,255,255,0.5) 60%, transparent 65%)" }}
              animate={{ rotate: -360 }} transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
            />
            <div className="absolute inset-[11%] rounded-full bg-[radial-gradient(circle,#ffffff_0%,#e0e7ff_10%,#818cf8_32%,#4c1d95_58%,#0b0820_100%)] shadow-[inset_0_0_60px_rgba(0,0,0,0.8)]" />
            {[0, 1].map((k) => (
              <motion.div key={k} className="absolute inset-[11%] rounded-full border-2 border-white/30"
                initial={{ scale: 1, opacity: 0 }} animate={{ scale: [1, 0.15], opacity: [0, 0.8, 0] }}
                transition={{ duration: 1.3, repeat: Infinity, delay: k * 0.43, ease: "easeIn" }} />
            ))}
          </motion.div>
        </div>

        {/* faíscas sendo sugadas pelo portal */}
        <motion.div className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 1, 0] }} transition={{ ...T, times: [0, at(2.2), at(2.5), at(4.2), at(4.6)] }}>
          {sparks.map((p, i) => (
            <motion.span key={i} className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full" style={{ background: p.c }}
              initial={{ x: p.x, y: p.y, opacity: 0 }} animate={{ x: [p.x, "0vw"], y: [p.y, "0vh"], opacity: [0, 1, 0] }}
              transition={{ duration: 1.1, repeat: Infinity, delay: p.d, ease: "easeIn" }} />
          ))}
        </motion.div>

        {/* marca no vidro quando o Buddy encosta */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div className="h-[60vmin] w-[60vmin] rounded-full border-[6px] border-white/40"
            initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: [0.6, 0.6, 1.25, 1.5], opacity: [0, 0, 0.7, 0] }}
            transition={{ ...T, times: [0, at(1.33), at(1.5), at(2)] }} />
        </div>

        {/* o BUDDY */}
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.div
            className="relative will-change-transform"
            initial={{ y: "48vh", scale: 0.35, opacity: 0 }}
            animate={{
              y: ["48vh", "48vh", "-14vh", "4vh", "4vh", "4vh", "6vh", "4vh", "-2vh", "-2vh"],
              scale: [0.35, 0.35, 1, 2.7, 2.7, 2.7, 2.7, 2.6, 0.22, 0.05],
              scaleX: [1, 1, 1, 1, 1.12, 1, 1, 1, 1, 1],
              rotate: [0, 0, -12, 0, 0, -7, 7, 0, 300, 540],
              opacity: [0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
            }}
            transition={{ ...T, times: [0, at(0.25), at(0.8), at(1.3), at(1.38), at(2.1), at(2.5), at(3.15), at(3.85), at(4.05)] }}
          >
            <Companion size={typeof window !== "undefined" && window.innerWidth < 640 ? 80 : 130} />
            {/* tchauzinho */}
            <motion.span
              className="absolute -right-8 top-2 origin-bottom-left text-4xl"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0, 1, 1, 0], rotate: [0, 0, -25, 25, -25, 25, -20, 20, 0, 0] }}
              transition={{ duration: INTRO_S, times: [0, at(1.5), at(1.65), at(1.9), at(2.15), at(2.4), at(2.65), at(2.9), at(3.05), 1], ease: "easeInOut" }}
              aria-hidden="true"
            >👋</motion.span>
            {/* balão */}
            <span className="absolute inset-x-0 -top-9 flex justify-center">
            <motion.span
              className="whitespace-nowrap rounded-2xl bg-white px-2.5 py-1 text-[10px] font-black text-slate-900 shadow-lg"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: [0, 0, 1, 1, 0], y: [6, 6, 0, 0, -4] }}
              transition={{ ...T, times: [0, at(1.6), at(1.8), at(2.95), at(3.1)] }}
            >
              {tx("Vem comigo!")}
            </motion.span>
            </span>
          </motion.div>
        </div>

        {/* túnel: anéis passando quando atravessamos o portal */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {(LITE ? [] : [0, 1, 2, 3]).map((k) => (
            <motion.div key={k} className="absolute h-24 w-24 rounded-full border-[3px] will-change-transform"
              style={{ borderColor: ["#22d3ee", "#a855f7", "#f472b6", "#f59e0b", "#818cf8"][k] }}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [0, 0, 22], opacity: [0, 0.9, 0] }}
              transition={{ duration: INTRO_S, times: [0, at(4.05 + k * 0.12), at(4.9 + k * 0.08)], ease: "easeIn" }} />
          ))}
        </div>
      </motion.div>

      {/* clarão final */}
      <motion.div className="absolute inset-0 bg-white" initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 1, 0.9] }} transition={{ ...T, times: [0, at(4.75), at(5.15), 1] }} />

      <motion.p className="absolute inset-x-0 top-[12vh] text-center text-xs font-bold uppercase tracking-[0.4em] text-white/70"
        initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 1, 1, 0] }} transition={{ ...T, times: [0, at(2.3), at(2.6), at(3.9), at(4.2)] }}>
        {tx("Abrindo o portal…")}
      </motion.p>
      <button type="button" onClick={(e) => { e.stopPropagation(); done.current(); }}
        className="absolute bottom-6 right-6 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white/85 ring-1 ring-white/20 hover:bg-white/20">
        <SkipForward className="h-4 w-4" />{tx("Pular")}
      </button>
    </motion.div>,
    document.body,
  );
}

/** Estouro de brilhos quando a escolha está certa. */
function Burst() {
  const parts = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { x: Math.cos(a) * (60 + (i % 3) * 22), y: Math.sin(a) * (40 + (i % 2) * 26), c: ["#FDE68A", "#34D399", "#60A5FA", "#F472B6"][i % 4] };
  }), []);
  return (
    <span className="pointer-events-none absolute left-1/2 top-1/2 z-10" aria-hidden="true">
      {parts.map((p, i) => (
        <motion.span key={i} className="absolute h-2 w-2 rounded-full" style={{ background: p.c }}
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }} animate={{ x: p.x, y: p.y, scale: 0, opacity: 0 }} transition={{ duration: 0.8, ease: "easeOut" }} />
      ))}
    </span>
  );
}

/**
 * Missão imersiva: abertura com portal, capítulos em sequência numa trilha, vidas de cristal,
 * XP e insígnia no final. Errar custa uma vida, mas a história continua com o feedback.
 */
export function MissionStory({ mission }: { mission: Mission }) {
  const reduce = useReducedMotion();
  const { scenes } = mission;
  const maxLives = livesFor(scenes.length);
  const [portal, setPortal] = useState(true);
  const [full, setFull] = useState(true); // a missão abre em tela cheia; "Sair" volta para a página
  const [step, setStep] = useState(-1); // -1 = abertura da história
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [ready, setReady] = useState(false); // opções aparecem depois do texto
  const errors = Object.entries(picks).filter(([k, v]) => scenes[Number(k)]?.correctIndex !== v).length;
  const lives = maxLives - errors;
  const xp = scenes.reduce((s, sc, i) => s + (picks[i] === sc.correctIndex ? 10 : 0), 0);
  const scene = scenes[step];
  const picked = picks[step];
  const finished = step >= scenes.length;
  const right = picked !== undefined && picked === scene?.correctIndex;
  const hits = scenes.filter((sc, i) => picks[i] === sc.correctIndex).length;
  const stars = hits === scenes.length ? 3 : hits >= scenes.length * 0.7 ? 2 : hits >= scenes.length * 0.4 ? 1 : 0;

  const go = (n: number) => { setReady(false); setStep(n); };
  const restart = () => { setPicks({}); setReady(false); setStep(-1); setPortal(true); };

  // Tela cheia: trava a rolagem da página e Esc sai (exceto durante a abertura, onde Esc só pula).
  // A trava fica no <html>, porque a abertura (PortalIntro) mexe na rolagem do <body> e a devolve ao sair.
  useEffect(() => {
    if (!full) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    root.classList.add("lb-overlay-open");
    return () => { root.style.overflow = prev; root.classList.remove("lb-overlay-open"); };
  }, [full]);
  useEffect(() => {
    if (!full || portal) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFull(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, portal]);

  if (!full) {
    const doneCount = Object.keys(picks).length;
    return (
      <section data-testid="pro-mission" className="mission-stage relative flex flex-col items-center gap-4 overflow-hidden rounded-[28px] p-5 text-center sm:flex-row sm:text-left">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_85%_0%,hsl(var(--buddy)/0.22),transparent)]" />
        <div className="relative"><Companion size={64} /></div>
        <div className="relative min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-buddy">{finished ? tx("Missão cumprida!") : tx("Missão pausada")}</p>
          <p className="truncate font-display text-xl font-black">{mission.title}</p>
          <p className="text-sm text-muted-foreground">
            {finished
              ? tx("{hits} de {total} capítulos certos").replace("{hits}", String(hits)).replace("{total}", String(scenes.length))
              : tx("Capítulo {n} de {total}").replace("{n}", String(Math.min(Math.max(step, doneCount) + 1, scenes.length))).replace("{total}", String(scenes.length))} · {xp} XP
          </p>
        </div>
        <Button onClick={() => setFull(true)} className="relative shrink-0 gap-2 rounded-full bg-buddy px-6 text-buddy-foreground hover:bg-buddy/90">
          <Maximize2 className="h-4 w-4" /> {finished ? tx("Ver resultado") : tx("Voltar para a missão")}
        </Button>
      </section>
    );
  }

  const stage = (
    <section data-testid="pro-mission" className="mission-stage relative min-h-[min(620px,calc(100svh-7rem))] overflow-hidden rounded-[28px] p-5 sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_80%_0%,hsl(var(--buddy)/0.25),transparent),radial-gradient(50%_50%_at_0%_100%,hsl(var(--primary)/0.25),transparent)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(1px_1px_at_15%_25%,#fff,transparent),radial-gradient(1px_1px_at_65%_15%,#fff,transparent),radial-gradient(1px_1px_at_45%_75%,#fff,transparent),radial-gradient(1px_1px_at_90%_55%,#fff,transparent)]" />

      <AnimatePresence>{portal && <PortalIntro key="portal" onDone={() => setPortal(false)} />}</AnimatePresence>

      {/* HUD: vidas, trilha de capítulos e XP */}
      {step >= 0 && (
        <div className="relative mb-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1" role="img" aria-label={tx("{n} vidas").replace("{n}", String(Math.max(0, lives)))}>
              {Array.from({ length: maxLives }, (_, k) => <LifeHeart key={k} index={k} full={k < lives} />)}
            </div>
            <motion.span
              key={xp}
              initial={reduce ? false : { scale: 1.3 }}
              animate={{ scale: 1 }}
              className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-sm font-black tabular-nums text-accent"
            >
              <Zap className="h-4 w-4" /> {xp} XP
            </motion.span>
          </div>
          <div className="relative mt-9 flex items-center">
            <div className="absolute inset-x-2 top-1/2 h-1 -translate-y-1/2 rounded-full bg-foreground/10" />
            <div className="relative flex w-full justify-between">
              {scenes.map((sc, k) => {
                const st = picks[k] === undefined ? (k === step ? "now" : k < step ? "skip" : "todo") : picks[k] === sc.correctIndex ? "ok" : "bad";
                return (
                  <span key={k} className="relative grid place-items-center">
                    <span className={`grid h-5 w-5 place-items-center rounded-full text-[9px] font-black ring-2 transition-colors ${
                      st === "ok" ? "bg-secondary text-secondary-foreground ring-secondary/40" : st === "bad" ? "bg-destructive text-destructive-foreground ring-destructive/40" : st === "now" ? "bg-buddy text-buddy-foreground ring-buddy/50" : "bg-card text-muted-foreground ring-foreground/15"
                    }`}>{k + 1}</span>
                    {k === step && (
                      <motion.span layoutId="mission-buddy" className="absolute -top-9" transition={{ type: "spring", stiffness: 300, damping: 22 }}>
                        <Companion size={30} />
                      </motion.span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <AnimatePresence mode="wait">
        {step === -1 && !portal && (
          <motion.div key="intro" initial={reduce ? false : { opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.45 }} className="relative space-y-5 pt-6 text-center">
            <motion.div initial={reduce ? false : { y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 14, delay: 0.1 }} className="mx-auto w-fit">
              <Companion size={84} />
            </motion.div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-buddy">{tx("Missão")} · {tx("{n} capítulos").replace("{n}", String(scenes.length))}</p>
            <h3 className="font-display text-2xl font-black sm:text-4xl">
              {(mission.title || "").split(" ").map((w, i) => (
                <motion.span key={i} className="mr-[0.25em] inline-block" initial={reduce ? false : { y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 + i * 0.07 }}>{w}</motion.span>
              ))}
            </h3>
            {mission.intro && <p className="mx-auto max-w-lg text-muted-foreground"><Typewriter text={mission.intro} /></p>}
            <Button onClick={() => go(0)} className="gap-2 rounded-full bg-buddy px-8 text-buddy-foreground hover:bg-buddy/90">
              {tx("Começar capítulo 1")} <ArrowRight className="h-4 w-4" />
            </Button>
          </motion.div>
        )}

        {scene && (
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0, x: 60, rotateY: -12 }}
            animate={{ opacity: 1, x: 0, rotateY: 0 }}
            exit={{ opacity: 0, x: -60, rotateY: 12, transition: { duration: 0.2 } }}
            transition={{ duration: 0.3 }}
            className="relative space-y-4 [perspective:900px]"
          >
            <motion.p initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-bold uppercase tracking-[0.2em] text-buddy">
              {tx("Capítulo {n} de {total}").replace("{n}", String(step + 1)).replace("{total}", String(scenes.length))}
            </motion.p>
            <p className="font-display text-lg font-bold leading-snug sm:text-xl"><Typewriter text={scene.situation} onDone={() => setReady(true)} /></p>
            <div className="grid gap-2">
              {scene.choices.map((c, ci) => {
                const state = picked === undefined
                  ? "border-foreground/10 bg-card/60 hover:-translate-y-0.5 hover:border-buddy hover:shadow-[0_10px_30px_-15px_hsl(var(--buddy))]"
                  : ci === scene.correctIndex
                    ? "border-secondary bg-secondary/15"
                    : ci === picked
                      ? "border-destructive bg-destructive/10"
                      : "border-transparent opacity-40";
                const shake = picked === ci && ci !== scene.correctIndex && !reduce;
                return (
                  <motion.button
                    key={ci}
                    type="button"
                    disabled={picked !== undefined || !ready}
                    onClick={() => setPicks((p) => (p[step] === undefined ? { ...p, [step]: ci } : p))}
                    initial={reduce ? false : { opacity: 0, y: 14 }}
                    animate={ready || reduce ? { opacity: 1, y: 0, x: shake ? [0, -8, 8, -6, 6, 0] : 0 } : { opacity: 0, y: 14 }}
                    transition={{ delay: picked === undefined ? ci * 0.08 : 0, duration: shake ? 0.45 : 0.3 }}
                    className={`relative flex items-center gap-3 rounded-2xl border-2 p-3.5 text-left text-sm font-medium transition-[border-color,background-color,box-shadow,opacity] ${state}`}
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-foreground/5 text-xs font-black">{String.fromCharCode(65 + ci)}</span>
                    <span>{c}</span>
                    {picked === ci && ci === scene.correctIndex && !reduce && <Burst />}
                  </motion.button>
                );
              })}
            </div>
            {!ready && <button type="button" onClick={() => setReady(true)} className="text-xs font-semibold text-muted-foreground underline-offset-2 hover:underline">{tx("Mostrar opções")}</button>}
            {picked !== undefined && (
              <motion.div initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <div className={`relative overflow-hidden rounded-xl px-4 py-3 text-sm ${right ? "bg-secondary/15" : "bg-destructive/10"}`}>
                  {right && !reduce && (
                    <motion.span className="absolute right-3 top-2 font-black text-accent" initial={{ y: 8, opacity: 0 }} animate={{ y: -6, opacity: [0, 1, 0] }} transition={{ duration: 1.2 }}>+10 XP</motion.span>
                  )}
                  <p className="mb-0.5 font-bold">{right ? tx("Boa! Você usou o conceito certo.") : tx("Ops, perdeu uma vida.")}</p>
                  <p>{scene.feedback}</p>
                </div>
                <div className="flex justify-end">
                  <Button onClick={() => go(step + 1)} className="gap-2 rounded-full">
                    {step + 1 >= scenes.length ? tx("Concluir missão") : tx("Continuar")} <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {finished && (
          <motion.div key="end" initial={reduce ? false : { opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} className="relative space-y-4 pt-4 text-center">
            <div className="relative mx-auto h-36 w-36">
              {!reduce && (
                <motion.div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full"
                  style={{ background: "repeating-conic-gradient(hsl(var(--accent)/0.35) 0deg 10deg, transparent 10deg 24deg)" }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                />
              )}
              <motion.div
                animate={reduce ? undefined : { rotate: [0, -8, 8, 0], scale: [0.6, 1.15, 1] }}
                transition={{ duration: 1, ease: "easeOut" }}
                className="absolute inset-6 grid place-items-center rounded-full bg-gradient-to-br from-accent to-buddy shadow-[0_20px_50px_-15px_hsl(var(--accent)/0.8)]"
              >
                <Award className="h-12 w-12 text-accent-foreground" />
              </motion.div>
            </div>
            <div className="flex justify-center gap-1 text-3xl" aria-label={tx("{n} de 3 estrelas").replace("{n}", String(stars))}>
              {[0, 1, 2].map((k) => (
                <motion.span key={k} initial={reduce ? false : { scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.5 + k * 0.2, type: "spring" }} className={k < stars ? "" : "opacity-20 grayscale"}>⭐</motion.span>
              ))}
            </div>
            <h3 className="font-display text-2xl font-black">{lives > 0 ? tx("Missão cumprida!") : tx("Missão concluída por um fio!")}</h3>
            {mission.badge && <p className="font-semibold text-buddy">{tx("Insígnia:")} {mission.badge}</p>}
            <p className="text-muted-foreground">
              {tx("{hits} de {total} capítulos certos").replace("{hits}", String(hits)).replace("{total}", String(scenes.length))} · {xp} XP · {Math.max(0, lives)} {lives === 1 ? tx("vida restante") : tx("vidas restantes")}
            </p>
            <Button variant="outline" onClick={restart} className="gap-2 rounded-full"><RotateCcw className="h-4 w-4" /> {tx("Jogar de novo")}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={mission.title || tx("Missão")}
      className="fixed inset-0 z-[150] flex flex-col bg-background"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_40%_at_50%_0%,hsl(var(--buddy)/0.16),transparent)]" />
      <header className="relative flex items-center gap-3 border-b border-foreground/10 bg-background/70 px-4 py-3 backdrop-blur sm:px-6">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-buddy/15 text-buddy"><Swords className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-buddy">{tx("Missão")}</p>
          <p className="truncate font-display text-base font-black sm:text-lg">{mission.title}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setFull(false)} className="shrink-0 gap-1.5 rounded-full">
          <X className="h-4 w-4" /> <span className="hidden sm:inline">{tx("Sair da missão")}</span><span className="sm:hidden">{tx("Sair")}</span>
        </Button>
      </header>
      <div className="relative flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center px-3 py-4 sm:px-6 sm:py-8">{stage}</div>
      </div>
    </motion.div>,
    document.body,
  );
}
