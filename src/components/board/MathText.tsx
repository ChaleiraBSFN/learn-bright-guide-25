import { Fragment, useMemo, type ReactNode } from "react";
import { parseMath, type MathNode } from "@/lib/mathText";
import { cn } from "@/lib/utils";

const SPACED = /^[=≈≤≥≠→+−×·±<>÷]$/;

function render(list: MathNode[]): ReactNode {
  return list.map((n, i) => {
    switch (n.t) {
      case "sp": return <Fragment key={i}> </Fragment>;
      case "num": return <span key={i}>{n.v}</span>;
      case "var": return <i key={i} className="px-[0.03em]">{n.v}</i>;
      case "word": return <span key={i} className="px-[0.08em]">{n.v}</span>;
      case "op": return <span key={i} className={SPACED.test(n.v) ? "mx-[0.12em]" : undefined}>{n.v}</span>;
      case "sup": return <sup key={i} className="relative -top-[0.45em] ml-[0.06em] align-baseline text-[0.68em] leading-none">{n.v}</sup>;
      case "sub": return <sub key={i} className="relative top-[0.25em] mr-[0.06em] align-baseline text-[0.68em] leading-none">{n.v}</sub>;
      case "group": return <span key={i} className="whitespace-nowrap">({render(n.c)})</span>;
      case "mark": return <mark key={i} className="rounded-md bg-board-accent/20 px-[0.18em] py-[0.04em] text-board-accent">{render(n.c)}</mark>;
      case "sqrt": return (
        <span key={i} className="inline-flex items-stretch whitespace-nowrap align-middle">
          <svg viewBox="0 0 12 24" preserveAspectRatio="none" className="w-[0.55em] shrink-0 self-stretch" aria-hidden="true"><path d="M0.5 14 L3.5 12.5 L7 22.5 L12 1" fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
          <span className="border-t-[1.5px] border-current px-[0.12em] pt-[0.05em]">{render(n.c)}</span>
        </span>
      );
      case "frac": return (
        <span key={i} className="mx-[0.15em] inline-flex flex-col items-center whitespace-nowrap align-middle text-[0.88em] leading-tight">
          <span className="px-[0.3em] pb-[0.08em]">{render(n.n)}</span>
          <span className="w-full border-t-[1.5px] border-current px-[0.3em] pt-[0.08em] text-center">{render(n.d)}</span>
        </span>
      );
    }
  });
}

/** Conta desenhada como no caderno. O leitor de tela recebe o texto original. */
export function MathText({ value, focus, className }: { value: string; focus?: string; className?: string }) {
  const nodes = useMemo(() => parseMath(value, focus), [value, focus]);
  return (
    <span className={cn("math-text", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{render(nodes)}</span>
    </span>
  );
}
