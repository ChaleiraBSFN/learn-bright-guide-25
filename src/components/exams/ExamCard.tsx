import { ArrowRight, Check, Clock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { tx } from "@/i18n/tx";
import { KIND_LABEL, studyPlan, type Exam, type StudyStep } from "@/lib/examCalendar";
import { countdown, longDate, shortDate } from "@/lib/examDates";
import { cn } from "@/lib/utils";

export const STEP_LABEL: Record<StudyStep, string> = { learn: "Aprender", practice: "Exercícios", review: "Revisão final" };

interface ExamCardProps {
  exam: Exam;
  today: string;
  onEdit: () => void;
  onRemove: () => void;
  onToggleDay: (day: string) => void;
  onStudy: (step: StudyStep) => void;
}

/** Uma prova com a contagem, o conteúdo e o plano dia a dia. */
export function ExamCard({ exam, today, onEdit, onRemove, onToggleDay, onStudy }: ExamCardProps) {
  const plan = studyPlan(exam);
  const next = plan.find((d) => d.date >= today && !d.done);
  const past = exam.exam_date < today;
  return (
    <article className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary">{countdown(today, exam.exam_date)}</p>
          <h3 className="break-words font-display text-lg font-bold">{exam.kind === "exam" ? exam.subject : `${tx(KIND_LABEL[exam.kind])}: ${exam.subject}`}</h3>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            {longDate(exam.exam_date)}{exam.exam_time && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{exam.exam_time}</span>}
          </p>
        </div>
        <div className="flex shrink-0">
          {!past && <Button variant="ghost" size="icon" onClick={onEdit} aria-label={`${tx("Editar prova")}: ${exam.subject}`}><Pencil className="h-4 w-4" /></Button>}
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="ghost" size="icon" aria-label={`${tx("Apagar prova")}: ${exam.subject}`}><Trash2 className="h-4 w-4" /></Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{tx("Apagar prova")}: {exam.subject}?</AlertDialogTitle>
                <AlertDialogDescription>{tx("O plano de estudo e os lembretes dela também somem.")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{tx("Cancelar")}</AlertDialogCancel>
                <AlertDialogAction onClick={onRemove}>{tx("Apagar")}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      {exam.topics && <p className="mt-2 break-words text-sm">{exam.topics}</p>}
      {exam.notes && <p className="mt-1 break-words text-sm text-muted-foreground">{exam.notes}</p>}

      {!past && plan.length > 0 && (
        <ol className="mt-4 divide-y divide-border border-y border-border">
          {plan.map((d) => (
            <li key={d.date}>
              <button type="button" role="checkbox" aria-checked={d.done} onClick={() => onToggleDay(d.date)} className="flex min-h-11 w-full items-center gap-3 py-2 text-left text-sm">
                <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", d.done ? "border-primary bg-primary text-primary-foreground" : d.date === today ? "border-primary" : "border-muted-foreground/40")}>
                  {d.done && <Check className="h-3 w-3" strokeWidth={4} />}
                </span>
                <span className={cn("flex-1", d.done && "text-muted-foreground line-through", d.date === today && !d.done && "font-bold")}>{tx(STEP_LABEL[d.step])}</span>
                <span className={cn("tabular-nums", d.date === today ? "font-bold text-primary" : "text-muted-foreground")}>{d.date === today ? countdown(today, d.date) : shortDate(d.date)}</span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {!past && (
        <Button className="mt-4 w-full gap-2 sm:w-auto" onClick={() => onStudy(next?.step ?? "review")}>
          {tx("Estudar agora")} <ArrowRight className="h-4 w-4" />
        </Button>
      )}
    </article>
  );
}
