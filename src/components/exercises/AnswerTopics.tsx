import { tx } from "@/i18n/tx";
import { prettyMath } from "@/lib/prettyMath";

/** Quebra a resposta em tópicos: usa as linhas "- ..." quando existem, senão as frases. */
export function toTopics(text: string): string[] {
  const byLine = text.split(/\n+/).map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean);
  if (byLine.length > 1) return byLine;
  return text.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])/).map((s) => s.trim()).filter(Boolean);
}

/** Resposta breve em destaque (quando houver) e a completa em tópicos, sem bloco corrido. */
export function AnswerTopics({ breve, text, className = "" }: { breve?: string; text: string; className?: string }) {
  const items = toTopics(prettyMath(text || ""));
  return (
    <div className={`space-y-2 ${className}`}>
      {breve && (
        <p className="rounded-lg bg-secondary/10 px-3 py-2 text-sm font-semibold text-foreground ring-1 ring-secondary/30">
          <span className="mr-1.5 text-secondary">{tx("Resposta breve")}:</span>{prettyMath(breve)}
        </p>
      )}
      {items.length > 0 && (
        <ul className="space-y-1.5 text-sm leading-relaxed text-foreground/90">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2"><span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{it}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Explicação: com mais de 2 frases vira tópicos; curta fica num parágrafo. Contas sempre legíveis. */
export function SmartText({ text, className = "" }: { text?: string; className?: string }) {
  if (!text) return null;
  const clean = prettyMath(text);
  const items = toTopics(clean);
  if (items.length <= 2) return <p className={className}>{clean}</p>;
  return (
    <ul className={`space-y-1 ${className}`}>
      {items.map((it, i) => (
        <li key={i} className="flex gap-2"><span className="mt-[0.5rem] h-1 w-1 shrink-0 rounded-full bg-current opacity-70" />{it}</li>
      ))}
    </ul>
  );
}
