import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tx } from "@/i18n/tx";
import { cn } from "@/lib/utils";
import { StudyProfileChip } from "./StudyProfileChip";

export type SimpleChoice = "study" | "exercises" | "ask" | "progress";

const OPTIONS: { id: SimpleChoice; emoji: string; label: string; hint: string }[] = [
  { id: "study", emoji: "📚", label: "Aprender uma matéria", hint: "Escreva o tema e veja a explicação." },
  { id: "exercises", emoji: "🧠", label: "Fazer exercícios", hint: "Treine e veja a correção." },
  { id: "ask", emoji: "🤖", label: "Perguntar ao Buddy", hint: "Tire uma dúvida conversando." },
  { id: "progress", emoji: "⭐", label: "Meu progresso", hint: "Veja o que você já conquistou." },
];

/** Tela inicial simples: quatro botões grandes e, ao escolher, só aquela ferramenta. */
export function SimpleHome({ choice, onChoose, onBack, children, compact = false }: {
  choice: SimpleChoice | null;
  onChoose: (c: SimpleChoice) => void;
  onBack: () => void;
  children?: ReactNode;
  compact?: boolean;
}) {
  if (choice && children) {
    const current = OPTIONS.find((o) => o.id === choice);
    return (
      <section className="mx-auto max-w-3xl space-y-4">
        <Button variant="ghost" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> {tx("Voltar")}
        </Button>
        {current && <h2 className="font-display text-2xl font-bold">{current.emoji} {tx(current.label)}</h2>}
        {children}
      </section>
    );
  }
  return (
    <section aria-labelledby="simple-home-title" className={cn("mx-auto w-full max-w-3xl", compact ? "space-y-4" : "space-y-6 py-4")}>
      <div className={cn("space-y-3", compact && "text-center")}>
        <h1 id="simple-home-title" className={cn("font-display font-bold", compact ? "text-2xl" : "text-3xl sm:text-4xl")}>
          👋 {tx("Olá! O que vamos aprender hoje?")}
        </h1>
        <StudyProfileChip />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChoose(o.id)}
            className={cn(
              "flex items-center gap-4 rounded-3xl border-2 border-border bg-card text-left transition-colors hover:border-primary active:scale-[0.96]",
              compact ? "min-h-20 p-4" : "min-h-28 p-5",
            )}
          >
            <span className={compact ? "text-3xl" : "text-4xl"} aria-hidden="true">{o.emoji}</span>
            <span className="space-y-0.5">
              <span className="block text-lg font-bold">{tx(o.label)}</span>
              <span className="block text-sm text-muted-foreground">{tx(o.hint)}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
