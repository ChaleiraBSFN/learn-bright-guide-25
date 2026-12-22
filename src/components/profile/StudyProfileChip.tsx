import { useState } from "react";
import { ChevronDown, GraduationCap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tx } from "@/i18n/tx";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { gradeShortLabel } from "@/lib/studyProfile";
import { StudyExperiencePanel } from "./StudyExperiencePanel";

/** Botão da barra do topo: mostra o ano e abre as preferências a qualquer momento (funciona também sem login). */
export function StudyProfileChip({ className = "" }: { className?: string }) {
  const { profile } = useStudyProfile();
  const [open, setOpen] = useState(false);
  const label = tx(profile.grade ? gradeShortLabel(profile.grade) : "Escolher ano escolar");
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${label} · ${tx("mudar")}`}
        className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground hover:border-primary/50 hover:text-foreground ${className}`}
      >
        <GraduationCap className="hidden h-3.5 w-3.5 sm:block" />
        <span className="max-w-20 truncate sm:max-w-32">{label}</span>
        <span className="hidden text-primary sm:inline">· {tx("mudar")}</span>
        <ChevronDown className="h-3.5 w-3.5 text-primary sm:hidden" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">⚙️ {tx("Minha experiência de estudos")}</DialogTitle>
            <DialogDescription>{tx("O ano escolar define a configuração inicial. Depois, ajuste do seu jeito.")}</DialogDescription>
          </DialogHeader>
          <StudyExperiencePanel onSaved={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
