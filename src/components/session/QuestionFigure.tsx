import type { ChartFigure, QuestionFigure as Fig } from "@/lib/questionFigure";

const COLORS = ["#3B82F6", "#F59E0B", "#10B981"];
const W = 520, H = 280, L = 56, R = 18, T = 26, B = 50;

const nice = (v: number) => {
  if (!Number.isFinite(v) || v === 0) return 1;
  const p = 10 ** Math.floor(Math.log10(Math.abs(v)));
  const m = Math.abs(v) / p;
  return Math.sign(v) * (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};
const fmt = (n: number) => (Math.abs(n) >= 1000 ? n.toLocaleString("pt-BR") : String(Math.round(n * 100) / 100));

function Chart({ f }: { f: ChartFigure }) {
  const bars = f.tipo === "barras";
  const all = f.series.flatMap((s) => s.pontos);
  const ys = all.map((p) => p[1]);
  const yMax = nice(Math.max(0, ...ys)) || 1;
  const yMin = Math.min(0, ...ys) < 0 ? -nice(-Math.min(...ys)) : 0;
  const cats = bars ? Array.from(new Set(all.map((p) => String(p[0])))) : [];
  const xs = bars ? [] : all.map((p) => p[0] as number);
  const xMin = bars ? 0 : Math.min(...xs), xMax = bars ? cats.length : Math.max(...xs);
  const px = (x: number) => L + ((x - xMin) / (xMax - xMin || 1)) * (W - L - R);
  const py = (y: number) => T + (1 - (y - yMin) / (yMax - yMin || 1)) * (H - T - B);
  const yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  const xTicks = bars ? [] : Array.from({ length: 5 }, (_, i) => xMin + ((xMax - xMin) * i) / 4);
  const bw = bars ? ((W - L - R) / cats.length) * 0.7 / f.series.length : 0;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={f.titulo || `${f.eixoY} × ${f.eixoX}`}>
      {yTicks.map((y) => (
        <g key={`y${y}`}>
          <line x1={L} x2={W - R} y1={py(y)} y2={py(y)} stroke="currentColor" strokeOpacity={y === 0 ? 0.45 : 0.1} />
          <text x={L - 8} y={py(y) + 4} textAnchor="end" className="fill-muted-foreground text-[11px]">{fmt(y)}</text>
        </g>
      ))}
      {xTicks.map((x) => (
        <text key={`x${x}`} x={px(x)} y={H - B + 18} textAnchor="middle" className="fill-muted-foreground text-[11px]">{fmt(x)}</text>
      ))}
      {cats.map((c, i) => (
        <text key={c} x={L + ((i + 0.5) / cats.length) * (W - L - R)} y={H - B + 18} textAnchor="middle" className="fill-muted-foreground text-[11px]">{c}</text>
      ))}
      <line x1={L} x2={L} y1={T} y2={H - B} stroke="currentColor" strokeOpacity={0.45} />
      {f.series.map((s, si) => {
        const c = COLORS[si % COLORS.length];
        if (bars) {
          return s.pontos.map(([x, y]) => {
            const i = cats.indexOf(String(x));
            const cx = L + ((i + 0.5) / cats.length) * (W - L - R) - (bw * f.series.length) / 2 + si * bw;
            return <rect key={`${si}${x}`} x={cx} y={Math.min(py(y), py(0))} width={bw - 2} height={Math.abs(py(0) - py(y))} rx={3} fill={c} fillOpacity={0.85} />;
          });
        }
        const pts = [...s.pontos].sort((a, b) => (a[0] as number) - (b[0] as number));
        const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${px(x as number)},${py(y)}`).join(" ");
        return (
          <g key={si}>
            {si === 0 && f.sombrear && (
              <path d={`${d} L${px(pts[pts.length - 1][0] as number)},${py(0)} L${px(pts[0][0] as number)},${py(0)} Z`} fill={c} fillOpacity={0.22} />
            )}
            <path d={d} fill="none" stroke={c} strokeWidth={2.5} strokeLinejoin="round" />
            {pts.map(([x, y]) => <circle key={`${x}`} cx={px(x as number)} cy={py(y)} r={3.5} fill={c} />)}
          </g>
        );
      })}
      <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle" className="fill-foreground text-[12px] font-semibold">{f.eixoX}</text>
      <text x={14} y={(T + H - B) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(T + H - B) / 2})`} className="fill-foreground text-[12px] font-semibold">{f.eixoY}</text>
    </svg>
  );
}

/** Gráfico ou tabela que acompanha a pergunta. */
export function QuestionFigure({ figura }: { figura: Fig }) {
  return (
    <figure className="overflow-hidden rounded-2xl border border-foreground/10 bg-card/60 p-3 sm:p-4">
      {figura.titulo && <figcaption className="mb-2 text-center text-sm font-semibold">{figura.titulo}</figcaption>}
      {figura.tipo === "tabela" ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr>{figura.colunas.map((c) => <th key={c} className="border-b border-foreground/15 px-3 py-2 text-left font-semibold">{c}</th>)}</tr></thead>
            <tbody>{figura.linhas.map((l, i) => <tr key={i} className="odd:bg-foreground/[0.03]">{l.map((c, j) => <td key={j} className="px-3 py-1.5 tabular-nums">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <>
          <Chart f={figura} />
          {figura.series.length > 1 && (
            <div className="mt-1 flex flex-wrap justify-center gap-3 text-xs">
              {figura.series.map((s, i) => <span key={i} className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />{s.nome || `Série ${i + 1}`}</span>)}
            </div>
          )}
        </>
      )}
    </figure>
  );
}
