import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tx } from "@/i18n/tx";
import { HOME_TOOLS, type HomeTool } from "@/lib/studyProfile";
import { cn } from "@/lib/utils";

const TOOLS: Record<HomeTool, { emoji: string; label: string; hint: string }> = {
  study: { emoji: "📚", label: "Aprender uma matéria", hint: "Escreva o tema e veja a explicação." },
  exercises: { emoji: "🧠", label: "Fazer exercícios", hint: "Treine e veja a correção." },
  plan: { emoji: "🗓️", label: "Plano de estudos", hint: "Organize a semana antes da prova." },
  exams: { emoji: "📅", label: "Calendário de provas", hint: "Marque as datas e receba lembretes." },
  ask: { emoji: "🤖", label: "Perguntar ao Buddy", hint: "Tire uma dúvida conversando." },
  history: { emoji: "🕘", label: "O que já estudei", hint: "Abra de novo um estudo antigo." },
  trail: { emoji: "🗺️", label: "Trilha de conquistas", hint: "Veja no mapa até onde você chegou." },
  progress: { emoji: "⭐", label: "Meu progresso", hint: "Veja o que você já conquistou." },
};

interface SimpleHomeProps {
  /** simple: até o 5º ano, quatro botões grandes. balanced: 6º ao 9º, campo de tema e oito ferramentas. */
  level: "simple" | "balanced";
  choice: HomeTool | null;
  onChoose: (c: HomeTool) => void;
  onBack: () => void;
  /** Ferramentas desligadas no painel admin não aparecem. */
  isAvailable?: (c: HomeTool) => boolean;
  /** Só no nível balanced: gera o estudo direto pelo campo do topo. */
  onTopic?: (topic: string, video: boolean) => void;
  /** Tela da ferramenta escolhida. */
  children?: ReactNode;
  /** Blocos extras embaixo das ferramentas (progresso do dia, revisão). */
  extra?: ReactNode;
  /** Celular. */
  compact?: boolean;
}

/** Tela inicial guiada: poucas ferramentas à vista e, ao escolher, só aquela aparece. */
export function SimpleHome({ level, choice, onChoose, onBack, isAvailable = () => true, onTopic, children, extra, compact = false }: SimpleHomeProps) {
  const { t } = useTranslation();
  const [topic, setTopic] = useState("");
  const balanced = level === "balanced";

  if (choice && children) {
    const current = TOOLS[choice];
    return (
      <section className="mx-auto max-w-3xl space-y-4">
        <Button variant="ghost" onClick={onBack} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> {tx("Voltar")}
        </Button>
        <h2 className="font-display text-2xl font-bold">{current.emoji} {tx(current.label)}</h2>
        {children}
      </section>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (topic.trim()) onTopic?.(topic.trim(), false);
  };

  return (
    <section
      aria-labelledby="simple-home-title"
      className={cn("mx-auto w-full", balanced ? "max-w-5xl" : "max-w-3xl", compact ? "space-y-4" : "space-y-6 py-4")}
    >
      <h1 id="simple-home-title" className={cn("font-display font-bold", compact ? "text-center text-2xl" : "text-3xl sm:text-4xl")}>
        👋 {tx(balanced ? "O que vamos estudar hoje?" : "Olá! O que vamos aprender hoje?")}
      </h1>

      {balanced && onTopic && (
        <form onSubmit={submit} className="flex flex-wrap gap-2 sm:flex-nowrap">
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            aria-label={t("intro.placeholder")}
            placeholder={t("intro.placeholder")}
            className="h-12 basis-full rounded-full bg-card px-5 text-base sm:basis-auto"
          />
          <Button type="button" variant="outline" disabled={!topic.trim()} onClick={() => onTopic(topic.trim(), true)} className="h-12 shrink-0 gap-2 rounded-full px-5">
            <PlayCircle className="h-5 w-5" /> {tx("Videoaula")}
          </Button>
          <Button type="submit" disabled={!topic.trim()} className="h-12 shrink-0 gap-2 rounded-full px-6">
            {t("intro.button")} <ArrowRight className="h-4 w-4" />
          </Button>
        </form>
      )}

      <div className={cn("grid gap-3", balanced ? "grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2")}>
        {HOME_TOOLS[level].filter(isAvailable).map((id) => {
          const tool = TOOLS[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChoose(id)}
              className={cn(
                "flex items-center rounded-3xl border-2 border-border bg-card text-left transition-colors hover:border-primary active:scale-[0.96]",
                balanced
                  ? compact ? "min-h-16 gap-2.5 rounded-2xl p-3" : "min-h-20 gap-3 rounded-2xl p-4"
                  : compact ? "min-h-20 gap-4 p-4" : "min-h-28 gap-4 p-5",
              )}
            >
              <span className={balanced ? "text-2xl" : compact ? "text-3xl" : "text-4xl"} aria-hidden="true">{tool.emoji}</span>
              <span className="min-w-0 space-y-0.5">
                <span className={cn("block font-bold", balanced ? compact ? "text-sm leading-tight" : "text-base" : "text-lg")}>{tx(tool.label)}</span>
                {!(balanced && compact) && <span className="block text-sm text-muted-foreground">{tx(tool.hint)}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {extra}
    </section>
  );
}
