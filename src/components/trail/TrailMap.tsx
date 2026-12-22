import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Flag, Lock, MapPin, type LucideIcon } from "lucide-react";
import { TrailScenery } from "@/components/trail/TrailScenery";
import { layoutTrail } from "@/lib/trailMap";
import { tx } from "@/i18n/tx";
import { cn } from "@/lib/utils";

export interface TrailMapStop { id: number; title: string; reward: number; icon: LucideIcon; done: boolean; locked: boolean }
export interface TrailMapRegion { key: string; title: string; stops: TrailMapStop[] }

interface TrailMapProps {
  regions: TrailMapRegion[];
  /** Próxima conquista: recebe o marcador "Você está aqui". */
  currentId: number | null;
  selectedId: number | null;
  onSelect: (id: number) => void;
  premium: boolean;
}

/** Mapa da trilha: um caminho contínuo que atravessa as regiões, com uma parada por conquista. */
export function TrailMap({ regions, currentId, selectedId, onSelect, premium }: TrailMapProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const centered = useRef(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setWidth(Math.round(box.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const sizes = regions.map((r) => r.stops.length).join(",");
  const map = useMemo(() => layoutTrail(sizes ? sizes.split(",").map(Number) : [], width || 640), [sizes, width]);
  const stops = regions.flatMap((r) => r.stops);

  // No computador o mapa rola sozinho dentro do painel: abre já na parada atual.
  useEffect(() => {
    if (!width || centered.current || currentId === null || !window.matchMedia("(min-width: 1024px)").matches) return;
    centered.current = true;
    document.getElementById(`trail-stop-${currentId}`)?.scrollIntoView({ block: "center" });
  }, [width, currentId]);

  const tone = premium ? "var(--accent)" : "var(--primary)";
  const road = map.segments.join(" ");
  const walked = map.segments.filter((_, i) => stops[i]?.done && (stops[i + 1]?.done || stops[i + 1]?.id === currentId)).join(" ");
  const last = map.points[map.points.length - 1];

  return (
    <div ref={boxRef} className="relative w-full overflow-hidden rounded-3xl border border-border bg-card" style={{ height: map.height + 40 }}>
      {width > 0 && last && (
        <>
          <svg width={width} height={map.height + 40} className="absolute inset-0" aria-hidden="true">
            <TrailScenery regions={map.regions} width={width} height={map.height + 40} premium={premium} />
            <path d={road} fill="none" stroke="hsl(var(--background))" strokeWidth="22" strokeLinecap="round" />
            <path d={road} fill="none" stroke="hsl(var(--muted-foreground) / 0.32)" strokeWidth="16" strokeLinecap="round" />
            <path d={walked} fill="none" stroke={`hsl(${tone} / 0.75)`} strokeWidth="16" strokeLinecap="round" />
            <path d={road} fill="none" stroke="hsl(var(--background) / 0.85)" strokeWidth="2" strokeDasharray="9 9" />
          </svg>

          {regions.map((region, i) => {
            const done = region.stops.filter((s) => s.done).length;
            const complete = done === region.stops.length;
            return (
              <h3 key={region.key} id={`trail-region-${region.key}`} style={{ top: map.regions[i].top + 26 }}
                className="absolute left-1/2 flex -translate-x-1/2 scroll-mt-6 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-background px-4 py-2 text-sm font-bold shadow-sm">
                {complete ? <Check className="h-4 w-4" style={{ color: `hsl(${tone})` }} /> : <Flag className="h-4 w-4 text-muted-foreground" />}
                {region.title}
                <span className="font-semibold tabular-nums text-muted-foreground">{done}/{region.stops.length}</span>
              </h3>
            );
          })}

          {stops.map((stop, i) => {
            const { x, y } = map.points[i];
            const current = stop.id === currentId;
            const Icon = stop.done ? Check : stop.locked ? Lock : stop.icon;
            return (
              <button key={stop.id} id={`trail-stop-${stop.id}`} type="button" onClick={() => onSelect(stop.id)} aria-pressed={selectedId === stop.id}
                style={{ left: x - map.labelWidth / 2, top: y - 24, width: map.labelWidth }}
                className="group absolute flex flex-col items-center gap-1.5 text-center outline-none">
                {current && (
                  <span className="absolute -top-9 z-10 flex items-center gap-1 whitespace-nowrap rounded-full bg-foreground px-2.5 py-1 text-[11px] font-bold text-background shadow">
                    <MapPin className="h-3 w-3" />{tx("Você está aqui")}
                  </span>
                )}
                <span
                  className={cn(
                    "grid h-12 w-12 shrink-0 place-items-center rounded-full border-[3px] bg-background shadow-sm transition-transform group-hover:scale-105 group-active:scale-[0.96]",
                    "group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background",
                    !stop.done && !current && "border-border",
                    stop.locked && !stop.done && "text-muted-foreground",
                  )}
                  style={{
                    ...(stop.done || current ? { borderColor: `hsl(${tone})` } : {}),
                    ...(stop.done ? { background: `hsl(${tone})`, color: "hsl(var(--primary-foreground))" } : current ? { color: `hsl(${tone})` } : {}),
                    ...(selectedId === stop.id ? { boxShadow: "0 0 0 3px hsl(var(--background)), 0 0 0 5px hsl(var(--foreground))" } : {}),
                  }}
                >
                  <Icon className="h-5 w-5" strokeWidth={stop.done ? 3 : 2} />
                </span>
                <span className={cn("line-clamp-2 text-xs font-semibold leading-tight", stop.locked && !stop.done ? "text-muted-foreground" : "text-foreground")}>{stop.title}</span>
              </button>
            );
          })}

          <p className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Flag className="h-3.5 w-3.5" />{tx("Fim da trilha")}
          </p>
        </>
      )}
    </div>
  );
}
