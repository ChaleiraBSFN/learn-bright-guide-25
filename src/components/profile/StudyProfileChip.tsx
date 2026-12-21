import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tx } from "@/i18n/tx";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { gradeLabel } from "@/lib/studyProfile";
import { StudyExperiencePanel } from "./StudyExperiencePanel";

/** Mostra o ano escolhido e abre as preferências (funciona também sem login). */
export function StudyProfileChip({ className = "" }: { className?: string }) {
  const { profile } = useStudyProfile();
  const [open, setOpen] = useState(false);
  const label = profile.grade ? gradeLabel(profile.grade) : tx("Escolher ano escolar");
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground hover:border-primary/50 hover:text-foreground ${className}`}
      >
        <GraduationCap className="h-3.5 w-3.5" />
        {profile.grade ? label.split(" · ").map((part) => tx(part)).join(" · ") : label}
        <span className="text-primary">· {tx("mudar")}</span>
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
