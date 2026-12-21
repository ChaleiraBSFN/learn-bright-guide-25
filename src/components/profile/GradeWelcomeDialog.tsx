import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tx } from "@/i18n/tx";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { type GradeId } from "@/lib/studyProfile";
import { GradePicker } from "./GradePicker";

/** Pergunta do primeiro acesso: aparece uma vez (respondida ou pulada) e depois só nas configurações. */
export function GradeWelcomeDialog() {
  const { profile, save, ready } = useStudyProfile();
  const [grade, setGrade] = useState<GradeId | null>(null);
  const [busy, setBusy] = useState(false);
  const open = ready && !profile.answered;

  const finish = async (picked: GradeId | null) => {
    setBusy(true);
    await save(picked ? { grade: picked, complexity: "auto", explanation: "adaptive" } : {});
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) void finish(null); }}>
      <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">👋 {tx("Olá! Em qual ano escolar você está?")}</DialogTitle>
          <DialogDescription>
            {tx("A Learn Buddy adapta a tela e as explicações ao seu ano. Você pode mudar isso quando quiser nas configurações.")}
          </DialogDescription>
        </DialogHeader>
        <GradePicker value={grade} onChange={setGrade} />
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" disabled={busy} onClick={() => void finish(null)}>{tx("Agora não")}</Button>
          <Button size="lg" disabled={!grade || busy} onClick={() => void finish(grade)} className="gap-2">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}✨ {tx("Personalizar meus estudos")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {tx("Guardamos só o ano escolhido e suas preferências, para adaptar o site. Nada disso aparece para outras pessoas.")}
        </p>
      </DialogContent>
    </Dialog>
  );
}
