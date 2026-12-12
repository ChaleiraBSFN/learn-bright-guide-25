import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarCheck, Clock, Crown, Rocket, Target } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WEEKDAY_SHORT, weekdayShort, saveRoutine, type StudyRoutine } from "@/lib/studyRoutine";
import { useStudyRoutine } from "@/hooks/useStudyRoutine";
import { tx } from "@/i18n/tx";

// 60/90 min e perguntas a cada 1–2 min são benefícios Pro.
const DURATIONS = [15, 25, 45, 60, 90];
const PRO_DURATIONS = [60, 90];
const INTERVALS = [1, 2, 3, 5, 10];
const PRO_INTERVALS = [1, 2];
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

  useEffect(() => {
    if (!open) return;
    if (routine) {
      setDays(routine.days);
      setMinutes(!isBuddy && PRO_DURATIONS.includes(routine.minutes) ? 45 : routine.minutes);
      setTopic(routine.topic);
      setLevel(routine.level);
      setQuestionEvery(!isBuddy && PRO_INTERVALS.includes(routine.questionEvery) ? 3 : routine.questionEvery);
    }
    if (presetTopic) setTopic(presetTopic);
  }, [open, routine, presetTopic, isBuddy]);

  const proChip = (locked: boolean, active: boolean) => (locked ? `${chip(false)} opacity-70` : chip(active));
  const goPro = () => { onOpenChange(false); navigate("/pro"); };

  const toggleDay = (d: number) =>
    setDays((curr) => (curr.includes(d) ? curr.filter((x) => x !== d) : [...curr, d].sort()));

  const valid = days.length > 0 && topic.trim().length > 1 && minutes >= 5;
  const totalQuestions = Math.max(1, Math.floor(minutes / questionEvery));

  const persist = () => {
    const r: StudyRoutine = {
      days,
      minutes,
      topic: topic.trim(),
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
            <div className="flex flex-wrap gap-2">
              {DURATIONS.map((m) => (
                <button key={m} type="button" aria-pressed={minutes === m}
                  onClick={() => (!isBuddy && PRO_DURATIONS.includes(m) ? goPro() : setMinutes(m))}
                  className={`${proChip(!isBuddy && PRO_DURATIONS.includes(m), minutes === m)} inline-flex items-center gap-1`}>
                  {m} min{PRO_DURATIONS.includes(m) && <Crown className="h-3.5 w-3.5 text-accent" aria-label="Pro" />}
                </button>
              ))}
            </div>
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
              <div className="flex flex-wrap gap-2">
                {INTERVALS.map((m) => (
                  <button key={m} type="button" aria-pressed={questionEvery === m}
                    onClick={() => (!isBuddy && PRO_INTERVALS.includes(m) ? goPro() : setQuestionEvery(m))}
                    className={`${proChip(!isBuddy && PRO_INTERVALS.includes(m), questionEvery === m)} inline-flex items-center gap-1`}>
                    {m} min{PRO_INTERVALS.includes(m) && <Crown className="h-3.5 w-3.5 text-accent" aria-label="Pro" />}
                  </button>
                ))}
              </div>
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
