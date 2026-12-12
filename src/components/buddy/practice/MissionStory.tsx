import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Award, Heart, RotateCcw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BuddyMaterial } from "@/lib/buddyPractice";
import { tx } from "@/i18n/tx";

type Mission = Required<Pick<BuddyMaterial, "scenes">> & Pick<BuddyMaterial, "title" | "intro" | "badge">;

/** Texto que aparece letra por letra (pula com um toque). */
function Typewriter({ text, speed = 18 }: { text: string; speed?: number }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? text.length : 0);
  useEffect(() => {
    if (reduce) { setN(text.length); return; }
    setN(0);
    const id = window.setInterval(() => setN((v) => (v >= text.length ? v : v + 2)), speed);
    return () => window.clearInterval(id);
  }, [text, speed, reduce]);
  return (
    <span onClick={() => setN(text.length)} className="cursor-text">
      {text.slice(0, n)}
      {n < text.length && <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-current align-middle" />}
    </span>
  );
}

/**
 * Missão imersiva: capítulos em sequência, vidas, XP e insígnia no final.
 * Errar custa uma vida, mas a história continua com o feedback.
 */
export function MissionStory({ mission }: { mission: Mission }) {
  const reduce = useReducedMotion();
  const { scenes } = mission;
  const [step, setStep] = useState(-1); // -1 = abertura
  const [picks, setPicks] = useState<Record<number, number>>({});
  const lives = 3 - Object.entries(picks).filter(([k, v]) => scenes[Number(k)]?.correctIndex !== v).length;
  const xp = scenes.reduce((s, sc, i) => s + (picks[i] === sc.correctIndex ? 10 : 0), 0);
  const scene = scenes[step];
  const picked = picks[step];
  const finished = step >= scenes.length;

  const restart = () => { setPicks({}); setStep(-1); };

  return (
    <section data-testid="pro-mission" className="mission-stage relative overflow-hidden rounded-[28px] p-5 sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_80%_0%,hsl(var(--buddy)/0.25),transparent),radial-gradient(50%_50%_at_0%_100%,hsl(var(--primary)/0.25),transparent)]" />

      {/* HUD */}
      <div className="relative mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1" aria-label={`${Math.max(0, lives)} vidas`}>
          {[0, 1, 2].map((k) => (
            <Heart key={k} className={`h-5 w-5 transition-all ${k < lives ? "fill-destructive text-destructive" : "text-foreground/20"}`} />
          ))}
        </div>
        <div className="flex flex-1 items-center gap-1 px-2">
          {scenes.map((_, k) => (
            <span key={k} className={`h-1.5 flex-1 rounded-full transition-colors ${
              picks[k] === undefined ? (k === step ? "bg-foreground/40" : "bg-foreground/10") : picks[k] === scenes[k].correctIndex ? "bg-secondary" : "bg-destructive/70"
            }`} />
          ))}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2.5 py-1 text-sm font-black tabular-nums text-accent">
          <Zap className="h-4 w-4" /> {xp}
        </span>
      </div>

      <AnimatePresence mode="wait">
        {step === -1 && (
          <motion.div key="intro" initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="relative space-y-4 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-buddy">{tx("Missão")}</p>
            <h3 className="font-display text-2xl font-black sm:text-3xl">{mission.title}</h3>
            {mission.intro && <p className="mx-auto max-w-lg text-muted-foreground"><Typewriter text={mission.intro} /></p>}
            <Button onClick={() => setStep(0)} className="rounded-full bg-buddy px-8 text-buddy-foreground hover:bg-buddy/90">{tx("Começar missão")}</Button>
          </motion.div>
        )}

        {scene && (
          <motion.div key={step} initial={reduce ? false : { opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.3 }} className="relative space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-buddy">Capítulo {step + 1} de {scenes.length}</p>
            <p className="font-display text-lg font-bold leading-snug sm:text-xl"><Typewriter text={scene.situation} /></p>
            <div className="grid gap-2">
              {scene.choices.map((c, ci) => {
                const state = picked === undefined
                  ? "border-foreground/10 bg-card/50 hover:-translate-y-0.5 hover:border-buddy"
                  : ci === scene.correctIndex
                    ? "border-buddy bg-buddy/15"
                    : ci === picked
                      ? "border-destructive bg-destructive/10"
                      : "border-transparent opacity-40";
                return (
                  <button
                    key={ci}
                    type="button"
                    disabled={picked !== undefined}
                    onClick={() => setPicks((p) => (p[step] === undefined ? { ...p, [step]: ci } : p))}
                    className={`rounded-2xl border-2 p-3.5 text-left text-sm font-medium transition-all ${state}`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
            {picked !== undefined && (
              <motion.div initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <p className={`rounded-xl px-4 py-3 text-sm ${picked === scene.correctIndex ? "bg-secondary/15" : "bg-destructive/10"}`}>
                  {picked === scene.correctIndex ? "✨ +10 XP — " : "💔 −1 vida — "}{scene.feedback}
                </p>
                <div className="flex justify-end">
                  <Button onClick={() => setStep(step + 1)} className="rounded-full">{step + 1 >= scenes.length ? "Concluir missão" : "Continuar →"}</Button>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {finished && (
          <motion.div key="end" initial={reduce ? false : { opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="relative space-y-4 text-center">
            <motion.div
              animate={reduce ? undefined : { rotate: [0, -8, 8, 0], scale: [1, 1.1, 1] }}
              transition={{ duration: 1.2, ease: "easeInOut" }}
              className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-accent to-buddy shadow-[0_20px_50px_-15px_hsl(var(--accent)/0.8)]"
            >
              <Award className="h-12 w-12 text-accent-foreground" />
            </motion.div>
            <h3 className="font-display text-2xl font-black">{lives > 0 ? "Missão cumprida!" : "Missão concluída por um fio!"}</h3>
            {mission.badge && <p className="font-semibold text-buddy">Insígnia: {mission.badge}</p>}
            <p className="text-muted-foreground">{xp} XP · {Math.max(0, lives)} {lives === 1 ? "vida restante" : "vidas restantes"}</p>
            <Button variant="outline" onClick={restart} className="gap-2 rounded-full"><RotateCcw className="h-4 w-4" /> {tx("Jogar de novo")}</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
