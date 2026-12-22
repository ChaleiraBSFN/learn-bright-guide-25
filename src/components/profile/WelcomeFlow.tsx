import { useEffect, useRef, useState, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Loader2, MessagesSquare, Pencil, PlayCircle, Presentation, ScrollText, type LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { tx } from "@/i18n/tx";
import { speciesById } from "@/lib/buddys";
import { GOALS, STYLES, SUBJECTS, gradeShortLabel, type Goal, type LearnStyle, type StudyProfile } from "@/lib/studyProfile";
import { loadRoutine, saveRoutine } from "@/lib/studyRoutine";
import { cn } from "@/lib/utils";
import { GradePicker } from "./GradePicker";
import { SchoolPicker } from "./SchoolPicker";
import { VoicePicker } from "./VoicePicker";

export const OPEN_WELCOME_EVENT = "lb_open_welcome";
/** Contas que já passaram pelas perguntas neste aparelho: fechar no meio não faz a tela voltar a cada visita. */
const MET_KEY = "lb_welcome_met";
type Step = "grade" | "goal" | "style" | "hard" | "time" | "voice" | "school" | "done";
const FULL: Step[] = ["grade", "goal", "style", "hard", "time", "voice", "school", "done"];
/** Sem conta, só o ano: as outras perguntas vêm quando a pessoa cria a conta. */
const VISITOR: Step[] = ["grade"];
const TIMES = [10, 20, 30, 60];
const STYLE_ICON: Record<LearnStyle, LucideIcon> = { visual: Presentation, practice: Pencil, video: PlayCircle, reading: ScrollText, chat: MessagesSquare };

/** Um Buddy diferente recebe o aluno em cada pergunta. */
const HOSTS: Record<Step, string> = { grade: "brotinho", goal: "quasar", style: "prismo", hard: "calculino", time: "atomito", voice: "quasar", school: "newtito", done: "infinix" };
const TITLES: Record<Step, [string, string]> = {
  grade: ["Olá! Em qual ano escolar você está?", "A tela e as explicações se adaptam ao seu ano."],
  goal: ["O que você quer alcançar?", "Assim o Buddy sabe no que focar."],
  style: ["Como você aprende melhor?", "As explicações vão seguir o seu jeito."],
  hard: ["O que é mais difícil para você?", "Escolha até 3. O Buddy vai com mais calma nelas."],
  time: ["Quanto tempo por dia você quer estudar?", "De segunda a sexta. Você pode mudar depois."],
  voice: ["Que voz você quer nas videoaulas?", "Toque em Ouvir para testar. Dá para trocar quando quiser."],
  school: ["Em que escola você estuda?", "Só você vê. Não aparece para outras pessoas nem vai para a IA."],
  done: ["Tudo pronto!", "É assim que o Buddy vai estudar com você."],
};

/** O que o Buddy responde a cada objetivo escolhido. */
const CHEERS: Record<Goal, string> = {
  grades: "Combinado! Vamos subir essas notas.",
  exam: "Certo! Vou focar no que costuma cair em prova.",
  enem: "Ótimo plano! Vou treinar você no estilo dessas provas.",
  recover: "Sem pressa: a gente volta do começo e alcança a turma.",
  learn: "Adoro! Vou trazer curiosidades de verdade.",
};
const readMet = (): string[] => { try { const v = JSON.parse(localStorage.getItem(MET_KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

const Row = ({ on, onClick, children, multi }: { on: boolean; onClick: () => void; children: ReactNode; multi?: boolean }) => (
  <button type="button" role={multi ? "checkbox" : "radio"} aria-checked={on} onClick={onClick}
    className={cn("flex min-h-14 w-full items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-left transition-colors active:scale-[0.96]", on ? "border-primary bg-primary/10" : "border-border hover:border-foreground/30")}>
    {children}
    <span className={cn("ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>{on && <Check className="h-3 w-3" strokeWidth={4} />}</span>
  </button>
);

/**
 * Perguntas para conhecer o aluno, em tela cheia: uma por vez, com o Buddy respondendo. Aparecem quando
 * a conta é criada e podem ser refeitas nas Configurações. Só o ano é obrigatório; cada resposta é salva
 * na hora, então sair no meio não perde nada. `onRequest` = só abre quando alguém pede (Configurações).
 */
export function WelcomeFlow({ onRequest = false }: { onRequest?: boolean }) {
  const { user } = useAuth();
  const { profile, save, ready, mustMeet } = useStudyProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [step, setStep] = useState<Step>("grade");
  const [draft, setDraft] = useState<StudyProfile>(profile);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const moving = useRef(0);
  const body = useRef<HTMLDivElement>(null);

  const begin = (list: Step[]) => {
    const name = String(user?.user_metadata?.first_name || user?.user_metadata?.display_name || "").trim().split(/\s+/)[0];
    setDraft(profile); setMinutes(loadRoutine()?.minutes ?? null); setStep(list[0]); setSteps(list);
    setReply(list === FULL ? (name ? tx("Oi, {nome}! Quero te conhecer para estudar do seu jeito.").replace("{nome}", name) : tx("Quero te conhecer para estudar do seu jeito.")) : "");
  };
  const start = useRef(begin);
  start.current = begin;

  useEffect(() => {
    const open = () => start.current(FULL);
    window.addEventListener(OPEN_WELCOME_EVENT, open);
    return () => window.removeEventListener(OPEN_WELCOME_EVENT, open);
  }, []);
  const asked = (location.state as { welcome?: boolean } | null)?.welcome === true;
  useEffect(() => {
    if (!ready || steps) return;
    if (asked) { start.current(FULL); navigate(location.pathname, { replace: true, state: null }); return; }
    if (onRequest) return;
    if (user ? mustMeet && !readMet().includes(user.id) : !profile.answered) start.current(user ? FULL : VISITOR);
    else if (!profile.answered) start.current(VISITOR);
  }, [ready, steps, asked, onRequest, user, mustMeet, profile.answered, navigate, location.pathname]);
  // Quem estava respondendo como visitante e entrou na conta recomeça com a lista completa.
  const account = user?.id;
  useEffect(() => { setSteps((s) => (s === VISITOR ? null : s)); }, [account]);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [step]);
  useEffect(() => () => window.clearTimeout(moving.current), []);

  const list = steps ?? VISITOR, at = Math.max(0, list.indexOf(step));
  const set = (patch: Partial<StudyProfile>) => setDraft((d) => ({ ...d, ...patch }));
  const canClose = profile.answered && step !== "done";
  const close = () => {
    window.clearTimeout(moving.current);
    if (user) try { localStorage.setItem(MET_KEY, JSON.stringify([...new Set([...readMet(), user.id])].slice(-20))); } catch { /* modo privado */ }
    setSteps(null); setStep("grade");
  };

  const next = async (skip = false, now: StudyProfile = draft, time = minutes) => {
    window.clearTimeout(moving.current);
    setBusy(true);
    const names = now.hard.map((id) => tx(SUBJECTS.find((s) => s.id === id)!.label)).join(", ");
    if (step === "grade" && (now.grade !== profile.grade || !profile.answered)) await save({ grade: now.grade, complexity: "auto" });
    else if (!skip && step === "goal") await save({ goal: now.goal });
    else if (!skip && step === "style") await save({ style: now.style });
    else if (!skip && step === "hard") await save({ hard: now.hard });
    else if (!skip && step === "voice") await save({ voice: now.voice });
    else if (step === "school") await save({ school: skip ? null : now.school, onboarded: true });
    if (!skip && step === "time" && time) {
      const current = loadRoutine();
      const topic = SUBJECTS.find((s) => s.id === now.hard[0])?.topics[0] ?? "Revisão geral";
      saveRoutine(current ? { ...current, minutes: time } : { days: [1, 2, 3, 4, 5], minutes: time, topic: tx(topic), level: "medio", questionEvery: 5, createdAt: new Date().toISOString() });
    }
    setBusy(false);
    if (at + 1 >= list.length) { close(); return; }
    setReply(skip ? tx("Tudo bem, seguimos.") : {
      grade: tx("{ano}! Já ajustei a tela para você.").replace("{ano}", tx(gradeShortLabel(now.grade))),
      goal: now.goal ? tx(CHEERS[now.goal]) : "",
      style: tx("Anotado! As explicações vão seguir esse jeito."),
      hard: tx("Pode deixar: vou com mais calma em {materias}.").replace("{materias}", names),
      time: tx("{n} minutos por dia já fazem diferença.").replace("{n}", String(time)),
      voice: tx("Boa escolha! Essa voz vai narrar suas aulas."),
      school: "", done: "",
    }[step]);
    setStep(list[at + 1]);
  };
  /** Pergunta de uma resposta só: tocar já leva à próxima, depois de mostrar o que foi marcado. */
  const choose = (patch: Partial<StudyProfile>, time = minutes) => {
    if (busy) return;
    const now = { ...draft, ...patch };
    setDraft(now); setMinutes(time);
    window.clearTimeout(moving.current);
    moving.current = window.setTimeout(() => void next(false, now, time), 380);
  };

  const filled = { grade: !!draft.grade, goal: !!draft.goal, style: !!draft.style, hard: draft.hard.length > 0, time: !!minutes, voice: !!draft.voice, school: !!draft.school, done: true }[step];
  const first = SUBJECTS.find((s) => s.id === draft.hard[0])?.topics[0];
  const host = speciesById(HOSTS[step]);
  const [title, hint] = TITLES[step];
  const goal = GOALS.find((g) => g.id === draft.goal), style = STYLES.find((s) => s.id === draft.style);
  const summary = [
    [tx("Ano"), draft.grade ? tx(gradeShortLabel(draft.grade)) : ""],
    [tx("Objetivo"), goal ? tx(goal.label) : ""],
    [tx("Jeito de aprender"), style ? tx(style.label) : ""],
    [tx("Mais atenção em"), draft.hard.map((id) => tx(SUBJECTS.find((s) => s.id === id)!.label)).join(", ")],
    [tx("Tempo por dia"), minutes ? `${minutes} min` : ""],
    [tx("Voz das aulas"), draft.voice ? tx(draft.voice === "f" ? "Voz feminina" : "Voz masculina") : ""],
    [tx("Escola"), draft.school?.name ?? ""],
  ].filter(([, v]) => v);

  return (
    <DialogPrimitive.Root open={!!steps} onOpenChange={(o) => { if (!o && canClose) close(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content ref={body} className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background outline-none" onInteractOutside={(e) => e.preventDefault()}>
          <div className="sticky top-0 z-10 flex h-16 shrink-0 items-center gap-3 bg-background/80 px-4">
            <button type="button" onClick={() => { window.clearTimeout(moving.current); setReply(""); if (at > 0) setStep(list[at - 1]); else close(); }} disabled={(at === 0 && !canClose) || step === "done"} aria-label={tx("Voltar")}
              className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card disabled:invisible"><ArrowLeft className="h-5 w-5" /></button>
            <div className={cn("mx-auto h-1.5 w-40 overflow-hidden rounded-full bg-muted", list.length < 2 && "invisible")} role="progressbar" aria-valuemin={1} aria-valuemax={list.length} aria-valuenow={at + 1} aria-label={tx("Progresso")}>
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${((at + 1) / list.length) * 100}%` }} />
            </div>
            <span className="w-11" />
          </div>

          <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pb-6 pt-2 sm:pt-6">
            {/* O Buddy responde ao que acabou de ser marcado, e só então vem a próxima pergunta. */}
            <div key={`buddy-${step}`} className="mx-auto flex min-h-[5.5rem] max-w-full items-center gap-2 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300">
              {host && <div className="shrink-0" aria-hidden="true"><BuddyArt species={host} stage="filhote" size={84} /></div>}
              {reply && <p role="status" className="min-w-0 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-2.5 text-pretty text-sm font-medium motion-safe:animate-in motion-safe:zoom-in-95 motion-safe:duration-300">{reply}</p>}
            </div>
            <DialogPrimitive.Title className="mt-3 text-balance text-center font-display text-2xl font-bold sm:text-3xl">{tx(title)}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-2 text-balance text-center text-muted-foreground">{tx(hint)}</DialogPrimitive.Description>

            <div key={step} className="mt-7 flex-1 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-right-6 motion-safe:duration-300">
              {step === "grade" && <GradePicker value={draft.grade} onChange={(grade) => choose({ grade })} />}
              {step === "goal" && (
                <div role="radiogroup" aria-label={tx(title)} className="space-y-2.5">
                  {GOALS.map((g) => (
                    <Row key={g.id} on={draft.goal === g.id} onClick={() => choose({ goal: g.id })}>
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
                      <Row key={s.id} on={draft.style === s.id} onClick={() => choose({ style: s.id })}>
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
                  {TIMES.map((m) => <Row key={m} on={minutes === m} onClick={() => choose({}, m)}><span className="text-lg font-bold tabular-nums">{m} min</span></Row>)}
                </div>
              )}
              {step === "voice" && <VoicePicker value={draft.voice} onChange={(voice) => set({ voice })} />}
              {step === "school" && <SchoolPicker value={draft.school} onChange={(school) => set({ school })} />}
              {step === "done" && (
                <dl className="divide-y divide-border rounded-2xl border border-border bg-card px-4">
                  {summary.map(([k, v], i) => (
                    <div key={k} style={{ animationDelay: `${i * 110}ms`, animationFillMode: "backwards" }} className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300 flex justify-between gap-4 py-3 text-sm"><dt className="shrink-0 text-muted-foreground">{k}</dt><dd className="min-w-0 break-words text-right font-semibold">{v}</dd></div>
                  ))}
                </dl>
              )}
            </div>

            <div className="sticky bottom-0 mt-6 space-y-2 bg-background pb-[env(safe-area-inset-bottom)] pt-3">
              {step === "done" ? (
                <>
                  <Button size="lg" className="h-12 w-full rounded-full text-base" onClick={() => { close(); if (first) navigate("/", { state: { examStudy: { mode: "study", topic: tx(first) } } }); else if (onRequest) navigate("/"); }}>
                    {first ? <span className="flex min-w-0 items-center gap-2"><span className="truncate">{tx("Começar por")} {tx(first)}</span><ArrowRight className="h-4 w-4 shrink-0" /></span> : tx("Começar a estudar")}
                  </Button>
                  {first && <Button size="lg" variant="ghost" className="h-12 w-full rounded-full" onClick={close}>{tx("Escolher outro tema")}</Button>}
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
