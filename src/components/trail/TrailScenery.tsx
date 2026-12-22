import { memo } from "react";
import type { TrailRegion } from "@/lib/trailMap";

type Terrain = "hills" | "forest" | "water" | "mountains";
const CLASSIC: Terrain[] = ["hills", "forest", "water", "mountains"];
const PREMIUM: Terrain[] = ["mountains", "water", "forest", "mountains"];

/** Variação fixa por posição: o desenho é sempre o mesmo, sem sorteio a cada render. */
const vary = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/** Contorno do relevo na divisa entre duas regiões. */
function ridge(terrain: Terrain, width: number, y: number, seed: number) {
  const step = terrain === "mountains" ? 64 : 150;
  let d = `M 0 ${y + 62}`;
  for (let i = 0, x = 0; x < width; i++, x += step) {
    const peak = y + 6 + vary(seed + i) * (terrain === "mountains" ? 30 : 22);
    const valley = y + 50 + vary(seed + i + 40) * 12;
    d += terrain === "mountains"
      ? ` L ${x + step / 2} ${peak} L ${x + step} ${valley}`
      : ` C ${x + step * 0.3} ${peak}, ${x + step * 0.7} ${peak}, ${x + step} ${valley}`;
  }
  return d;
}

const Tree = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M 0 -20 L 8 -7 H 4 L 11 4 H -11 L -4 -7 H -8 Z" fill="hsl(var(--foreground) / 0.13)" />
    <path d="M 0 4 V 10" stroke="hsl(var(--foreground) / 0.2)" strokeWidth="2.5" />
  </g>
);

const Peak = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M -34 22 L 0 -24 L 34 22 Z" fill="hsl(var(--foreground) / 0.09)" stroke="hsl(var(--foreground) / 0.18)" strokeWidth="1.4" strokeLinejoin="round" />
    <path d="M -10 -10 L 0 -24 L 10 -10 L 4 -13 L 0 -7 L -5 -13 Z" fill="hsl(var(--foreground) / 0.24)" />
  </g>
);

/** Relevo do mapa: divisas, curvas de nível, árvores, picos e água, em tons neutros. */
export const TrailScenery = memo(function TrailScenery({ regions, width, height, premium }: { regions: TrailRegion[]; width: number; height: number; premium: boolean }) {
  const terrains = premium ? PREMIUM : CLASSIC;
  const slots = width < 560 ? [0.1, 0.9] : [0.06, 0.15, 0.25, 0.75, 0.85, 0.94];
  return (
    <g aria-hidden="true">
      {regions.map((region, i) => {
        const terrain = terrains[i % terrains.length];
        const seed = i * 17 + (premium ? 500 : 1);
        const edge = ridge(terrain, width, region.top, seed);
        const cx = width * (0.25 + vary(seed + 3) * 0.5);
        const cy = region.top + 104 + (region.height - 104) / 2;
        return (
          <g key={region.top}>
            <path d={`${edge} V ${height} H 0 Z`} fill={`hsl(var(--${i % 2 ? "background" : "card"}))`} />
            <path d={`${edge} V ${height} H 0 Z`} fill="hsl(var(--foreground) / 0.025)" />
            <path d={edge} fill="none" stroke="hsl(var(--foreground) / 0.14)" strokeWidth="1.4" strokeLinejoin="round" />
            {[1, 0.72, 0.46].map((k) => (
              <ellipse key={k} cx={cx} cy={cy} rx={width * 0.36 * k} ry={(region.height / 2 - 60) * k} transform={`rotate(${-8 + vary(seed) * 16} ${cx} ${cy})`}
                fill="none" stroke="hsl(var(--foreground) / 0.055)" strokeWidth="1.2" />
            ))}
            {terrain === "water" && [0, 9, 18].map((dy) => (
              <path key={dy} d={`M 0 ${region.top + 78 + dy} ${Array.from({ length: Math.ceil(width / 40) }, () => "q 10 -6 20 0 t 20 0").join(" ")}`}
                fill="none" stroke="hsl(var(--primary) / 0.22)" strokeWidth="1.5" />
            ))}
            {terrain !== "water" && slots.map((slot, k) => {
              const x = width * slot, y = region.top + 76 + vary(seed + k + 9) * 12, s = 0.8 + vary(seed + k) * 0.4;
              return terrain === "mountains" ? <Peak key={slot} x={x} y={y} s={s} /> : <Tree key={slot} x={x} y={y} s={terrain === "forest" ? s * 1.25 : s} />;
            })}
          </g>
        );
      })}
    </g>
  );
});
