import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { ExamCard, STEP_LABEL } from "@/components/exams/ExamCard";
import { ExamFormDialog } from "@/components/exams/ExamFormDialog";
import { ExamReminders } from "@/components/exams/ExamReminders";
import { useExams } from "@/hooks/useExams";
import { useToast } from "@/hooks/use-toast";
import { tx } from "@/i18n/tx";
import { addDays, dateKey, isWeekday, monthGrid, parseKey, studyPlan, type Exam, type StudyStep } from "@/lib/examCalendar";
import { longDate, monthTitle } from "@/lib/examDates";
import { weekdayShort } from "@/lib/studyRoutine";
import { cn } from "@/lib/utils";

export default function ExamCalendar() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { exams, loading, failed, retry, save, remove, toggleDay, signedIn } = useExams();
  const today = dateKey(new Date());
  const [month, setMonth] = useState(`${today.slice(0, 7)}-01`);
  const [selected, setSelected] = useState(today);
  const [form, setForm] = useState<Exam | { exam_date: string } | null>(null);

  const upcoming = exams.filter((e) => e.exam_date >= today);
  const past = exams.filter((e) => e.exam_date < today).reverse();

  // O que acontece em cada dia: provas e dias de estudo.
  const byDay = useMemo(() => {
    const map = new Map<string, { exams: Exam[]; study: { exam: Exam; step: StudyStep; done: boolean }[] }>();
    const at = (day: string) => { if (!map.has(day)) map.set(day, { exams: [], study: [] }); return map.get(day)!; };
    for (const exam of exams) {
      at(exam.exam_date).exams.push(exam);
      for (const d of studyPlan(exam)) at(d.date).study.push({ exam, step: d.step, done: d.done });
    }
    return map;
  }, [exams]);

  const grid = monthGrid(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1);
  const move = (n: number) => { const d = parseKey(month); d.setMonth(d.getMonth() + n); setMonth(dateKey(d)); };
  const day = byDay.get(selected);
  const newDate = selected > today ? selected : addDays(today, 7);

  const attempt = async (action: Promise<void>) => {
    try { await action; } catch { toast({ title: tx("Não foi possível salvar. Tente de novo."), variant: "destructive" }); }
  };
  const study = (exam: Exam, step: StudyStep) =>
    navigate("/", { state: { examStudy: { mode: step === "learn" ? "study" : "exercises", topic: (exam.topics ? `${exam.subject}: ${exam.topics}` : exam.subject).slice(0, 200) } } });

  return (
    <div className="min-h-screen bg-background">
      <SEO title={`${tx("Calendário de provas")} | Learn Buddy`} description={tx("Marque suas provas e receba lembretes para estudar nos dias de semana antes de cada uma.")} path="/calendario" />
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:px-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} aria-label={tx("Voltar")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold sm:text-xl">{tx("Calendário de provas")}</h1>
          <Button onClick={() => setForm({ exam_date: newDate })} aria-label={tx("Marcar prova")} className="gap-2"><Plus className="h-4 w-4" /><span className="hidden sm:inline">{tx("Marcar prova")}</span></Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl items-start gap-6 px-3 py-5 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <section aria-label={monthTitle(month)} className="rounded-2xl border border-border bg-card p-3 sm:p-5">
            <div className="mb-3 flex items-center gap-1">
              <h2 className="flex-1 pl-1 font-display text-lg font-bold" aria-live="polite">{monthTitle(month)}</h2>
              {month.slice(0, 7) !== today.slice(0, 7) && <Button variant="ghost" size="sm" onClick={() => { setMonth(`${today.slice(0, 7)}-01`); setSelected(today); }}>{tx("Hoje")}</Button>}
              <Button variant="ghost" size="icon" onClick={() => move(-1)} aria-label={tx("Mês anterior")}><ChevronLeft className="h-5 w-5" /></Button>
              <Button variant="ghost" size="icon" onClick={() => move(1)} aria-label={tx("Próximo mês")}><ChevronRight className="h-5 w-5" /></Button>
            </div>
            <div className="grid grid-cols-7 text-center text-xs font-semibold text-muted-foreground" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => <span key={d} className="pb-2">{weekdayShort(d)}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {grid.map((key) => {
                const info = byDay.get(key);
                const other = key.slice(0, 7) !== month.slice(0, 7);
                const studyDone = !!info?.study.length && info.study.every((s) => s.done);
                const label = [longDate(key), ...(info?.exams.map((e) => `${tx("Prova")}: ${e.subject}`) ?? []), info?.study.length ? tx("Dia de estudo") : ""].filter(Boolean).join(", ");
                return (
                  <button key={key} type="button" onClick={() => setSelected(key)} aria-label={label} aria-pressed={selected === key}
                    className={cn(
                      "flex min-h-12 flex-col items-center gap-1 rounded-lg border p-1 text-sm transition-colors sm:min-h-[5.25rem] sm:items-stretch sm:p-1.5 sm:text-left",
                      selected === key ? "border-primary" : "border-transparent hover:border-border",
                      isWeekday(key) ? "bg-muted/40" : "bg-transparent",
                      other && "opacity-40",
                    )}>
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums", key === today && "bg-foreground text-background")}>{Number(key.slice(8))}</span>
                    {/* Celular: marcas; computador: os nomes. */}
                    <span className="flex gap-1 sm:hidden">
                      {!!info?.exams.length && <span className="h-2 w-2 rounded-full bg-primary" />}
                      {!!info?.study.length && <span className={cn("h-2 w-2 rounded-full border-2 border-primary", studyDone && "bg-primary/50")} />}
                    </span>
                    <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                      {info?.exams.slice(0, 2).map((e) => <span key={e.id} className="truncate rounded bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">{e.subject}</span>)}
                      {info?.study.slice(0, info.exams.length ? 1 : 2).map((s) => (
                        <span key={s.exam.id} className={cn("truncate rounded border border-primary/50 px-1.5 text-[11px]", s.done && "text-muted-foreground line-through")}>{s.exam.subject}</span>
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-primary" />{tx("Prova")}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full border-2 border-primary" />{tx("Dia de estudo")}</span>
            </p>
          </section>

          <section aria-live="polite" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <h2 className="font-semibold">{longDate(selected)}</h2>
            {day ? (
              <ul className="mt-2 space-y-2 text-sm">
                {day.exams.map((e) => <li key={e.id} className="flex items-center gap-2 font-semibold"><CalendarDays className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0 break-words">{e.subject}{e.exam_time ? `, ${e.exam_time}` : ""}</span></li>)}
                {day.study.map((s) => <li key={s.exam.id} className="flex items-center gap-2"><BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 break-words">{tx(STEP_LABEL[s.step])}: {s.exam.subject}</span></li>)}
              </ul>
            ) : <p className="mt-1 text-sm text-muted-foreground">{tx("Nada marcado neste dia.")}</p>}
            {selected >= today && <Button variant="outline" size="sm" className="mt-3 gap-2" onClick={() => setForm({ exam_date: selected })}><Plus className="h-4 w-4" />{tx("Marcar prova neste dia")}</Button>}
          </section>
        </div>

        <aside className="min-w-0 space-y-4">
          <ExamReminders />
          <h2 className="pt-1 font-display text-lg font-bold">{tx("Próximas provas")}</h2>
          {loading ? <div className="h-40 animate-pulse rounded-2xl bg-muted" />
            : failed ? (
              <div className="rounded-2xl border border-border p-5 text-sm">
                <p>{tx("Não foi possível carregar suas provas.")}</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void retry()}>{tx("Tentar de novo")}</Button>
              </div>
            ) : upcoming.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">{tx("Marque a primeira prova e o Buddy monta os dias de estudo para você.")}</p>
            ) : upcoming.map((exam) => (
              <ExamCard key={exam.id} exam={exam} today={today} onEdit={() => setForm(exam)} onRemove={() => void attempt(remove(exam.id))}
                onToggleDay={(d) => void attempt(toggleDay(exam, d))} onStudy={(step) => study(exam, step)} />
            ))}
          {!signedIn && upcoming.length > 0 && <p className="text-sm text-muted-foreground">{tx("Sem conta, as provas ficam só neste aparelho.")}</p>}
          {past.length > 0 && (
            <details className="rounded-2xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-semibold">{tx("Provas passadas")} ({past.length})</summary>
              <div className="mt-3 space-y-3">
                {past.map((exam) => <ExamCard key={exam.id} exam={exam} today={today} onEdit={() => {}} onRemove={() => void attempt(remove(exam.id))} onToggleDay={() => {}} onStudy={() => {}} />)}
              </div>
            </details>
          )}
        </aside>
      </main>

      {form && <ExamFormDialog today={today} initial={form} onSave={save} onClose={() => setForm(null)} />}
    </div>
  );
}
