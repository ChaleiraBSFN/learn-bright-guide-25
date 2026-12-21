import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Flag, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { tx } from "@/i18n/tx";
import { FEEDBACK_CATEGORIES, MAX_FEEDBACK_MESSAGE, type FeedbackCategory, type FeedbackTool } from "@/lib/contentFeedback";

interface Props {
  tool: FeedbackTool;
  topic: string;
}

const QUESTION: Record<FeedbackTool, string> = {
  study: "Essa explicação ajudou você?",
  exercises: "Esses exercícios ajudaram você?",
  plan: "Esse plano de estudos ajudou você?",
};

const CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  wrong: "Informação errada",
  confusing: "Explicação confusa",
  incomplete: "Faltou alguma coisa",
  other: "Outro problema",
};

// A tabela é nova e ainda não está nos tipos gerados do Supabase.
const feedbackTable = () => (supabase as unknown as { from: (t: string) => { insert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }> } }).from("content_feedback");

/**
 * Fim de cada conteúdo gerado: aviso de que é IA, "isso ajudou?" e "Encontrou um erro?".
 * Só quem tem conta envia (evita avisos falsos); o servidor limita a quantidade por dia.
 */
export function ContentFeedback({ tool, topic }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [vote, setVote] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategory>("wrong");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [reported, setReported] = useState(false);

  const askLogin = () =>
    toast({
      title: tx("Entre na sua conta para enviar"),
      description: tx("Assim o Buddy sabe que o aviso é de um aluno de verdade."),
    });

  const send = async (row: Record<string, unknown>) => {
    const { error } = await feedbackTable().insert({ tool, topic: topic.slice(0, 200), ...row });
    if (error) {
      const limit = error.message.includes("feedback_limit");
      toast({
        title: limit ? tx("Você já enviou muitos avisos hoje") : tx("Não deu para enviar agora"),
        description: limit ? tx("Tente de novo amanhã.") : tx("Confira sua conexão e tente de novo."),
        variant: "destructive",
      });
      return false;
    }
    return true;
  };

  const rate = async (helpful: boolean) => {
    if (!user) return askLogin();
    if (vote !== null) return;
    setVote(helpful);
    const ok = await send({ kind: "rating", helpful });
    if (!ok) setVote(null);
  };

  const openReport = (preset: FeedbackCategory = "wrong") => {
    if (!user) return askLogin();
    setCategory(preset);
    setOpen(true);
  };

  const submitReport = async () => {
    setSending(true);
    const ok = await send({ kind: "report", category, message: message.trim().slice(0, MAX_FEEDBACK_MESSAGE) });
    setSending(false);
    if (!ok) return;
    setOpen(false);
    setMessage("");
    setReported(true);
    toast({ title: tx("Aviso enviado. Obrigado!"), description: tx("A equipe da Learn Buddy vai conferir esse conteúdo.") });
  };

  return (
    <section aria-label={tx("Avaliar este conteúdo")} className="mt-8 rounded-2xl border border-border/60 bg-card/60 p-4 sm:p-5">
      <p className="text-xs text-muted-foreground">
        {tx("Conteúdo gerado por inteligência artificial. Ele pode ter erros: confira em fontes confiáveis o que for importante.")}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="mr-1 text-sm font-semibold">{tx(QUESTION[tool])}</p>
        {vote === null ? (
          <>
            <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => void rate(true)}>
              <ThumbsUp className="h-4 w-4" />{tx("Sim")}
            </Button>
            <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={() => void rate(false)}>
              <ThumbsDown className="h-4 w-4" />{tx("Não")}
            </Button>
          </>
        ) : (
          <p className="text-sm text-muted-foreground" role="status">
            {vote ? tx("Que bom! Obrigado por avisar.") : tx("Obrigado! Isso ajuda o Buddy a melhorar.")}
            {!vote && !reported && (
              <button type="button" className="ml-1 font-semibold text-primary underline-offset-2 hover:underline" onClick={() => openReport("confusing")}>
                {tx("Contar o que faltou")}
              </button>
            )}
          </p>
        )}
      </div>

      <div className="mt-3 border-t border-border/50 pt-3">
        {reported ? (
          <p className="text-sm text-muted-foreground" role="status">{tx("Aviso enviado. Obrigado!")}</p>
        ) : (
          <button type="button" onClick={() => openReport()} className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
            <Flag className="h-4 w-4 text-destructive" />{tx("Encontrou um erro? Avise o Buddy!")}
          </button>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{tx("Encontrou um erro? Avise o Buddy!")}</DialogTitle>
            <DialogDescription>{tx("Seu aviso vai para a equipe da Learn Buddy junto com o tema estudado.")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tx("Tipo de problema")}>
              {FEEDBACK_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={category === c}
                  onClick={() => setCategory(c)}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition-colors ${category === c ? "bg-primary text-primary-foreground ring-primary" : "ring-border hover:bg-muted"}`}
                >
                  {tx(CATEGORY_LABEL[c])}
                </button>
              ))}
            </div>
            <div>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value.slice(0, MAX_FEEDBACK_MESSAGE))}
                placeholder={tx("O que está errado? (opcional)")}
                rows={4}
                aria-label={tx("O que está errado? (opcional)")}
              />
              <p className="mt-1 text-right text-xs text-muted-foreground">{message.length}/{MAX_FEEDBACK_MESSAGE}</p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setOpen(false)}>{tx("Cancelar")}</Button>
            <Button onClick={() => void submitReport()} disabled={sending} className="gap-2">
              {sending && <Loader2 className="h-4 w-4 animate-spin" />}{tx("Enviar aviso")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!user && (
        <p className="mt-3 text-xs text-muted-foreground">
          <button type="button" className="font-semibold text-primary hover:underline" onClick={() => navigate("/auth")}>{tx("Entre")}</button>{" "}
          {tx("para avaliar ou avisar sobre erros.")}
        </p>
      )}
    </section>
  );
}
