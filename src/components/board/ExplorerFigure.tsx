import { fmt, type ExplorerId } from "@/lib/explorers";

const LINE = "hsl(var(--board-soft))", HOT = "hsl(var(--board-accent))", CHALK = "hsl(var(--board-chalk))";
type V = Record<string, number>;

const Label = ({ x, y, children, hot, anchor = "middle", size = 13 }: { x: number; y: number; children: React.ReactNode; hot?: boolean; anchor?: "start" | "middle" | "end"; size?: number }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={600} fill={hot ? HOT : CHALK}>{children}</text>
);
const Arrow = ({ x1, y1, x2, y2, color = HOT }: { x1: number; y1: number; x2: number; y2: number; color?: string }) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 9;
  return (
    <g stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <polyline points={`${x2 - h * Math.cos(a - 0.5)},${y2 - h * Math.sin(a - 0.5)} ${x2},${y2} ${x2 - h * Math.cos(a + 0.5)},${y2 - h * Math.sin(a + 0.5)}`} />
    </g>
  );
};

/** Plano cartesiano com a curva calculada ponto a ponto. */
function Plane({ f, xr, yr, points = [] }: { f: (x: number) => number; xr: [number, number]; yr: [number, number]; points?: { x: number; y: number; label: string }[] }) {
  const W = 320, H = 220, P = 14;
  const px = (x: number) => P + ((x - xr[0]) / (xr[1] - xr[0])) * (W - 2 * P), py = (y: number) => H - P - ((y - yr[0]) / (yr[1] - yr[0])) * (H - 2 * P);
  const step = (r: [number, number]) => { const s = (r[1] - r[0]) / 8; return s <= 1 ? 1 : s <= 2 ? 2 : s <= 5 ? 5 : 10 ** Math.ceil(Math.log10(s)); };
  const ticks = (r: [number, number]) => { const s = step(r), out: number[] = []; for (let t = Math.ceil(r[0] / s) * s; t <= r[1]; t += s) out.push(t); return out; };
  const x0 = px(Math.min(Math.max(0, xr[0]), xr[1])), y0 = py(Math.min(Math.max(0, yr[0]), yr[1]));
  let d = "", pen = false;
  for (let k = 0; k <= 160; k++) {
    const x = xr[0] + ((xr[1] - xr[0]) * k) / 160, y = f(x);
    const ok = Number.isFinite(y) && y >= yr[0] - (yr[1] - yr[0]) * 0.2 && y <= yr[1] + (yr[1] - yr[0]) * 0.2;
    if (ok) d += `${pen ? "L" : "M"}${px(x).toFixed(1)},${py(y).toFixed(1)}`;
    pen = ok;
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
      <defs><clipPath id="plane-clip"><rect x={P} y={P / 2} width={W - 2 * P} height={H - P} /></clipPath></defs>
      {ticks(xr).map((t) => <line key={`x${t}`} x1={px(t)} x2={px(t)} y1={P} y2={H - P} stroke={CHALK} strokeOpacity={0.08} />)}
      {ticks(yr).map((t) => <line key={`y${t}`} y1={py(t)} y2={py(t)} x1={P} x2={W - P} stroke={CHALK} strokeOpacity={0.08} />)}
      <line x1={P} x2={W - P} y1={y0} y2={y0} stroke={CHALK} strokeOpacity={0.5} /><line x1={x0} x2={x0} y1={P} y2={H - P} stroke={CHALK} strokeOpacity={0.5} />
      {ticks(xr).filter((t) => t).map((t) => <text key={`tx${t}`} x={px(t)} y={Math.min(y0 + 12, H - 2)} fontSize={9} textAnchor="middle" fill={CHALK} fillOpacity={0.6}>{fmt(t)}</text>)}
      {ticks(yr).filter((t) => t).map((t) => <text key={`ty${t}`} x={x0 + 4} y={py(t) + 3} fontSize={9} fill={CHALK} fillOpacity={0.6}>{fmt(t)}</text>)}
      <path d={d} fill="none" stroke={LINE} strokeWidth={3} strokeLinecap="round" clipPath="url(#plane-clip)" />
      {points.filter((p) => p.x >= xr[0] && p.x <= xr[1] && p.y >= yr[0] && p.y <= yr[1]).map((p) => (
        <g key={p.label}><circle cx={px(p.x)} cy={py(p.y)} r={5} fill={HOT} /><Label x={px(p.x)} y={py(p.y) - 10} hot size={12}>{p.label}</Label></g>
      ))}
    </svg>
  );
}

