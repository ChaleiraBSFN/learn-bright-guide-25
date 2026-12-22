import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { tx } from "@/i18n/tx";
import { EXAM_KINDS, KIND_LABEL, LEAD_OPTIONS, studyPlan, validateExam, type Exam, type ExamDraft } from "@/lib/examCalendar";
import { shortDate } from "@/lib/examDates";
import { cn } from "@/lib/utils";

const SUBJECTS = ["Matemática", "Português", "Ciências", "História", "Geografia", "Inglês", "Física", "Química", "Biologia", "Filosofia", "Sociologia", "Redação", "Artes"];

interface ExamFormDialogProps {
  today: string;
  /** Prova em edição, ou só a data escolhida no calendário para uma nova. */
  initial: Exam | { exam_date: string };
  onSave: (draft: ExamDraft, id?: string) => Promise<void>;
  onClose: () => void;
}

const Choice = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick}
    className={cn("min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors active:scale-[0.96]", on ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary")}>
    {children}
  </button>
);

export function ExamFormDialog({ today, initial, onSave, onClose }: ExamFormDialogProps) {
  const { toast } = useToast();
  const editing = "id" in initial ? initial : null;
  const [draft, setDraft] = useState<ExamDraft>(() => editing
    ? { subject: editing.subject, topics: editing.topics, exam_date: editing.exam_date, exam_time: editing.exam_time, kind: editing.kind, notes: editing.notes, lead_days: editing.lead_days }
    : { subject: "", topics: "", exam_date: initial.exam_date, exam_time: null, kind: "exam", notes: "", lead_days: 5 });
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof ExamDraft>(key: K, value: ExamDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const problem = validateExam(draft, today);
  const plan = problem === "date" ? [] : studyPlan({ ...draft, done_days: [], created_at: editing?.created_at ?? `${today}T12:00:00` });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (problem) return;
    setSaving(true);
    try {
      await onSave({ ...draft, subject: draft.subject.trim(), topics: draft.topics.trim(), notes: draft.notes.trim() }, editing?.id);
      onClose();
    } catch {
      toast({ title: tx("Não foi possível salvar a prova. Tente de novo."), variant: "destructive" });
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92dvh] w-[96vw] max-w-lg overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>{tx(editing ? "Editar prova" : "Marcar prova")}</DialogTitle>
          <DialogDescription>{tx("O Buddy divide o estudo nos dias de semana antes da data.")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-5" noValidate>
          <div className="flex flex-wrap gap-2" role="group" aria-label={tx("Tipo")}>
            {EXAM_KINDS.map((k) => <Choice key={k} on={draft.kind === k} onClick={() => set("kind", k)}>{tx(KIND_LABEL[k])}</Choice>)}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exam-subject">{tx("Matéria")}</Label>
            <Input id="exam-subject" list="exam-subjects" value={draft.subject} maxLength={80} autoComplete="off" onChange={(e) => set("subject", e.target.value)} placeholder={tx("Ex.: Matemática")} aria-invalid={touched && problem === "subject"} />
            <datalist id="exam-subjects">{SUBJECTS.map((s) => <option key={s} value={tx(s)} />)}</datalist>
            {touched && problem === "subject" && <p className="text-sm text-destructive">{tx("Escreva a matéria.")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="exam-topics">{tx("O que vai cair")}</Label>
            <Textarea id="exam-topics" value={draft.topics} maxLength={300} rows={2} onChange={(e) => set("topics", e.target.value)} placeholder={tx("Ex.: frações, porcentagem e regra de três")} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="exam-date">{tx("Data")}</Label>
              <Input id="exam-date" type="date" min={today} value={draft.exam_date} onChange={(e) => set("exam_date", e.target.value)} aria-invalid={touched && problem === "date"} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exam-time">{tx("Horário (opcional)")}</Label>
              <Input id="exam-time" type="time" value={draft.exam_time ?? ""} onChange={(e) => set("exam_time", e.target.value || null)} />
            </div>
          </div>
          {problem === "date" && (touched || draft.exam_date) && <p className="!mt-1.5 text-sm text-destructive">{tx("Escolha uma data a partir de hoje.")}</p>}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{tx("Quantos dias de semana antes começar?")}</legend>
            <div className="flex flex-wrap gap-2">
              {LEAD_OPTIONS.map((n) => <Choice key={n} on={draft.lead_days === n} onClick={() => set("lead_days", n)}>{n}</Choice>)}
            </div>
            {problem !== "date" && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {plan.length ? `${tx("Você vai estudar em:")} ${plan.map((d) => shortDate(d.date)).join(" · ")}` : tx("Não sobra dia de semana antes desta data.")}
              </p>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="exam-notes">{tx("Anotações (opcional)")}</Label>
            <Input id="exam-notes" value={draft.notes} maxLength={500} onChange={(e) => set("notes", e.target.value)} placeholder={tx("Ex.: levar calculadora, vale 4 pontos")} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>{tx("Cancelar")}</Button>
            <Button type="submit" disabled={saving} className="gap-2">{saving && <Loader2 className="h-4 w-4 animate-spin" />}{tx("Salvar")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
