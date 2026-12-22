import type { Calc } from "@/lib/boardLesson";
import { cn } from "@/lib/utils";
import { tx } from "@/i18n/tx";
import { MathText } from "./MathText";

/** Passos da conta: frase curta e, embaixo, a conta grande. `shown` limita quantos aparecem (vídeo). */
export function CalcSteps({ calc, shown = calc.steps.length, solved = true, animate = false, className }: { calc: Calc; shown?: number; solved?: boolean; animate?: boolean; className?: string }) {
  return (
    <div className={className}>
      {calc.question && <p className="mb-6 text-pretty text-base leading-7 text-board-chalk/90">{calc.question}</p>}
      <ol className="space-y-6">
        {calc.steps.slice(0, shown).map((step, i) => (
          <li key={i} className={cn("flex gap-3 sm:gap-4", animate && i === shown - 1 && !solved && "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500")}>
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-board-chalk text-sm font-bold text-board-surface">{i + 1}</span>
            <div className="min-w-0 flex-1">
              {step.note && <p className="text-sm leading-6 text-board-chalk/70 sm:text-base">{step.note}</p>}
              <div className="overflow-x-auto py-1.5"><MathText value={step.math} focus={step.focus} className="text-2xl text-board-chalk sm:text-[1.75rem]" /></div>
            </div>
          </li>
        ))}
      </ol>
      {solved && calc.solution && (
        <div className={cn("mt-7 rounded-2xl border border-board-accent/50 bg-board-accent/10 px-4 py-4 sm:px-6", animate && "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:duration-500")}>
          <p className="text-sm font-semibold text-board-accent">{tx("Solução")}</p>
          <div className="overflow-x-auto py-1.5"><MathText value={calc.solution.math} className="text-2xl font-semibold text-board-chalk sm:text-3xl" /></div>
          {calc.solution.note && <p className="text-sm leading-6 text-board-chalk/70">{calc.solution.note}</p>}
        </div>
      )}
    </div>
  );
}