const box = (w: number, h: number, children: React.ReactNode) => <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full">{children}</svg>;

const FIGURES: Record<ExplorerId, (v: V) => JSX.Element> = {
  pitagoras: ({ a, b }) => {
    const c = Math.hypot(a, b), k = 210 / (a + b + Math.max(a, b)), A = a * k, B = b * k;
    // Quadrados montados sobre os três lados: a área dos menores soma a do maior.
    const ox = A, oy = 12 + B + A; // vértice do ângulo reto
    const w = A + B + A + 24, h = oy + B + 14;
    return box(Math.max(w, 200), h, (
      <g transform={`translate(${Math.max(0, (200 - w) / 2) + 8},0)`}>
        <rect x={ox - A} y={oy - A} width={A} height={A} fill={LINE} fillOpacity={0.12} stroke={LINE} strokeOpacity={0.6} />
        <rect x={ox} y={oy} width={B} height={B} fill={LINE} fillOpacity={0.12} stroke={LINE} strokeOpacity={0.6} />
        <polygon points={`${ox},${oy - A} ${ox + B},${oy} ${ox + B + A},${oy - B} ${ox + A},${oy - A - B}`} fill={HOT} fillOpacity={0.14} stroke={HOT} strokeOpacity={0.7} />
        <polygon points={`${ox},${oy - A} ${ox},${oy} ${ox + B},${oy}`} fill="none" stroke={CHALK} strokeWidth={3} strokeLinejoin="round" />
        <polyline points={`${ox},${oy - 11} ${ox + 11},${oy - 11} ${ox + 11},${oy}`} fill="none" stroke={CHALK} strokeWidth={1.5} />
        <Label x={ox - A / 2} y={oy - A / 2 + 4}>a = {fmt(a)}</Label>
        <Label x={ox + B / 2} y={oy + B / 2 + 4}>b = {fmt(b)}</Label>
        <Label x={ox + (A + B) / 2} y={oy - (A + B) / 2 + 4} hot>c {Number.isInteger(c) ? "=" : "≈"} {fmt(c)}</Label>
      </g>
    ));
  },
  quadratica: ({ a, b, c }) => {
    const f = (x: number) => a * x * x + b * x + c, d = b * b - 4 * a * c;
    const xv = a ? -b / (2 * a) : 0, spread = a && d > 0 ? Math.max(4, Math.sqrt(d) / Math.abs(2 * a) + 2) : 5;
    const xr: [number, number] = [Math.min(-1, Math.floor(xv - spread)), Math.max(1, Math.ceil(xv + spread))];
    const yv = f(xv), yr: [number, number] = a < 0 ? [Math.min(-6, yv - 10), Math.max(3, Math.ceil(yv + 3))] : [Math.min(-3, Math.floor(yv - 3)), Math.max(8, yv + 10)];
    const roots = a && d >= 0 ? [...new Set([(-b + Math.sqrt(d)) / (2 * a), (-b - Math.sqrt(d)) / (2 * a)])] : [];
    return <Plane f={f} xr={xr} yr={yr} points={roots.map((x) => ({ x, y: 0, label: fmt(x) }))} />;
  },
  afim: ({ a, b }) => <Plane f={(x) => a * x + b} xr={[-6, 6]} yr={[-10, 10]} points={[{ x: 0, y: b, label: `b = ${fmt(b)}` }, ...(a && b ? [{ x: -b / a, y: 0, label: fmt(-b / a) }] : [])]} />,
  exponencial: ({ b, x }) => { const y = b ** x; return <Plane f={(t) => b ** t} xr={[-4, 6]} yr={[-Math.max(8, y * 1.2) * 0.08, Math.max(8, y * 1.25)]} points={[{ x, y, label: fmt(y) }]} />; },
  logaritmo: ({ n, x }) => {
    // Escada: cada degrau multiplica pela base; o número de degraus é o logaritmo.
    const cells = Array.from({ length: x + 1 }, (_, i) => n ** i), w = 320, cw = (w - 16) / cells.length;
    return box(w, 150, (
      <>
        {cells.map((c, i) => {
          const cx = 8 + cw * (i + 0.5), last = i === x;
          return (
            <g key={i}>
              <rect x={cx - Math.min(cw * 0.42, 30)} y={78} width={Math.min(cw * 0.84, 60)} height={34} rx={9} fill={last ? HOT : LINE} fillOpacity={0.15} stroke={last ? HOT : LINE} strokeWidth={1.5} />
              <Label x={cx} y={100} hot={last} size={cells.length > 5 || c > 999 ? 11 : 14}>{fmt(c)}</Label>
              {i > 0 && <><path d={`M${cx - cw + 6} 72 Q${cx - cw / 2} 34 ${cx - 6} 70`} fill="none" stroke={CHALK} strokeWidth={2} /><polyline points={`${cx - 15},${66} ${cx - 6},${71} ${cx - 4},${60}`} fill="none" stroke={CHALK} strokeWidth={2} strokeLinecap="round" /><Label x={cx - cw / 2} y={40} size={12}>× {n}</Label></>}
            </g>
          );
        })}
        <Label x={w / 2} y={138} hot size={14}>{x} {x === 1 ? "multiplicação" : "multiplicações"} → x = {x}</Label>
      </>
    ));
  },
  porcentagem: ({ p, t }) => box(320, 110, (
    <>
      <rect x={10} y={40} width={300} height={30} rx={8} fill={LINE} fillOpacity={0.12} stroke={LINE} strokeOpacity={0.6} />
      <rect x={10} y={40} width={Math.max(0.01, 3 * p)} height={30} rx={8} fill={HOT} fillOpacity={0.75} />
      <Label x={Math.min(290, Math.max(28, 10 + 3 * p))} y={30} hot>{fmt((p * t) / 100)}</Label>
      <Label x={10} y={92} anchor="start">0</Label><Label x={310} y={92} anchor="end">{fmt(t)}</Label><Label x={160} y={92}>{fmt(p)}%</Label>
    </>
  )),
  fracao: ({ n, d }) => {
    const pies = Math.max(1, Math.ceil(n / d)), show = Math.min(pies, 4), R = show > 2 ? 34 : 52, w = 320;
    return box(w, 130, Array.from({ length: show }, (_, k) => {
      const cx = (w / (show + 1)) * (k + 1), cy = 65, fill = Math.min(d, Math.max(0, n - k * d));
      if (d === 1) return <circle key={k} cx={cx} cy={cy} r={R} fill={HOT} fillOpacity={fill ? 0.7 : 0.05} stroke={CHALK} strokeWidth={2} />;
      return (
        <g key={k}>
          {Array.from({ length: d }, (_, i) => {
            const a0 = (i / d) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / d) * 2 * Math.PI - Math.PI / 2;
            return <path key={i} d={`M${cx} ${cy} L${cx + R * Math.cos(a0)} ${cy + R * Math.sin(a0)} A${R} ${R} 0 0 1 ${cx + R * Math.cos(a1)} ${cy + R * Math.sin(a1)} Z`} fill={HOT} fillOpacity={i < fill ? 0.7 : 0.05} stroke={CHALK} strokeWidth={2} strokeLinejoin="round" />;
          })}
        </g>
      );
    }).concat(pies > show ? [<Label key="more" x={308} y={70} size={18}>…</Label>] : []));
  },
  retangulo: ({ b, h }) => {
    const u = Math.min(240 / b, 150 / h), W = b * u, H = h * u, x = (320 - W) / 2, y = 14;
    return box(320, H + 48, (
      <>
        {Array.from({ length: b * h }, (_, i) => <rect key={i} x={x + (i % b) * u} y={y + Math.floor(i / b) * u} width={u} height={u} fill={LINE} fillOpacity={0.13} stroke={LINE} strokeOpacity={0.45} />)}
        <rect x={x} y={y} width={W} height={H} fill="none" stroke={CHALK} strokeWidth={3} />
        <Label x={160} y={y + H + 22}>base = {fmt(b)}</Label><Label x={x - 8} y={y + H / 2 + 4} anchor="end">{fmt(h)}</Label>
        <Label x={160} y={y + H / 2 + 5} hot size={16}>{fmt(b * h)}</Label>
      </>
    ));
  },
  triangulo: ({ b, h }) => {
    const u = Math.min(240 / b, 150 / h), W = b * u, H = h * u, x = (320 - W) / 2, y = 14, top = x + W * 0.35;
    return box(320, H + 48, (
      <>
        <rect x={x} y={y} width={W} height={H} fill="none" stroke={LINE} strokeOpacity={0.6} strokeDasharray="5 5" />
        <polygon points={`${x},${y + H} ${x + W},${y + H} ${top},${y}`} fill={HOT} fillOpacity={0.16} stroke={CHALK} strokeWidth={3} strokeLinejoin="round" />
        <line x1={top} x2={top} y1={y} y2={y + H} stroke={HOT} strokeWidth={2} strokeDasharray="4 4" />
        <Label x={top + 8} y={y + H * 0.6} hot anchor="start">h = {fmt(h)}</Label><Label x={160} y={y + H + 22}>b = {fmt(b)}</Label>
      </>
    ));
  },
  circulo: ({ r }) => {
    const R = 16 + r * 7.5;
    return box(320, 200, (
      <>
        <circle cx={160} cy={100} r={R} fill={LINE} fillOpacity={0.13} stroke={CHALK} strokeWidth={3} />
        <circle cx={160} cy={100} r={3.5} fill={HOT} /><line x1={160} x2={160 + R} y1={100} y2={100} stroke={HOT} strokeWidth={2.5} />
        <Label x={160 + R / 2} y={92} hot>r = {fmt(r)}</Label>
      </>
    ));
  },
  velocidade: ({ v, t }) => {
    const x = 40 + ((v * t) / 600) * 240;
    return box(320, 120, (
      <>
        <line x1={20} x2={300} y1={80} y2={80} stroke={CHALK} strokeOpacity={0.6} strokeWidth={2} />
        <line x1={40} x2={x} y1={80} y2={80} stroke={HOT} strokeWidth={4} strokeLinecap="round" />
        <line x1={40} x2={40} y1={72} y2={88} stroke={CHALK} strokeWidth={2} />
        <g transform={`translate(${x},0)`}>
          <path d="M-17 70 v-9 l6 -2 5 -9 h11 l6 9 6 2 v9 z" fill={LINE} fillOpacity={0.3} stroke={LINE} strokeWidth={2} strokeLinejoin="round" />
          <circle cx={-8} cy={73} r={5} fill={CHALK} /><circle cx={9} cy={73} r={5} fill={CHALK} />
        </g>
        <Arrow x1={x + 4} y1={36} x2={x + 10 + v / 4} y2={36} /><Label x={x + 4} y={26} hot anchor={x > 220 ? "end" : "start"}>{fmt(v)} km/h</Label>
        <Label x={Math.max(70, (40 + x) / 2)} y={104}>d = {fmt(v * t)} km</Label>
      </>
    ));
  },
  segunda_lei: ({ m, a }) => {
    const s = 34 + m * 2.4, f = m * a;
    return box(320, 140, (
      <>
        <line x1={20} x2={300} y1={112} y2={112} stroke={CHALK} strokeOpacity={0.6} strokeWidth={2} />
        <rect x={60} y={112 - s} width={s} height={s} rx={5} fill={LINE} fillOpacity={0.18} stroke={CHALK} strokeWidth={2.5} />
        <Label x={60 + s / 2} y={112 - s / 2 + 5}>{fmt(m)} kg</Label>
        {f > 0 && <Arrow x1={60 + s + 4} y1={112 - s / 2} x2={60 + s + 24 + Math.min(110, f * 0.55)} y2={112 - s / 2} />}
        <Label x={60 + s + 10} y={112 - s / 2 - 14} hot anchor="start">F = {fmt(f)} N</Label><Label x={160} y={132}>a = {fmt(a)} m/s²</Label>
      </>
    ));
  },
  ohm: ({ V, R }) => {
    const i = V / R, dots = Math.min(16, Math.max(1, Math.round(i * 2)));
    return box(320, 160, (
      <>
        <path d="M60 60 V24 H260 V136 H60 V100" fill="none" stroke={CHALK} strokeWidth={2.5} />
        <line x1={44} x2={76} y1={60} y2={60} stroke={HOT} strokeWidth={3} /><line x1={51} x2={69} y1={100} y2={100} stroke={HOT} strokeWidth={3} />
        <line x1={60} x2={60} y1={60} y2={74} stroke={HOT} strokeOpacity={0.3} />
        <Label x={36} y={85} hot anchor="end">{fmt(V)} V</Label>
        <rect x={244} y={52} width={32} height={56} fill="hsl(var(--board-surface))" /><polyline points="260,52 268,57 252,66 268,75 252,84 268,93 252,102 260,108" fill="none" stroke={LINE} strokeWidth={2.5} strokeLinejoin="round" />
        <Label x={282} y={85} anchor="start">{fmt(R)} Ω</Label>
        {Array.from({ length: dots }, (_, k) => <circle key={k} cx={72 + (176 / dots) * (k + 0.5)} cy={24} r={3.5} fill={HOT} />)}
        <Label x={160} y={84} hot size={15}>i {Number.isInteger(i * 100) ? "=" : "≈"} {fmt(i)} A</Label>
      </>
    ));
  },
  seno: ({ g }) => {
    const r = (g * Math.PI) / 180, R = 78, cx = 160, cy = 100, x = cx + R * Math.cos(r), y = cy - R * Math.sin(r);
    return box(320, 200, (
      <>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={CHALK} strokeOpacity={0.5} strokeWidth={2} />
        <line x1={cx - 96} x2={cx + 96} y1={cy} y2={cy} stroke={CHALK} strokeOpacity={0.35} /><line x1={cx} x2={cx} y1={4} y2={196} stroke={CHALK} strokeOpacity={0.35} />
        <line x1={cx} y1={cy} x2={x} y2={y} stroke={CHALK} strokeWidth={3} strokeLinecap="round" />
        <line x1={x} y1={cy} x2={x} y2={y} stroke={HOT} strokeWidth={3} /><line x1={cx} y1={cy} x2={x} y2={cy} stroke={LINE} strokeWidth={3} />
        <circle cx={x} cy={y} r={5} fill={HOT} />
        <Label x={312} y={92} hot anchor="end">sen = {fmt(Math.sin(r))}</Label><text x={312} y={116} textAnchor="end" fontSize={13} fontWeight={600} fill={LINE}>cos = {fmt(Math.cos(r))}</text>
        <Label x={52} y={104} anchor="end">{fmt(g)}°</Label>
      </>
    ));
  },
  regra_de_tres: ({ a, b, c }) => {
    const x = (b * c) / a, cell = (cx: number, cy: number, text: string, hot = false) => (
      <g key={`${cx}${cy}`}><rect x={cx - 52} y={cy - 20} width={104} height={40} rx={10} fill={hot ? HOT : LINE} fillOpacity={0.14} stroke={hot ? HOT : LINE} strokeWidth={1.5} /><Label x={cx} y={cy + 6} hot={hot} size={17}>{text}</Label></g>
    );
    return box(320, 150, (
      <>
        {cell(80, 36, fmt(a))}{cell(240, 36, fmt(b))}{cell(80, 114, fmt(c))}{cell(240, 114, `x ${Number.isInteger(x * 100) ? "=" : "≈"} ${fmt(x)}`, true)}
        <Arrow x1={138} y1={36} x2={182} y2={36} color={CHALK} /><Arrow x1={138} y1={114} x2={182} y2={114} color={CHALK} />
        <line x1={128} y1={98} x2={192} y2={52} stroke={HOT} strokeWidth={2} strokeDasharray="5 5" />
      </>
    ));
  },
};

export function ExplorerFigure({ id, values, label }: { id: ExplorerId; values: V; label: string }) {
  return <div role="img" aria-label={label} className="mx-auto w-full max-w-sm">{FIGURES[id](values)}</div>;
}
