import { CalendarDays, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { STEP_LABEL } from "@/components/exams/ExamCard";
import { useExams } from "@/hooks/useExams";
import { tx } from "@/i18n/tx";
import { dateKey, studyPlan } from "@/lib/examCalendar";
import { countdown } from "@/lib/examDates";

/** Linha do "Seu dia": a prova mais próxima e o que estudar hoje para ela. */
export function ExamStrip() {
  const navigate = useNavigate();
  const { exams, loading } = useExams();
  if (loading) return null;
  const today = dateKey(new Date());
  const next = exams.find((e) => e.exam_date >= today);
  const task = next && studyPlan(next).find((d) => d.date === today && !d.done);
  return (
    <button type="button" onClick={() => navigate("/calendario")} className="relative mt-4 flex w-full items-center gap-3 border-t border-foreground/10 pt-4 text-left">
      <CalendarDays className="h-5 w-5 shrink-0 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{next ? `${next.subject}: ${countdown(today, next.exam_date).toLowerCase()}` : tx("Calendário de provas")}</span>
        <span className="block text-sm text-muted-foreground">
          {task ? `${tx("Hoje")}: ${tx(STEP_LABEL[task.step]).toLowerCase()}` : next ? tx("Veja o plano de estudo") : tx("Marque suas provas e receba lembretes.")}
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
