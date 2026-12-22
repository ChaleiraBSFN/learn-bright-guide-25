import { useEffect, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, CalendarDays, Check, Loader2, MessagesSquare, Pencil, PlayCircle, Presentation, ScrollText, type LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { Button } from "@/components/ui/button";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { tx } from "@/i18n/tx";
import { speciesById } from "@/lib/buddys";
import { GOALS, STYLES, SUBJECTS, gradeShortLabel, type LearnStyle, type StudyProfile } from "@/lib/studyProfile";
import { loadRoutine, saveRoutine } from "@/lib/studyRoutine";
import { cn } from "@/lib/utils";
import { GradePicker } from "./GradePicker";
import { SchoolPicker } from "./SchoolPicker";

export const OPEN_WELCOME_EVENT = "lb_open_welcome";
const INVITED_KEY = "lb_welcome_invited";
const STEPS = ["grade", "goal", "style", "hard", "time", "school", "done"] as const;
type Step = (typeof STEPS)[number];
const TIMES = [10, 20, 30, 60];
const STYLE_ICON: Record<LearnStyle, LucideIcon> = { visual: Presentation, practice: Pencil, video: PlayCircle, reading: ScrollText, chat: MessagesSquare };

/** Um Buddy diferente recebe o aluno em cada pergunta. */
const HOSTS: Record<Step, string> = { grade: "brotinho", goal: "quasar", style: "prismo", hard: "calculino", time: "atomito", school: "newtito", done: "infinix" };
const TITLES: Record<Step, [string, string]> = {
  grade: ["Olá! Em qual ano escolar você está?", "A tela e as explicações se adaptam ao seu ano."],
  goal: ["O que você quer alcançar?", "Assim o Buddy sabe no que focar."],
  style: ["Como você aprende melhor?", "As explicações vão seguir o seu jeito."],
  hard: ["O que é mais difícil para você?", "Escolha até 3. O Buddy vai com mais calma nelas."],
  time: ["Quanto tempo por dia você quer estudar?", "De segunda a sexta. Você pode mudar depois."],
  school: ["Em que escola você estuda?", "Só você vê. Não aparece para outras pessoas nem vai para a IA."],
  done: ["Tudo pronto!", "É assim que o Buddy vai estudar com você."],
};

const Row = ({ on, onClick, children, multi }: { on: boolean; onClick: () => void; children: ReactNode; multi?: boolean }) => (
  <button type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} onClick={onClick}
    className={cn("flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-left transition-colors active:scale-[0.96]", on ? "border-primary bg-primary/10" : "border-border hover:border-foreground/30")}>
    {children}
    <span className={cn("ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>{on && <Check className="h-3 w-3" strokeWidth={4} />}</span>
  </button>
);

/**
 * Começo guiado, em tela cheia: conhece o aluno (ano, objetivo, jeito de aprender, dificuldades,
 * tempo e escola). Só o ano é obrigatório; cada resposta é salva na hora, então sair no meio não perde nada.
 */
export function WelcomeFlow() {
  const { profile, save, ready } = useStudyProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState<Step>("grade");
  const [draft, setDraft] = useState<StudyProfile>(profile);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const mustAsk = ready && !profile.answered;
  const open = mustAsk || started;

  useEffect(() => { if (mustAsk) setStarted(true); }, [mustAsk]);
  useEffect(() => {
    const start = () => { setDraft(profile); setMinutes(loadRoutine()?.minutes ?? null); setStep("grade"); setStarted(true); };
    window.addEventListener(OPEN_WELCOME_EVENT, start);
    return () => window.removeEventListener(OPEN_WELCOME_EVENT, start);
  }, [profile]);
  // Vindo das Configurações, ou uma única vez para quem respondeu só o ano antes destas perguntas existirem.
  const asked = (location.state as { welcome?: boolean } | null)?.welcome === true;
  useEffect(() => {
    if (!ready || !profile.answered) return;
    let invite = false;
    try {
      invite = !started && !profile.onboarded && !localStorage.getItem(INVITED_KEY);
      localStorage.setItem(INVITED_KEY, "1");
    } catch { /* modo privado */ }
    if (!asked && !invite) return;
    setDraft(profile);
    setMinutes(loadRoutine()?.minutes ?? null);
    setStep(asked ? "grade" : "goal");
    setStarted(true);
    if (asked) navigate(location.pathname, { replace: true, state: null });
  }, [ready, asked, profile, started, navigate, location.pathname]);

  const at = STEPS.indexOf(step);
  const set = (patch: Partial<StudyProfile>) => setDraft((d) => ({ ...d, ...patch }));
  const canClose = profile.answered && step !== "done";
  const close = () => { setStarted(false); setStep("grade"); };

  const next = async (skip = false) => {
    setBusy(true);
    const last = step === "school";
    if (step === "grade" && draft.grade !== profile.grade) await save({ grade: draft.grade, complexity: "auto" });
    else if (!skip && step === "goal") await save({ goal: draft.goal });
    else if (!skip && step === "style") await save({ style: draft.style });
    else if (!skip && step === "hard") await save({ hard: draft.hard });
    else if (last) await save({ school: skip ? null : draft.school, onboarded: true });
    if (!skip && step === "time" && minutes) {
      const current = loadRoutine();
      const topic = SUBJECTS.find((s) => s.id === draft.hard[0])?.topics[0] ?? "Revisão geral";
      saveRoutine(current ? { ...current, minutes } : { days: [1, 2, 3, 4, 5], minutes, topic: tx(topic), level: "medio", questionEvery: 5, createdAt: new Date().toISOString() });
    }
    setBusy(false);
    setStep(STEPS[at + 1]);
  };

  const filled = { grade: !!draft.grade, goal: !!draft.goal, style: !!draft.style, hard: draft.hard.length > 0, time: !!minutes, school: !!draft.school, done: true }[step];
  const host = speciesById(HOSTS[step]);
  const [title, hint] = TITLES[step];
  const goal = GOALS.find((g) => g.id === draft.goal), style = STYLES.find((s) => s.id === draft.style);
  const summary = [
    [tx("Ano"), draft.grade ? tx(gradeShortLabel(draft.grade)) : ""],
    [tx("Objetivo"), goal ? tx(goal.label) : ""],
    [tx("Jeito de aprender"), style ? tx(style.label) : ""],
    [tx("Mais atenção em"), draft.hard.map((id) => tx(SUBJECTS.find((s) => s.id === id)!.label)).join(", ")],
    [tx("Tempo por dia"), minutes ? `${minutes} min` : ""],
    [tx("Escola"), draft.school?.name ?? ""],
  ].filter(([, v]) => v);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => { if (!o && canClose) close(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background outline-none" onInteractOutside={(e) => e.preventDefault()}>
          <div className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 bg-background/80 px-4">
            <button type="button" onClick={() => (at > 0 ? setStep(STEPS[at - 1]) : close())} disabled={(at === 0 && !canClose) || step === "done"} aria-label={tx("Voltar")}
              className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card disabled:invisible"><ArrowLeft className="h-5 w-5" /></button>
            <div className="mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={at + 1} aria-label={tx("Progresso")}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${((at + 1) / STEPS.length) * 100}%` }} />
            </div>
            <span className="w-11" />
          </div>

          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pb-6 pt-2 sm:pt-6">
            {host && <div className="mx-auto" aria-hidden="true"><BuddyArt species={host} stage="filhote" size={88} /></div>}
            <DialogPrimitive.Title className="mt-3 text-balance text-center font-display text-2xl font-bold sm:text-3xl">{tx(title)}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-2 text-balance text-center text-muted-foreground">{tx(hint)}</DialogPrimitive.Description>

            <div className="mt-7 flex-1">
              {step === "grade" && <GradePicker value={draft.grade} onChange={(grade) => set({ grade })} />}
              {step === "goal" && (
                <div role="radiogroup" aria-label={tx(title)} className="space-y-2.5">
                  {GOALS.map((g) => (
                    <Row key={g.id} on={draft.goal === g.id} onClick={() => set({ goal: g.id })}>
                      <span><span className="block font-semibold">{tx(g.label)}</span><span className="block text-sm text-muted-foreground">{tx(g.hint)}</span></span>
                    </Row>
                  ))}
                </div>
              )}
              {step === "style" && (
                <div role="radiogroup" aria-label={tx(title)} className="space-y-2.5">
                  {STYLES.map((s) => {
                    const Icon = STYLE_ICON[s.id];
                    return (
                      <Row key={s.id} on={draft.style === s.id} onClick={() => set({ style: s.id })}>
                        <Icon className="h-5 w-5 shrink-0 text-primary" />
                        <span><span className="block font-semibold">{tx(s.label)}</span><span className="block text-sm text-muted-foreground">{tx(s.hint)}</span></span>
                      </Row>
                    );
                  })}
                </div>
              )}
              {step === "hard" && (
                <div className="grid grid-cols-2 gap-2.5">
                  {SUBJECTS.map((s) => {
                    const on = draft.hard.includes(s.id);
                    return (
                      <Row key={s.id} multi on={on} onClick={() => set({ hard: on ? draft.hard.filter((x) => x !== s.id) : [...draft.hard, s.id].slice(-3) })}>
                        <span className="min-w-0 break-words font-semibold">{tx(s.label)}</span>
                      </Row>
                    );
                  })}
                </div>
              )}
              {step === "time" && (
                <div role="radiogroup" aria-label={tx(title)} className="grid grid-cols-2 gap-2.5">
                  {TIMES.map((m) => <Row key={m} on={minutes === m} onClick={() => setMinutes(m)}><span className="text-lg font-bold tabular-nums">{m} min</span></Row>)}
                </div>
              )}
              {step === "school" && <SchoolPicker value={draft.school} onChange={(school) => set({ school })} />}
              {step === "done" && (
                <dl className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
                  {summary.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-3 text-sm"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 break-words text-right font-semibold">{v}</dd></div>
                  ))}
                </dl>
              )}
            </div>

            <div className="sticky bottom-0 mt-6 space-y-2 bg-background pb-[env(safe-area-inset-bottom)] pt-3">
              {step === "done" ? (
                <>
                  <Button size="lg" className="h-12 w-full rounded-full text-base" onClick={close}>{tx("Começar a estudar")}</Button>
                  <Button size="lg" variant="ghost" className="h-12 w-full gap-2 rounded-full" onClick={() => { close(); navigate("/calendario"); }}><CalendarDays className="h-4 w-4" />{tx("Marcar minha próxima prova")}</Button>
                </>
              ) : (
                <>
                  <Button size="lg" className="h-12 w-full gap-2 rounded-full text-base" disabled={!filled || busy} onClick={() => void next()}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{tx("Continuar")}</Button>
                  {step !== "grade" && <Button variant="ghost" className="h-11 w-full rounded-full text-muted-foreground" disabled={busy} onClick={() => void next(true)}>{tx(step === "school" ? "Prefiro não informar" : "Pular")}</Button>}
                </>
              )}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
