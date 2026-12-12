import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, CalendarCheck, Clock, Crown, Minus, Plus, Rocket, Target } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WEEKDAY_SHORT, weekdayShort, saveRoutine, type StudyRoutine } from "@/lib/studyRoutine";
import { useStudyRoutine } from "@/hooks/useStudyRoutine";
import { tx } from "@/i18n/tx";
import { EggArt } from "@/components/buddys/BuddyArt";
import { TIERS, tierFor } from "@/lib/buddys";

// Tempo e intervalo livres. Sessões acima de 45 min e perguntas a cada 1–2 min são benefícios Pro.
const MIN_MINUTES = 5;
const FREE_MAX_MINUTES = 45;
const PRO_MAX_MINUTES = 180;
const FREE_MIN_INTERVAL = 3;
const MAX_INTERVAL = 30;
export const SUBJECTS = ["Matemática", "Física", "Química", "Biologia", "História", "Geografia", "Português", "Inglês", "Redação", "Filosofia", "Sociologia", "Programação"];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));
const LEVELS: Array<{ value: StudyRoutine["level"]; label: string }> = [
  { value: "fundamental", label: "Fundamental" },
  { value: "medio", label: "Médio" },
  { value: "superior", label: "Faculdade" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  presetTopic?: string;
}

export function RoutineSetupDialog({ open, onOpenChange, presetTopic }: Props) {
  const navigate = useNavigate();
  const { isBuddy } = useSubscription();
  const { routine } = useStudyRoutine();
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [minutes, setMinutes] = useState(25);
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<StudyRoutine["level"]>("medio");
  const [questionEvery, setQuestionEvery] = useState(5);
  const [subject, setSubject] = useState("");
  const maxMinutes = isBuddy ? PRO_MAX_MINUTES : FREE_MAX_MINUTES;
  const minInterval = isBuddy ? 1 : FREE_MIN_INTERVAL;

  useEffect(() => {
    if (!open) return;
    if (routine) {
      setDays(routine.days);
      setMinutes(clamp(routine.minutes, MIN_MINUTES, isBuddy ? PRO_MAX_MINUTES : FREE_MAX_MINUTES));
      setSubject(routine.subject ?? "");
      setTopic(routine.topic);
      setLevel(routine.level);
      setQuestionEvery(clamp(routine.questionEvery, isBuddy ? 1 : FREE_MIN_INTERVAL, MAX_INTERVAL));
    }
    if (presetTopic) setTopic(presetTopic);
  }, [open, routine, presetTopic, isBuddy]);

  const goPro = () => { onOpenChange(false); navigate("/pro"); };

  const toggleDay = (d: number) =>
    setDays((curr) => (curr.includes(d) ? curr.filter((x) => x !== d) : [...curr, d].sort()));

  const valid = days.length > 0 && topic.trim().length > 1 && minutes >= 5;
  const totalQuestions = Math.max(1, Math.floor(minutes / Math.max(1, questionEvery)));

  const persist = () => {
    const r: StudyRoutine = {
      days,
      minutes,
      topic: topic.trim(),
      subject: subject || undefined,
      level,
      questionEvery,
      createdAt: routine?.createdAt ?? new Date().toISOString(),
    };
    saveRoutine(r);
    return r;
  };

  const startNow = () => {
    persist();
    onOpenChange(false);
    navigate("/rotina?start=1");
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-2 text-sm font-semibold transition-all active:scale-95 ${
      active
        ? "border-primary bg-primary text-primary-foreground shadow-[0_0_20px_-6px_hsl(var(--primary))]"
        : "border-border/70 bg-card/50 text-muted-foreground hover:border-primary/50 hover:text-foreground"
    }`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-2xl">
            <CalendarCheck className="h-6 w-6 text-primary" /> {tx("Minha rotina de estudo")}
          </DialogTitle>
          <DialogDescription>
            {tx("Escolha os dias, o tempo e o tema. O Buddy vai te fazendo perguntas enquanto o cronômetro roda.")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 pt-2">
          <fieldset className="space-y-2">
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <BookOpen className="h-4 w-4 text-primary" /> {tx("Matéria")} <span className="text-xs font-normal text-muted-foreground">{tx("(opcional)")}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((m) => (
                <button key={m} type="button" aria-pressed={subject === m} onClick={() => setSubject(subject === m ? "" : m)} className={chip(subject === m)}>
                  {tx(m)}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="routine-topic" className="flex items-center gap-1.5">
              <Target className="h-4 w-4 text-primary" /> {tx("Tema")}
            </Label>
            <Input
              id="routine-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={tx("Ex.: Revolução Francesa, funções do 1º grau…")}
              maxLength={200}
              className="h-12 rounded-xl"
            />
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{tx("Dias da semana")}</legend>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_SHORT.map((_, d) => (
                <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => toggleDay(d)} className={chip(days.includes(d))}>
                  {weekdayShort(d)}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-medium">
              <Clock className="h-4 w-4 text-primary" /> {tx("Tempo por sessão")}
            </legend>
            {/* Um ovo para cada tempo: atalhos de 10, 15, 25, 45, 60 min e 2 h */}
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {TIERS.map((t) => {
                const locked = t.min > maxMinutes;
                const on = tierFor(minutes)?.key === t.key;
                return (
                  <button key={t.key} type="button" aria-pressed={on}
                    onClick={() => (locked ? goPro() : setMinutes(t.min))}
                    className={`relative flex flex-col items-center rounded-2xl px-1 pb-1.5 pt-1 text-center ring-1 transition active:scale-95 ${on ? "bg-primary/15 ring-2 ring-primary" : "bg-card/50 ring-border/70 hover:ring-primary/50"} ${locked ? "opacity-70" : ""}`}>
                    {locked && <Crown className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-accent" aria-label="Pro" />}
                    <EggArt tier={t.key} size={40} still />
                    <span className="text-xs font-black tabular-nums">{t.min >= 120 ? "2 h" : `${t.min} min`}</span>
                    <span className="line-clamp-1 text-[10px] font-semibold text-muted-foreground">{tx(t.label)}</span>
                  </button>
                );
              })}
            </div>
            <Stepper id="routine-minutes" value={minutes} min={MIN_MINUTES} max={maxMinutes} step={5} onChange={setMinutes} />
            <p className="text-xs text-muted-foreground">
              {tierFor(minutes) ? tx("Com {n} min você choca um {ovo}.").replace("{n}", String(minutes)).replace("{ovo}", tx(tierFor(minutes)!.label)) : tx("Sessões a partir de {n} min chocam um ovo").replace("{n}", "10")}
            </p>
            {!isBuddy && (
              <button type="button" onClick={goPro} className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                <Crown className="h-3.5 w-3.5" />{tx("Sessões de até 180 min no Pro, com o Ovo Coroa e o Supremo")}
              </button>
            )}
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">{tx("Nível")}</legend>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button key={l.value} type="button" aria-pressed={level === l.value} onClick={() => setLevel(l.value)} className={chip(level === l.value)}>
                    {tx(l.label)}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">{tx("Pergunta a cada")}</legend>
              <Stepper id="routine-interval" value={questionEvery} min={minInterval} max={Math.min(MAX_INTERVAL, minutes)} step={1} onChange={setQuestionEvery} />
              {!isBuddy && (
                <button type="button" onClick={goPro} className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                  <Crown className="h-3.5 w-3.5" />{tx("A cada 1 ou 2 min no Pro")}
                </button>
              )}
            </fieldset>
          </div>

          <p className="rounded-xl bg-primary/10 px-4 py-3 text-sm text-foreground">
            {tx("Cerca de {n} perguntas por sessão, em {d} dias por semana.").replace("{n}", String(totalQuestions)).replace("{d}", String(days.length))}
          </p>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              disabled={!valid}
              onClick={() => {
                persist();
                onOpenChange(false);
              }}
            >
              {tx("Salvar rotina")}
            </Button>
            <Button variant="hero" disabled={!valid} onClick={startNow} className="gap-2">
              <Rocket className="h-4 w-4" /> {tx("Salvar e começar agora")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Campo de minutos livre: digitar, botões − / + e barra deslizante. */
function Stepper({ id, value, min, max, step, onChange }: { id: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = (raw: string) => {
    const n = Number(raw.replace(",", "."));
    onChange(Number.isFinite(n) && n > 0 ? clamp(n, min, max) : value);
  };
  const btn = "grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border/70 bg-card/50 text-foreground transition active:scale-95 disabled:opacity-40";
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button type="button" className={btn} aria-label={tx("Menos")} disabled={value <= min} onClick={() => onChange(clamp(value - step, min, max))}><Minus className="h-4 w-4" /></button>
        <div className="relative flex-1">
          <Input id={id} inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
            onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") commit((e.target as HTMLInputElement).value); }}
            className="h-11 rounded-xl pr-12 text-center text-lg font-bold tabular-nums" />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">min</span>
        </div>
        <button type="button" className={btn} aria-label={tx("Mais")} disabled={value >= max} onClick={() => onChange(clamp(value + step, min, max))}><Plus className="h-4 w-4" /></button>
      </div>
      <input type="range" min={min} max={max} step={1} value={Math.min(max, value)} onChange={(e) => onChange(Number(e.target.value))}
        aria-label={tx("Ajustar minutos")} className="w-full accent-[hsl(var(--primary))]" />
    </div>
  );
}
