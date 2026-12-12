import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Map, Loader2 } from "lucide-react";

interface AIImage {
  tipo: "ai";
  label?: string;
  url: string;
  descricao: string;
}

type Ramo = { nome: string; icone: string; cor: string; subitens: string[] };

interface MindMapSectionProps {
  data: {
    titulo: string;
    temaCentral: string;
    ramos: Ramo[];
  };
  aiImages?: AIImage[];
  imagesLoading?: boolean;
}

/** Uma cor por ramo, fácil de distinguir no claro e no escuro. */
const PALETTE = ["#3B82F6", "#10B981", "#F59E0B", "#8B5CF6", "#F43F5E", "#06B6D4", "#84CC16", "#EC4899"];
const NAMED: Record<string, string> = { blue: "#3B82F6", green: "#10B981", amber: "#F59E0B", purple: "#8B5CF6", rose: "#F43F5E", cyan: "#06B6D4" };

function branchColors(ramos: Ramo[]) {
  const fromAi = ramos.map((r) => NAMED[r.cor?.toLowerCase?.() ?? ""]);
  // A IA costuma repetir a mesma cor: só usa as dela quando todas são diferentes.
  const distinct = fromAi.every(Boolean) && new Set(fromAi).size === ramos.length;
  return ramos.map((_, i) => (distinct ? fromAi[i] : PALETTE[i % PALETTE.length]));
}

function useWide(query = "(min-width: 1024px)") {
  const [wide, setWide] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return wide;
}

