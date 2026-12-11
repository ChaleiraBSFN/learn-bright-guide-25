import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Lightbulb } from "lucide-react";
import type { BuddyMaterial } from "@/lib/buddyPractice";

type Branch = NonNullable<BuddyMaterial["branches"]>[number];

const COLORS = [
  "var(--primary)", "var(--secondary)", "var(--accent)", "262 83% 62%", "199 89% 52%", "330 80% 60%", "160 84% 45%", "25 95% 58%",
];

/**
 * Mapa visual de verdade: tema no centro e ramos ligados por curvas (telas largas).
 * Clique num ramo para abrir pontos e exemplo. No celular vira uma árvore vertical.
 */
export function MindMapView({ title, branches }: { title?: string; branches: Branch[] }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<number | null>(0);
  const n = branches.length;
  const W = 760;
  const H = Math.max(360, 70 * Math.ceil(n / 2) + 120);
  const cx = W / 2;
  const cy = H / 2;

  // Ramos alternam esquerda/direita, distribuídos na vertical
  const nodes = branches.map((b, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const row = Math.floor(i / 2);
    const rows = Math.ceil(n / 2);
    const y = rows === 1 ? cy : 60 + (row * (H - 120)) / (rows - 1);
    const x = cx + side * 250;
    return { b, i, x, y, side, color: `hsl(${COLORS[i % COLORS.length]})` };
  });

  const active = open !== null ? branches[open] : null;

  return (
    <section className="space-y-4">
      {/* Telas largas: mapa radial */}
      <div className="liquid-glass hidden overflow-hidden p-3 md:block">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Mapa visual: ${title ?? ""}`}>
          {nodes.map(({ i, x, y, side, color }) => {
            const sx = cx + side * 90;
            const path = `M ${sx} ${cy} C ${sx + side * 80} ${cy}, ${x - side * 120} ${y}, ${x - side * 95} ${y}`;
            return (
              <motion.path
                key={`l${i}`}
                d={path}
                fill="none"
                stroke={color}
                strokeOpacity={open === null || open === i ? 0.9 : 0.25}
                strokeWidth={open === i ? 3.5 : 2}
                initial={reduce ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: 0.1 + i * 0.07 }}
              />
            );
          })}
          <g>
            <rect x={cx - 95} y={cy - 34} width={190} height={68} rx={22} fill="hsl(var(--primary) / 0.18)" stroke="hsl(var(--primary))" strokeWidth={2} />
            <foreignObject x={cx - 90} y={cy - 30} width={180} height={60}>
              <div className="flex h-full items-center justify-center px-2 text-center font-display text-sm font-bold leading-tight text-foreground">{title}</div>
            </foreignObject>
          </g>
          {nodes.map(({ b, i, x, y, color }) => (
            <motion.g
              key={`n${i}`}
              initial={reduce ? false : { opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 + i * 0.07 }}
              style={{ cursor: "pointer", transformOrigin: `${x}px ${y}px` }}
              onClick={() => setOpen(open === i ? null : i)}
              role="button"
              tabIndex={0}
              aria-pressed={open === i}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(open === i ? null : i); } }}
            >
              <rect
                x={x - 95} y={y - 24} width={190} height={48} rx={16}
                fill="hsl(var(--card))"
                stroke={color}
                strokeWidth={open === i ? 3 : 1.5}
              />
              <foreignObject x={x - 90} y={y - 22} width={180} height={44}>
                <div className="flex h-full items-center justify-center px-2 text-center text-xs font-semibold leading-tight text-foreground">{b.title}</div>
              </foreignObject>
            </motion.g>
          ))}
        </svg>
      </div>

      {/* Celular: árvore vertical */}
      <div className="space-y-2 md:hidden">
        <div className="rounded-2xl border-2 border-primary bg-primary/15 p-3 text-center font-display font-bold">{title}</div>
        <div className="ml-4 space-y-2 border-l-2 border-dashed border-foreground/15 pl-4">
          {nodes.map(({ b, i, color }) => (
            <button
              key={i}
              type="button"
              onClick={() => setOpen(open === i ? null : i)}
              className="relative w-full rounded-2xl border bg-card/60 p-3 text-left text-sm font-semibold"
              style={{ borderColor: color }}
              aria-expanded={open === i}
            >
              <span className="absolute -left-[22px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full" style={{ background: color }} />
              {b.title}
            </button>
          ))}
        </div>
      </div>

      {/* Detalhe do ramo aberto */}
      <AnimatePresence mode="wait">
        {active && open !== null && (
          <motion.article
            key={open}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="liquid-glass space-y-3 border-l-4 p-5"
            style={{ borderLeftColor: `hsl(${COLORS[open % COLORS.length]})` }}
          >
            <h4 className="font-display text-lg font-bold">{active.title}</h4>
            <ul className="space-y-1.5 text-sm">
              {active.points.map((p, j) => (
                <li key={j} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: `hsl(${COLORS[open % COLORS.length]})` }} />{p}</li>
              ))}
            </ul>
            {active.example && (
              <p className="flex gap-2 rounded-xl bg-accent/10 px-3 py-2 text-sm"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{active.example}</p>
            )}
            <div className="flex gap-1.5 pt-1">
              {branches.map((_, k) => (
                <button key={k} type="button" aria-label={`Ramo ${k + 1}`} onClick={() => setOpen(k)}
                  className={`h-2 rounded-full transition-all ${k === open ? "w-6" : "w-2 opacity-40"}`}
                  style={{ background: `hsl(${COLORS[k % COLORS.length]})` }} />
              ))}
            </div>
          </motion.article>
        )}
      </AnimatePresence>
    </section>
  );
}
