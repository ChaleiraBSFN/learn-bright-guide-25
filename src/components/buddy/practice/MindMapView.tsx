import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Lightbulb, ListTree, Network } from "lucide-react";
import type { BuddyMaterial } from "@/lib/buddyPractice";
import { tx } from "@/i18n/tx";

type Branch = NonNullable<BuddyMaterial["branches"]>[number];

const COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#F43F5E", "#06B6D4"];
const colorOf = (i: number) => COLORS[i % COLORS.length];

function Points({ b, color }: { b: Branch; color: string }) {
  return (
    <>
      <ul className="space-y-1.5 text-sm">
        {b.points.map((p, j) => (
          <li key={j} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />{p}</li>
        ))}
      </ul>
      {b.example && (
        <p className="flex gap-2 rounded-xl bg-accent/10 px-3 py-2 text-sm"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" />{b.example}</p>
      )}
    </>
  );
}

/**
 * Mapa visual: tema no centro e ramos em volta (telas largas), ligados por curvas coloridas;
 * o ramo aberto ganha destaque e um fluxo animado. No celular vira uma árvore com os pontos
 * abrindo logo abaixo de cada ramo. "Ver tudo" mostra o mapa inteiro em tópicos.
 */
export function MindMapView({ title, branches }: { title?: string; branches: Branch[] }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<number | null>(0);
  const [outline, setOutline] = useState(false);
  const n = branches.length;
  const W = 760;
  const H = n <= 4 ? 380 : 460;
  const cx = W / 2;
  const cy = H / 2;
  const rx = 262;
  const ry = H / 2 - 46;
  const toggle = (i: number) => setOpen(open === i ? null : i);

  const nodes = branches.map((b, i) => {
    const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
    const x = cx + rx * Math.cos(a);
    const y = cy + ry * Math.sin(a);
    return { b, i, x, y, color: colorOf(i) };
  });
  const active = open !== null ? branches[open] : null;

  return (
    <section className="space-y-4">
      <div className="flex justify-end">
        <button type="button" onClick={() => setOutline((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-muted-foreground ring-1 ring-foreground/10 transition hover:text-foreground active:scale-95">
          {outline ? <><Network className="h-3.5 w-3.5" />{tx("Ver mapa")}</> : <><ListTree className="h-3.5 w-3.5" />{tx("Ver tudo em tópicos")}</>}
        </button>
      </div>

      {outline ? (
        <div className="liquid-glass space-y-4 p-5">
          <h4 className="font-display text-lg font-bold">{title}</h4>
          {branches.map((b, i) => (
            <div key={i} className="space-y-2 border-l-4 pl-4" style={{ borderColor: colorOf(i) }}>
              <p className="font-semibold">{i + 1}. {b.title}</p>
              <Points b={b} color={colorOf(i)} />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Telas largas: mapa radial */}
          <div className="liquid-glass relative hidden overflow-hidden p-3 md:block">
            <style>{`@keyframes mm-flow{to{stroke-dashoffset:-28}}@keyframes mm-ring{0%{transform:scale(1);opacity:.55}100%{transform:scale(1.35);opacity:0}}`}</style>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${tx("Mapa visual")}: ${title ?? ""}`}>
              <defs>
                {nodes.map(({ i, x, y, color }) => (
                  <linearGradient key={i} id={`mmg-${i}`} gradientUnits="userSpaceOnUse" x1={cx} y1={cy} x2={x} y2={y}>
                    <stop offset="0%" stopColor="hsl(var(--primary))" />
                    <stop offset="100%" stopColor={color} />
                  </linearGradient>
                ))}
                <radialGradient id="mm-center" cx="50%" cy="35%" r="75%">
                  <stop offset="0%" stopColor="hsl(var(--primary) / 0.45)" />
                  <stop offset="100%" stopColor="hsl(var(--primary) / 0.12)" />
                </radialGradient>
              </defs>

              {nodes.map(({ i, x, y }) => {
                // curva suave: sai do centro e chega no ramo com um leve arco
                const mx = (cx + x) / 2 + (y - cy) * 0.18;
                const my = (cy + y) / 2 - (x - cx) * 0.18;
                const d = `M ${cx} ${cy} Q ${mx} ${my} ${x} ${y}`;
                const on = open === i;
                return (
                  <g key={`l${i}`}>
                    <motion.path d={d} fill="none" stroke={`url(#mmg-${i})`} strokeLinecap="round"
                      strokeOpacity={open === null || on ? 0.95 : 0.25} strokeWidth={on ? 4 : 2.2}
                      initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }}
                      transition={{ duration: 0.6, delay: 0.1 + i * 0.06 }} />
                    {on && !reduce && (
                      <path d={d} fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round"
                        strokeDasharray="4 24" style={{ animation: "mm-flow 0.9s linear infinite" }} />
                    )}
                  </g>
                );
              })}

              {/* centro */}
              <g>
                {!reduce && (
                  <ellipse cx={cx} cy={cy} rx={104} ry={44} fill="none" stroke="hsl(var(--primary))" strokeWidth={2}
                    style={{ transformOrigin: `${cx}px ${cy}px`, animation: "mm-ring 2.4s ease-out infinite" }} />
                )}
                <ellipse cx={cx} cy={cy} rx={104} ry={44} fill="url(#mm-center)" stroke="hsl(var(--primary))" strokeWidth={2.5} />
                <foreignObject x={cx - 96} y={cy - 38} width={192} height={76}>
                  <div className="flex h-full items-center justify-center px-3 text-center font-display text-[15px] font-black leading-tight text-foreground">{title}</div>
                </foreignObject>
              </g>

              {nodes.map(({ b, i, x, y, color }) => {
                const on = open === i;
                return (
                  <motion.g key={`n${i}`}
                    initial={reduce ? false : { opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: on ? 1.06 : 1 }}
                    transition={{ type: "spring", stiffness: 320, damping: 20, delay: reduce ? 0 : 0.25 + i * 0.06 }}
                    style={{ cursor: "pointer", transformOrigin: `${x}px ${y}px`, outline: "none" }}
                    onClick={() => toggle(i)} role="button" tabIndex={0} aria-pressed={on}
                    aria-label={`${i + 1}. ${b.title}`}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(i); } }}
                    className="group">
                    <rect x={x - 96} y={y - 28} width={192} height={56} rx={18}
                      fill={on ? color : "hsl(var(--card))"} fillOpacity={on ? 0.18 : 1}
                      stroke={color} strokeWidth={on ? 3 : 1.6} className="transition-[stroke-width] group-hover:[stroke-width:3] group-focus-visible:[stroke-width:3.5]" />
                    <circle cx={x - 72} cy={y} r={13} fill={color} />
                    <text x={x - 72} y={y + 4.5} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff">{i + 1}</text>
                    <foreignObject x={x - 54} y={y - 26} width={144} height={52}>
                      <div className="flex h-full flex-col justify-center leading-tight">
                        <span className="line-clamp-2 text-[12.5px] font-bold text-foreground">{b.title}</span>
                        <span className="text-[10.5px] font-medium text-muted-foreground">{tx("{n} pontos").replace("{n}", String(b.points.length))}</span>
                      </div>
                    </foreignObject>
                  </motion.g>
                );
              })}
            </svg>
          </div>

          {/* Celular: árvore com os pontos abrindo abaixo de cada ramo */}
          <div className="space-y-2 md:hidden">
            <div className="rounded-2xl border-2 border-primary bg-primary/15 p-3 text-center font-display font-bold">{title}</div>
            <div className="ml-4 space-y-2 border-l-2 border-dashed border-foreground/15 pl-4">
              {nodes.map(({ b, i, color }) => (
                <div key={i} className="relative">
                  <span className="absolute -left-[23px] top-[18px] h-3 w-3 rounded-full ring-4 ring-background" style={{ background: color }} />
                  <button type="button" onClick={() => toggle(i)} aria-expanded={open === i}
                    className="flex w-full items-center gap-3 rounded-2xl border bg-card/60 p-3 text-left text-sm font-semibold transition active:scale-[0.98]"
                    style={{ borderColor: color }}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black text-white" style={{ background: color }}>{i + 1}</span>
                    <span className="flex-1">{b.title}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {open === i && (
                      <motion.div initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22 }} className="overflow-hidden">
                        <div className="space-y-2 px-1 pb-1 pt-3"><Points b={b} color={color} /></div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>

          {/* Telas largas: detalhe do ramo aberto */}
          <AnimatePresence mode="wait">
            {active && open !== null && (
              <motion.article key={open}
                initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                className="liquid-glass hidden space-y-3 border-l-4 p-5 md:block" style={{ borderLeftColor: colorOf(open) }}>
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-full text-sm font-black text-white" style={{ background: colorOf(open) }}>{open + 1}</span>
                  <h4 className="font-display text-lg font-bold">{active.title}</h4>
                </div>
                <Points b={active} color={colorOf(open)} />
                <div className="flex gap-1.5 pt-1">
                  {branches.map((_, k) => (
                    <button key={k} type="button" aria-label={`${tx("Ramo")} ${k + 1}`} onClick={() => setOpen(k)}
                      className={`h-2 rounded-full transition-all ${k === open ? "w-6" : "w-2 opacity-40"}`} style={{ background: colorOf(k) }} />
                  ))}
                </div>
              </motion.article>
            )}
          </AnimatePresence>
        </>
      )}
    </section>
  );
}