function BranchCard({ ramo, color, align = "left" }: { ramo: Ramo; color: string; align?: "left" | "right" }) {
  return (
    <div
      className="relative rounded-2xl p-4 ring-1"
      style={{ background: `linear-gradient(160deg, ${color}1f, ${color}0a)`, boxShadow: `inset 0 0 0 1px ${color}55` }}
    >
      <div className={`flex items-center gap-2.5 ${align === "right" ? "lg:flex-row-reverse lg:text-right" : ""}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg" style={{ background: `${color}26` }} aria-hidden="true">
          {ramo.icone}
        </span>
        <h4 className="font-display text-base font-bold leading-tight" style={{ color }}>{ramo.nome}</h4>
      </div>
      <ul className="mt-3 space-y-1.5 border-l-2 pl-3.5" style={{ borderColor: `${color}66` }}>
        {ramo.subitens.map((s, i) => (
          <li key={i} className="relative text-sm leading-snug text-foreground/90">
            <span className="absolute -left-[15px] top-[0.6em] h-0.5 w-2.5 rounded-full" style={{ background: `${color}99` }} aria-hidden="true" />
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Telas largas: tema no centro, ramos dos dois lados ligados por curvas coloridas. */
function RadialMap({ center, ramos, colors }: { center: string; ramos: Ramo[]; colors: string[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const branchRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [paths, setPaths] = useState<Array<{ d: string; color: string; x: number; y: number }>>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const half = Math.ceil(ramos.length / 2);
  const left = ramos.slice(0, half).map((r, i) => ({ r, i }));
  const right = ramos.slice(half).map((r, k) => ({ r, i: half + k }));

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const draw = () => {
      const box = wrap.getBoundingClientRect();
      const c = centerRef.current?.getBoundingClientRect();
      if (!c) return;
      const next: typeof paths = [];
      branchRefs.current.forEach((el, i) => {
        if (!el) return;
        const b = el.getBoundingClientRect();
        const isLeft = i < half;
        const sx = (isLeft ? c.left : c.right) - box.left;
        const sy = c.top + c.height / 2 - box.top;
        const ex = (isLeft ? b.right : b.left) - box.left;
        const ey = b.top + Math.min(26, b.height / 2) - box.top;
        const mx = (sx + ex) / 2;
        next.push({ d: `M${sx},${sy} C${mx},${sy} ${mx},${ey} ${ex},${ey}`, color: colors[i], x: ex, y: ey });
      });
      setSize({ w: box.width, h: box.height });
      setPaths(next);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [ramos, colors, half]);

  return (
    <div ref={wrapRef} className="relative grid grid-cols-[minmax(0,1fr)_minmax(150px,210px)_minmax(0,1fr)] items-center gap-x-14">
      <svg className="pointer-events-none absolute inset-0" width={size.w} height={size.h} aria-hidden="true">
        {paths.map((p, i) => (
          <g key={i}>
            <path d={p.d} fill="none" stroke={p.color} strokeOpacity={0.75} strokeWidth={2.5} strokeLinecap="round" />
            <circle cx={p.x} cy={p.y} r={4.5} fill={p.color} />
          </g>
        ))}
      </svg>
      <div className="flex flex-col gap-4">
        {left.map(({ r, i }) => (
          <div key={i} ref={(el) => { branchRefs.current[i] = el; }}><BranchCard ramo={r} color={colors[i]} align="right" /></div>
        ))}
      </div>
      <div ref={centerRef} className="relative z-10 rounded-3xl bg-gradient-to-br from-primary to-secondary px-5 py-5 text-center font-display text-lg font-black leading-tight text-primary-foreground shadow-[0_18px_40px_-18px_hsl(var(--primary))] ring-4 ring-primary/20">
        {center}
      </div>
      <div className="flex flex-col gap-4">
        {right.map(({ r, i }) => (
          <div key={i} ref={(el) => { branchRefs.current[i] = el; }}><BranchCard ramo={r} color={colors[i]} /></div>
        ))}
      </div>
    </div>
  );
}

/** Celular e tablet: árvore vertical, com cada ramo saindo do tronco. */
function TreeMap({ center, ramos, colors }: { center: string; ramos: Ramo[]; colors: string[] }) {
  return (
    <div>
      <div className="w-fit max-w-full rounded-2xl bg-gradient-to-br from-primary to-secondary px-5 py-3 text-center font-display text-base font-black text-primary-foreground shadow-lg ring-4 ring-primary/20">
        {center}
      </div>
      <div className="relative ml-4 mt-0 border-l-2 border-foreground/15 pb-1 pl-6 pt-5">
        <div className="space-y-4">
          {ramos.map((r, i) => (
            <div key={i} className="relative">
              <span className="absolute -left-6 top-[22px] h-0.5 w-6" style={{ background: colors[i] }} aria-hidden="true" />
              <span className="absolute -left-[31px] top-[17px] h-3 w-3 rounded-full ring-4 ring-background" style={{ background: colors[i] }} aria-hidden="true" />
              <BranchCard ramo={r} color={colors[i]} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function MindMapSection({ data, aiImages, imagesLoading }: MindMapSectionProps) {
  const mindmapCenterImage = aiImages?.find(img => img.label === "mindmap-center");
  const mindmapBranchImage = aiImages?.find(img => img.label === "mindmap-branch");
  const wide = useWide();
  const ramos = (data.ramos || []).filter((r) => r && r.nome);
  const colors = branchColors(ramos);

  return (
    <section className="section-card bg-card border border-border fade-in" style={{ animationDelay: '0.6s' }}>
      <div className="absolute left-0 top-0 h-full w-1.5 rounded-l-2xl bg-section-mindmap" />
      <div className="space-y-4 md:space-y-6">
        <div className="flex items-start gap-3 md:gap-4">
          <div className="flex h-10 w-10 md:h-12 md:w-12 shrink-0 items-center justify-center rounded-xl bg-section-mindmap/10">
            <Map className="h-5 w-5 md:h-6 md:w-6 text-section-mindmap" />
          </div>
          <h3 className="font-display text-lg md:text-xl font-bold text-foreground pt-1 md:pt-2">
            6. {data.titulo}
          </h3>
        </div>

        <div className="ml-0 md:ml-16">
          {mindmapCenterImage && (
            <div className="mx-auto mb-5 h-28 w-28 overflow-hidden rounded-full border-4 border-primary shadow-xl md:h-36 md:w-36">
              <img src={mindmapCenterImage.url} alt={mindmapCenterImage.descricao} className="h-full w-full object-cover" loading="lazy" />
            </div>
          )}
          {imagesLoading && !mindmapCenterImage && (
            <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center rounded-full border-4 border-primary/30 bg-muted/50 md:h-36 md:w-36">
              <Loader2 className="h-8 w-8 animate-spin text-primary/50" />
            </div>
          )}

          {wide && ramos.length > 1
            ? <RadialMap center={data.temaCentral} ramos={ramos} colors={colors} />
            : <TreeMap center={data.temaCentral} ramos={ramos} colors={colors} />}

          {/* Mind Map Images Row */}
          {(mindmapBranchImage || imagesLoading) && (
            <div className="mt-6">
              {imagesLoading && !mindmapBranchImage && (
                <div className="rounded-xl border border-border bg-muted/30 p-6 flex items-center justify-center min-h-[160px]">
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="h-6 w-6 animate-spin text-section-mindmap/60" />
                    <span className="text-xs text-muted-foreground">Gerando diagrama...</span>
                  </div>
                </div>
              )}
              {mindmapBranchImage && (
                <div className="rounded-xl overflow-hidden border-2 border-section-mindmap/30 bg-card hover:shadow-lg transition-all">
                  <div className="aspect-[16/10] relative bg-muted">
                    <img
                      src={mindmapBranchImage.url}
                      alt={mindmapBranchImage.descricao}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-3 flex items-center gap-2">
                    <Map className="h-4 w-4 text-section-mindmap shrink-0" />
                    <p className="text-xs text-muted-foreground line-clamp-1">{mindmapBranchImage.descricao}</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
