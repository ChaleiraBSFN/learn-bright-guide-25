import { useState } from "react";
import { fmt, type ExplorerModel } from "@/lib/explorers";
import { tx } from "@/i18n/tx";
import { ExplorerFigure } from "./ExplorerFigure";
import { MathText } from "./MathText";

/** "Explore você mesmo": o aluno move os controles e o desenho e as contas acompanham na hora. */
export function Explorer({ model, initial }: { model: ExplorerModel; initial: Record<string, number> }) {
  const [values, setValues] = useState(initial);
  const results = model.results(values);
  return (
    <div className="grid items-center gap-6 md:grid-cols-2">
      <div className="rounded-2xl bg-board-chalk/5 p-3"><ExplorerFigure id={model.id} values={values} label={`${tx(model.title)}. ${results.map((r) => tx(r)).join("; ")}`} /></div>
      <div className="min-w-0 space-y-5">
        <div>
          <p className="font-display text-lg font-bold text-board-chalk">{tx(model.title)}</p>
          <p className="text-sm leading-6 text-board-chalk/70">{tx(model.hint)}</p>
          <div className="mt-2 overflow-x-auto"><MathText value={tx(model.formula)} className="text-xl text-board-soft" /></div>
        </div>
        {model.params.map((p) => (
          <label key={p.key} className="block">
            <span className="flex justify-between text-sm font-semibold text-board-chalk"><span>{tx(p.label)}</span><span className="tabular-nums text-board-accent">{fmt(values[p.key])}{p.unit ? ` ${p.unit}` : ""}</span></span>
            <input type="range" min={p.min} max={p.max} step={p.step} value={values[p.key]} onChange={(e) => setValues((v) => ({ ...v, [p.key]: Number(e.target.value) }))} className="board-range mt-1 h-11 w-full cursor-pointer" />
          </label>
        ))}
        <div className="flex flex-wrap gap-2" aria-live="polite">
          {results.map((r) => <span key={r} className="max-w-full overflow-x-auto rounded-xl border border-board-chalk/15 bg-board-chalk/5 px-3 py-1.5"><MathText value={tx(r)} className="text-lg text-board-chalk" /></span>)}
        </div>
      </div>
    </div>
  );
}
