import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tx } from "@/i18n/tx";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { type GradeId } from "@/lib/studyProfile";
import { GradePicker } from "./GradePicker";

/** Pergunta obrigatória do primeiro acesso: só fecha com um ano escolhido. Depois, muda nas configurações. */
export function GradeWelcomeDialog() {
  const { profile, save, ready } = useStudyProfile();
  const [grade, setGrade] = useState<GradeId | null>(null);
  const [busy, setBusy] = useState(false);
  const open = ready && !profile.answered;

  const finish = async () => {
    if (!grade) return;
    setBusy(true);
    await save({ grade, complexity: "auto", explanation: "adaptive" });
    setBusy(false);
  };

  return (
    // Sem onOpenChange: Esc e clique fora não fecham. O "X" padrão da janela fica escondido.
    <Dialog open={open}>
      <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto rounded-3xl [&>button]:hidden">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">👋 {tx("Olá! Em qual ano escolar você está?")}</DialogTitle>
          <DialogDescription>
            {tx("A Learn Buddy adapta a tela e as explicações ao seu ano. Você pode mudar isso quando quiser nas configurações.")}
          </DialogDescription>
        </DialogHeader>
        <GradePicker value={grade} onChange={setGrade} />
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button size="lg" disabled={!grade || busy} onClick={() => void finish()} className="gap-2">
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
