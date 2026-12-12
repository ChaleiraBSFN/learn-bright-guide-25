import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, Flame, RotateCcw, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BuddyQuestion } from "@/lib/buddyPractice";
import { tx } from "@/i18n/tx";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Quiz uma pergunta por vez: combo de acertos, atalhos 1–4/A–D, tela final com nota e refazer erros. */
export function QuizRunner({ questions: initial }: { questions: BuddyQuestion[] }) {
  const reduce = useReducedMotion();
  const [questions, setQuestions] = useState(initial);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [finished, setFinished] = useState(false);

  const q = questions[i];
  const picked = answers[i];
  const answered = picked !== undefined;
  const correct = questions.reduce((s, qq, k) => s + (answers[k] === qq.correctIndex ? 1 : 0), 0);

  const pick = useCallback((oi: number) => {
    if (answered || !q) return;
    setAnswers((a) => ({ ...a, [i]: oi }));
    if (oi === q.correctIndex) {
      setCombo((c) => { const n = c + 1; setBest((b) => Math.max(b, n)); return n; });
    } else setCombo(0);
  }, [answered, q, i]);

  const next = useCallback(() => {
    if (!answered) return;
    if (i + 1 >= questions.length) setFinished(true);
    else setI(i + 1);
  }, [answered, i, questions.length]);

  useEffect(() => {
    if (finished) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const n = Number(e.key);
      if (n >= 1 && n <= (q?.options.length ?? 0)) pick(n - 1);
      const l = LETTERS.indexOf(e.key.toUpperCase());
      if (l >= 0 && l < (q?.options.length ?? 0)) pick(l);
      if (e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [finished, q, pick, next]);

  const restart = (list: BuddyQuestion[]) => {
    setQuestions(list);
    setI(0);
    setAnswers({});
    setCombo(0);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((correct / questions.length) * 100);
    const missed = questions.filter((qq, k) => answers[k] !== qq.correctIndex);
    const r = 46;
    const c = 2 * Math.PI * r;
    return (
      <motion.div initial={reduce ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="liquid-glass space-y-5 p-6 text-center">
        <div className="relative mx-auto grid h-28 w-28 place-items-center">
          <svg width="112" height="112" className="-rotate-90" aria-hidden="true">
            <circle cx="56" cy="56" r={r} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="10" />
            <motion.circle
              cx="56" cy="56" r={r} fill="none" strokeWidth="10" strokeLinecap="round"
              stroke={pct >= 70 ? "hsl(var(--secondary))" : "hsl(var(--accent))"}
              strokeDasharray={c}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c - (c * pct) / 100 }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            />
          </svg>
          <span className="absolute font-display text-3xl font-black tabular-nums">{pct}%</span>
        </div>
        <div>
          <p className="font-display text-2xl font-bold">{pct === 100 ? "Gabaritou! 🏆" : pct >= 70 ? "Mandou bem! 🎉" : "Bom treino! 💪"}</p>
          <p className="text-sm text-muted-foreground">{correct} de {questions.length} certas · melhor combo x{best}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <Button onClick={() => restart(missed)} className="gap-2 rounded-full"><RotateCcw className="h-4 w-4" /> Refazer só os erros ({missed.length})</Button>
          )}
          <Button variant="outline" onClick={() => restart(initial)} className="rounded-full">{tx("Recomeçar tudo")}</Button>
        </div>
      </motion.div>
    );
  }

  if (!q) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary to-secondary"
            animate={{ width: `${((i + (answered ? 1 : 0)) / questions.length) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}/{questions.length}</span>
        <AnimatePresence>
          {combo >= 2 && (
            <motion.span
              key={combo}
              initial={reduce ? false : { scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-black text-accent"
            >
              <Flame className="h-3.5 w-3.5" /> x{combo}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${i}-${questions.length}`}
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
          className="liquid-glass space-y-4 p-5"
        >
          <p className="font-display text-lg font-bold leading-snug sm:text-xl">{q.question}</p>
          <div className="grid gap-2">
            {q.options.map((opt, oi) => {
              const isCorrect = oi === q.correctIndex;
              const isPicked = picked === oi;
              const state = !answered
                ? "border-foreground/10 hover:border-primary/60 hover:bg-primary/5"
                : isCorrect
                  ? "border-secondary bg-secondary/15"
                  : isPicked
                    ? "border-destructive bg-destructive/10 animate-[shake_0.35s_ease-in-out]"
                    : "border-foreground/5 opacity-50";
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={answered}
                  onClick={() => pick(oi)}
                  className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left text-sm transition-all active:scale-[0.99] ${state}`}
                >
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${answered && isCorrect ? "bg-secondary text-secondary-foreground" : "bg-foreground/10"}`}>
                    {answered && isCorrect ? <CheckCircle2 className="h-4 w-4" /> : answered && isPicked ? <XCircle className="h-4 w-4" /> : LETTERS[oi]}
                  </span>
                  <span className="min-w-0">{opt}</span>
                </button>
              );
            })}
          </div>
          {answered && (
            <motion.div initial={reduce ? false : { opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-3">
              {q.explanation && (
                <p className="whitespace-pre-line rounded-xl bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                  {q.explanation.replace(/\s*•\s*/g, "\n• ").trim()}
                </p>
              )}
              <div className="flex justify-end">
                <Button onClick={next} className="gap-2 rounded-full">
                  {i + 1 >= questions.length ? <><Trophy className="h-4 w-4" /> {tx("Ver resultado")}</> : <>{tx("Próxima")} <ArrowRight className="h-4 w-4" /></>}
                </Button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
      <p className="hidden text-center text-[11px] text-muted-foreground sm:block">Teclas 1–{q.options.length} respondem · Enter avança</p>
    </div>
  );
}
