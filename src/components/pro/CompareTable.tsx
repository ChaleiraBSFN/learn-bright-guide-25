import { Check, Crown, Minus } from "lucide-react";
import { tx } from "@/i18n/tx";

/** Tabela Free × Pro, usada na página Pro e na seção de planos do início (só exibição, não libera nada). */
export const COMPARE: Array<{ label: string; free: boolean | string; pro: boolean | string }> = [
  { label: "Estudos, exercícios e roteiros com IA", free: true, pro: true },
  { label: "Rotina de estudo com cronômetro", free: true, pro: true },
  { label: "Velocidade de geração", free: "Padrão", pro: "Prioritária" },
  { label: "Créditos", free: "Diários", pro: "Diários + 30/mês" },
  { label: "Anúncios", free: "Com anúncios", pro: "Sem anúncios" },
  { label: "Flashcards, quiz e mapas visuais", free: false, pro: true },
  { label: "Revisão de 7 dias e biblioteca", free: false, pro: true },
  { label: "Download dos materiais", free: false, pro: true },
  { label: "Desafios exclusivos na trilha", free: false, pro: true },
  { label: "Correção detalhada na rotina", free: false, pro: true },
  { label: "Sessões de 60/90 min e pergunta a cada 1–2 min", free: false, pro: true },
  { label: "Desafio relâmpago com tema livre", free: false, pro: true },
  { label: "Temas na revisão inteligente", free: "Até 2", pro: "Todos" },
  { label: "Estudo em PDF", free: false, pro: true },
  { label: "Buddys para colecionar", free: "25", pro: "32 + mais raros" },
  { label: "Missões diárias, modo prova e escudo de sequência", free: true, pro: true },
];

export const Cell = ({ value, pro = false, className = "" }: { value: boolean | string; pro?: boolean; className?: string }) => (
  <span className={`flex justify-center text-center text-xs font-semibold sm:text-sm ${className}`}>
    {value === true ? (
      <Check className={`h-5 w-5 ${pro ? "text-accent" : "text-secondary"}`} aria-label={tx("Incluído")} />
    ) : value === false ? (
      <Minus className="h-5 w-5 text-muted-foreground/50" aria-label={tx("Não incluído")} />
    ) : (
      <span className={pro ? "text-accent" : "text-muted-foreground"}>{value}</span>
    )}
  </span>
);

export function CompareTable({ rows = COMPARE }: { rows?: typeof COMPARE }) {
  return (
    <div className="liquid-glass overflow-hidden">
      <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-b border-foreground/10 px-4 py-4 text-sm font-bold sm:gap-x-8 sm:px-6">
        <span />
        <span className="w-20 text-center text-muted-foreground sm:w-28">{tx("Free")}</span>
        <span className="w-24 text-center text-accent sm:w-32"><Crown className="mr-1 inline h-4 w-4" />Pro</span>
      </div>
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-b border-foreground/5 px-4 py-3 text-sm last:border-0 sm:gap-x-8 sm:px-6">
          <span>{tx(row.label)}</span>
          <Cell value={tx(row.free)} className="w-20 sm:w-28" />
          <Cell value={tx(row.pro)} pro className="w-24 sm:w-32" />
        </div>
      ))}
    </div>
  );
}