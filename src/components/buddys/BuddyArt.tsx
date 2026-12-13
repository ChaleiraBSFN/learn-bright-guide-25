import { useId, type ReactNode } from "react";
import { eventAura, eventBehind, eventBody, eventHead, isEventFeature } from "@/components/buddys/eventArt";
import { FAMILIES, tierByKey, type Family, type Feature, type Species, type StageKey, type TierKey } from "@/lib/buddys";

const INK = "#1E293B";

interface Props {
  species: Species;
  stage?: StageKey;
  locked?: boolean;
  size?: number;
  className?: string;
  /** sem animação de flutuar/piscar */
  still?: boolean;
  /** variante Brilhante: outras cores e brilho dourado */
  shiny?: boolean;
}

const rgb = (hex: string) => { const n = parseInt(hex.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Mistura duas cores hex (t = 0 → a, t = 1 → b). */
function mix(a: string, b: string, t: number) {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b);
  const to = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${to(r1, r2)}${to(g1, g2)}${to(b1, b2)}`;
}
const lighten = (h: string, t: number) => mix(h, "#FFFFFF", t);
const darken = (h: string, t: number) => mix(h, "#000000", t);

/** Gira o matiz de uma cor hex (para a variante Brilhante). */
function hueShift(hex: string, deg: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, sat = 0;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  h = (h + deg) % 360; sat = Math.min(1, sat * 1.15 + 0.1);
  const c = (1 - Math.abs(2 * l - 1)) * sat, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [rr, gg, bb] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${to(rr)}${to(gg)}${to(bb)}`;
}

const SPARK = (x: number, y: number, r = 4) => `M${x} ${y - r} L${x + r * 0.3} ${y - r * 0.3} L${x + r} ${y} L${x + r * 0.3} ${y + r * 0.3} L${x} ${y + r} L${x - r * 0.3} ${y + r * 0.3} L${x - r} ${y} L${x - r * 0.3} ${y - r * 0.3} Z`;
const RAINBOW = ["#F43F5E", "#F59E0B", "#FDE047", "#22C55E", "#38BDF8", "#8B5CF6", "#EC4899"];

/* ---------------- Personalidade de cada Buddy ---------------- */

/** Formatos de corpo: contorno, topo da cabeça, distância das orelhas e dos braços ao centro. */
const SHAPES = {
  redondo: { d: "M60 34 C86 34 98 52 98 73 C98 94 83 105 60 105 C37 105 22 94 22 73 C22 52 34 34 60 34 Z", top: 34, ear: 20, arm: 36 },
  gota: { d: "M60 24 C68 38 98 50 98 74 C98 95 83 105 60 105 C37 105 22 95 22 74 C22 50 52 38 60 24 Z", top: 26, ear: 0, arm: 36 },
  quadrado: { d: "M36 38 H84 Q97 38 97 51 V92 Q97 105 84 105 H36 Q23 105 23 92 V51 Q23 38 36 38 Z", top: 38, ear: 22, arm: 37 },
  pera: { d: "M60 36 C76 36 85 47 87 59 C90 69 101 79 100 91 C99 102 85 106 60 106 C35 106 21 102 20 91 C19 79 30 69 33 59 C35 47 44 36 60 36 Z", top: 36, ear: 15, arm: 39 },
  alto: { d: "M60 28 C81 28 91 48 91 70 C91 94 80 106 60 106 C40 106 29 94 29 70 C29 48 39 28 60 28 Z", top: 28, ear: 17, arm: 31 },
  feijao: { d: "M60 43 C90 41 104 58 102 76 C100 96 84 105 60 105 C36 105 18 96 18 76 C16 58 30 45 60 43 Z", top: 43, ear: 26, arm: 42 },
} as const;
type Shape = keyof typeof SHAPES;

/** Expressões (nenhuma chorando). */
type Face = "feliz" | "radiante" | "furioso" | "serio" | "confiante" | "travesso" | "calmo" | "surpreso" | "fofo" | "bravinho";
type Ears = "nenhuma" | "gato" | "coelho" | "urso" | "chifres";
type Pattern = "lisa" | "pintas" | "listras";

const FACES: Face[] = ["feliz", "radiante", "furioso", "serio", "confiante", "travesso", "calmo", "surpreso", "fofo", "bravinho"];
const SHAPE_KEYS = Object.keys(SHAPES) as Shape[];
const EARS: Ears[] = ["nenhuma", "gato", "coelho", "urso", "chifres"];
const PATTERNS: Pattern[] = ["lisa", "pintas", "listras"];

/** Algumas expressões combinam com o acessório. */
const FACE_BY_FEATURE: Partial<Record<Feature, Face>> = {
  flame: "furioso", lava: "furioso", helmet: "bravinho", crown: "confiante", halo: "calmo",
  glasses: "serio", hourglass: "serio", headphones: "radiante", bow: "fofo", star: "radiante",
  santa: "radiante", fireworks: "surpreso", carnival: "travesso", bunny: "fofo", junina: "feliz", balloons: "radiante", witch: "travesso", cake: "fofo",
};

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Rosto, corpo, orelhas e padrão de um Buddy (fixos para cada espécie). */
export function personalityOf(sp: Species) {
  const pick = <T,>(list: T[], seed: string) => list[hash(sp.id + seed) % list.length];
  return {
    face: FACE_BY_FEATURE[sp.feature] ?? pick(FACES, "rosto"),
    shape: pick(SHAPE_KEYS, "corpo"),
    ears: pick(EARS, "orelha"),
    pattern: pick(PATTERNS, "padrao"),
  };
}

/** Acessórios que não ocupam o topo da cabeça. */
const NON_TOP: Feature[] = ["carnival", "glasses", "compass", "scroll", "letter", "sun", "galaxy", "stars", "scarf", "wings", "book", "ring", "bubble", "quill"];
/** Acessórios que ficam na barriga (aí a barriga fica lisa). */
const ON_BELLY: Feature[] = ["compass", "scroll", "letter", "sun", "galaxy", "stars", "scarf"];
/** Acessórios que cobrem a cabeça (aí não há orelhas). */
/** Acessórios do topo da cabeça: acompanham a altura do corpo. */
const ON_TOP: Feature[] = ["orbit", "antenna", "crystal", "apple", "halo", "sprout", "mushroom", "drop", "lava", "flowers", "nemes", "laurel", "helmet", "hourglass", "crown", "flame", "cap", "star", "bow", "comet", "moon", "beret"];
const HEADWEAR: Feature[] = ["santa", "fireworks", "bunny", "junina", "balloons", "witch", "cake", "helmet", "nemes", "mushroom", "cap", "headphones", "beret", "owl", "crystal", "laurel", "flowers"];

/** Desenho da família na barriga. */
function bellyMark(f: Family, color: string): ReactNode {
  const s = { stroke: color, strokeWidth: 1.6, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, opacity: 0.55 };
  switch (f) {
    case "cristal": return <g {...s}><path d="M60 80 L66 87 L60 95 L54 87 Z" /><path d="M54 87 L66 87 M60 80 L60 95" opacity="0.6" /></g>;
    case "folha": return <g {...s}><path d="M60 95 C50 90 50 82 60 78 C70 82 70 90 60 95 Z" /><path d="M60 94 L60 80 M60 88 L56 85 M60 85 L64 82" /></g>;
    case "pergaminho": return <g {...s}><path d="M51 82 L69 82 M51 87 L69 87 M51 92 L63 92" /></g>;
    case "tinta": return <g {...s}><path d="M66 82 C60 78 52 82 55 88 C58 94 68 92 66 86 C64 82 58 85 60 88" /></g>;
    case "constelacao": return <g opacity="0.7"><path d="M52 92 L58 82 L68 86 L64 94" stroke={color} strokeWidth="1" fill="none" />{[[52, 92], [58, 82], [68, 86], [64, 94]].map(([x, y], i) => <path key={i} d={SPARK(x, y, 2.6)} fill="#FFFFFF" />)}</g>;
    default: return null;
  }
}

/** Orelhas (atrás do corpo). */
function earsArt(kind: Ears, top: number, dx: number, fill: string, line: string, inner: string): ReactNode {
  if (kind === "nenhuma" || dx === 0) return null;
  const L = 60 - dx, R = 60 + dx;
  const st = { stroke: line, strokeWidth: 2, strokeLinejoin: "round" as const };
  switch (kind) {
    case "gato": return (
      <g>
        <path d={`M${L - 8} ${top + 10} L${L - 6} ${top - 10} L${L + 10} ${top + 2} Z`} fill={fill} {...st} />
        <path d={`M${R + 8} ${top + 10} L${R + 6} ${top - 10} L${R - 10} ${top + 2} Z`} fill={fill} {...st} />
        <path d={`M${L - 4} ${top + 5} L${L - 4} ${top - 4} L${L + 4} ${top + 2} Z`} fill={inner} />
        <path d={`M${R + 4} ${top + 5} L${R + 4} ${top - 4} L${R - 4} ${top + 2} Z`} fill={inner} />
      </g>
    );
    case "coelho": return (
      <g>
        <ellipse cx={L + 2} cy={top - 8} rx="6.5" ry="15" fill={fill} transform={`rotate(-14 ${L + 2} ${top - 8})`} {...st} />
        <ellipse cx={R - 2} cy={top - 8} rx="6.5" ry="15" fill={fill} transform={`rotate(14 ${R - 2} ${top - 8})`} {...st} />
        <ellipse cx={L + 2} cy={top - 7} rx="3" ry="10" fill={inner} transform={`rotate(-14 ${L + 2} ${top - 7})`} />
        <ellipse cx={R - 2} cy={top - 7} rx="3" ry="10" fill={inner} transform={`rotate(14 ${R - 2} ${top - 7})`} />
      </g>
    );
    case "urso": return (
      <g>
        <circle cx={L - 2} cy={top + 3} r="8.5" fill={fill} {...st} />
        <circle cx={R + 2} cy={top + 3} r="8.5" fill={fill} {...st} />
        <circle cx={L - 2} cy={top + 3} r="4.2" fill={inner} />
        <circle cx={R + 2} cy={top + 3} r="4.2" fill={inner} />
      </g>
    );
    case "chifres": return (
      <g fill="#FEF3C7" {...st}>
        <path d={`M${L - 2} ${top + 6} C${L - 6} ${top - 4} ${L - 4} ${top - 10} ${L + 2} ${top - 12} C${L} ${top - 6} ${L + 4} ${top} ${L + 6} ${top + 4} Z`} />
        <path d={`M${R + 2} ${top + 6} C${R + 6} ${top - 4} ${R + 4} ${top - 10} ${R - 2} ${top - 12} C${R} ${top - 6} ${R - 4} ${top} ${R - 6} ${top + 4} Z`} />
      </g>
    );
    default: return null;
  }
}

/** Padrão no corpo (dentro do contorno). */
function patternArt(kind: Pattern, top: number, color: string): ReactNode {
  if (kind === "pintas") return <g fill={color} opacity="0.32">{[[34, 60, 4.5], [88, 58, 3.5], [30, 74, 3], [92, 76, 4], [70, top + 9, 3], [48, top + 7, 2.4]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>;
  if (kind === "listras") return <g stroke={color} strokeWidth="3.5" strokeLinecap="round" opacity="0.3" fill="none"><path d={`M46 ${top + 3} Q60 ${top + 9} 74 ${top + 3}`} /><path d={`M40 ${top + 10} Q60 ${top + 17} 80 ${top + 10}`} /><path d={`M24 66 Q30 70 26 78 M96 66 Q90 70 94 78`} /></g>;
  return null;
}

/** Olhos e boca de cada expressão. lid = cor do corpo para as pálpebras. */
function faceArt(face: Face, stage: StageKey, iris: string, lid: string, blinkClass: string): ReactNode {
  const big = stage === "filhote" ? 1.12 : stage === "jovem" ? 1 : 0.95;
  const rx = 8 * big, ry = 9.4 * big;
  const open = (cx: number, k = 1) => (
    <g key={`o${cx}`}>
      <ellipse cx={cx} cy="66" rx={rx * k} ry={ry * k} fill={INK} />
      <ellipse cx={cx} cy={66 + ry * k * 0.42} rx={rx * k * 0.72} ry={ry * k * 0.42} fill={iris} opacity="0.9" />
      <ellipse cx={cx - rx * k * 0.32} cy={66 - ry * k * 0.36} rx={rx * k * 0.42} ry={ry * k * 0.36} fill="#FFFFFF" />
      <circle cx={cx + rx * k * 0.38} cy={66 + ry * k * 0.34} r={rx * k * 0.18} fill="#FFFFFF" opacity="0.9" />
    </g>
  );
  const arcUp = (cx: number) => <path key={`u${cx}`} d={`M${cx - 7} 68 Q${cx} 58 ${cx + 7} 68`} stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />;
  const arcDown = (cx: number) => <path key={`d${cx}`} d={`M${cx - 7} 64 Q${cx} 71 ${cx + 7} 64`} stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />;
  /** Pálpebra de cima cortando o olho: inner/outer = altura da borda no lado de dentro/fora. */
  const lidCut = (cx: number, outer: number, inner: number, brow = true) => {
    const toCenter = cx < 60 ? 1 : -1;
    const xo = cx - toCenter * 12, xi = cx + toCenter * 12;
    return (
      <g key={`l${cx}`}>
        <path d={`M${xo} 50 L${xi} 50 L${xi} ${inner} L${xo} ${outer} Z`} fill={lid} />
        {brow && <path d={`M${xo + toCenter * 2} ${outer - 2.5} L${xi - toCenter * 2} ${inner - 2.5}`} stroke={INK} strokeWidth="3.2" strokeLinecap="round" />}
      </g>
    );
  };
  const brows = (y1: number, y2: number) => (
    <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none">
      <path d={`M40 ${y1} Q47 ${y1 - 3} 54 ${y1 + 1}`} />
      <path d={`M66 ${y2 + 1} Q73 ${y2 - 3} 80 ${y2}`} />
    </g>
  );
  const mouthOpen = (w = 5.5) => (
    <g>
      <path d={`M${60 - w} 77.5 Q60 ${80 + w * 1.2} ${60 + w} 77.5 Z`} fill="#7F1D1D" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <ellipse cx="60" cy={78.6 + w * 0.6} rx={w * 0.58} ry="1.9" fill="#FB7185" />
    </g>
  );
  const blink = (eyes: ReactNode) => <g className={blinkClass} style={{ transformOrigin: "60px 66px" }}>{eyes}</g>;

  switch (face) {
    case "feliz": return <g>{blink([open(47), open(73)])}{mouthOpen()}</g>;
    case "radiante": return (
      <g>{arcUp(47)}{arcUp(73)}
        <path d="M50 76 Q60 91 70 76 Z" fill="#7F1D1D" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M51.5 77 L68.5 77 L67.5 79.5 L52.5 79.5 Z" fill="#FFFFFF" />
        <ellipse cx="60" cy="85" rx="4" ry="2" fill="#FB7185" />
      </g>
    );
    case "furioso": return (
      <g>{open(47, 0.92)}{open(73, 0.92)}{lidCut(47, 55, 63)}{lidCut(73, 55, 63)}
        <rect x="51" y="77" width="18" height="7" rx="3" fill="#FFFFFF" stroke={INK} strokeWidth="1.8" />
        <path d="M55.5 77 V84 M60 77 V84 M64.5 77 V84 M51 80.5 H69" stroke={INK} strokeWidth="1" />
      </g>
    );
    case "serio": return (
      <g>{open(47, 0.9)}{open(73, 0.9)}{lidCut(47, 62, 62, false)}{lidCut(73, 62, 62, false)}
        <path d="M40 57 L54 57 M66 57 L80 57" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M55 80 L65 80" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    );
    case "confiante": return (
      <g>{blink([open(47), open(73)])}{lidCut(47, 60, 60, false)}{brows(55, 51)}
        <path d="M53 79 Q61 84 67 76" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    );
    case "travesso": return (
      <g>{open(47)}
        <path d="M66 63 L74 66.5 L66 70" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M54 78 Q60 83 66 78" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
        <path d="M57 80.5 Q57 87 60.5 87 Q64 87 64 80.5 Z" fill="#FB7185" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M60.5 81.5 V85" stroke="#BE123C" strokeWidth="1" />
      </g>
    );
    case "calmo": return (
      <g>{arcDown(47)}{arcDown(73)}
        <path d="M55.5 78.5 Q60 82.5 64.5 78.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      </g>
    );
    case "surpreso": return (
      <g>{blink([open(47, 1.06), open(73, 1.06)])}{brows(53, 53)}
        <ellipse cx="60" cy="81" rx="3.4" ry="4" fill="#7F1D1D" stroke={INK} strokeWidth="1.8" />
      </g>
    );
    case "fofo": return (
      <g>{blink([open(47, 1.08), open(73, 1.08)])}
        <path d="M55 78 Q57.5 81.5 60 78 Q62.5 81.5 65 78" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
    );
    case "bravinho": return (
      <g>{open(47)}{open(73)}{lidCut(47, 57, 61)}{lidCut(73, 57, 61)}
        <path d="M55 81 Q60 77.5 65 81" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </g>
    );
    default: return null;
  }
}

/** Desenho de um Buddy: cada espécie tem rosto, corpo, orelhas e padrão próprios. */
export function BuddyArt({ species, stage = "jovem", locked = false, size = 120, className = "", still = false, shiny = false }: Props) {
  const uid = useId().replace(/:/g, "");
  const supremo = species.rarity === "supremo";
  const [c1, c2] = locked ? ["#334155", "#1E293B"] : shiny ? [hueShift(species.colors[0], 150), hueShift(species.colors[1], 150)] : species.colors;
  const line = locked ? "#0F172A" : darken(c2, 0.38);
  const scale = stage === "filhote" ? 0.8 : stage === "jovem" ? 0.92 : 1;
  // Buddy de evento: acessório desde Filhote e aura própria do evento
  const ev = !locked && !!species.event && isEventFeature(species.feature);
  const showFeature = !locked && (stage !== "filhote" || species.feature === "glasses" || supremo || ev);
  const aura = !locked && !ev && (stage === "mestre" || supremo);
  const famColor = FAMILIES[species.family].color;
  const pers = personalityOf(species);
  const shape = SHAPES[pers.shape];
  const ears: Ears = showFeature && HEADWEAR.includes(species.feature) ? "nenhuma" : pers.ears;
  const tuft = !locked && ears === "nenhuma" && pers.shape !== "gota" && (!showFeature || NON_TOP.includes(species.feature));
  const plainBelly = showFeature && ON_BELLY.includes(species.feature);
  const iris = darken(mix(c2, famColor, 0.35), 0.15);
  const topShift = shape.top - 34;
  const lid = `url(#b${uid})`;

  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={`${still ? "" : "buddy-float"} ${className}`} role="img" aria-label={locked ? "???" : species.name}>
      <defs>
        <radialGradient id={`b${uid}`} gradientUnits="userSpaceOnUse" cx="49" cy="55" r="66">
          <stop offset="0" stopColor={locked ? c1 : lighten(c1, 0.3)} />
          <stop offset="0.5" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </radialGradient>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id={`l${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lighten(c2, 0.1)} />
          <stop offset="1" stopColor={darken(c2, 0.12)} />
        </linearGradient>
        <radialGradient id={`a${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={famColor} stopOpacity="0.55" />
          <stop offset="1" stopColor={famColor} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`h${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`c${uid}`}><path d={shape.d} /></clipPath>
        {ev && (
          <radialGradient id={`ev${uid}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#FDE68A" stopOpacity="0.6" />
            <stop offset="0.6" stopColor={famColor} stopOpacity="0.25" />
            <stop offset="1" stopColor={famColor} stopOpacity="0" />
          </radialGradient>
        )}
      </defs>

      {ev && eventAura(species.feature, uid, still)}

      {aura && (
        <g className={still ? "" : "buddy-aura"}>
          <circle cx="60" cy="68" r="56" fill={`url(#a${uid})`} />
          {[[18, 30], [100, 26], [12, 86], [106, 92], [60, 10]].map(([x, y], i) => (
            <path key={i} d={SPARK(x, y, 4)} fill="#FFFFFF" opacity="0.85" />
          ))}
        </g>
      )}

      {!locked && supremo && (
        <g className={still ? "" : "buddy-spin"} style={{ transformOrigin: "60px 68px" }}>
          {RAINBOW.map((c, i) => {
            const a1 = (i / RAINBOW.length) * Math.PI * 2, a2 = ((i + 1) / RAINBOW.length) * Math.PI * 2;
            return <path key={c} d={`M${60 + Math.cos(a1) * 54} ${68 + Math.sin(a1) * 54} A54 54 0 0 1 ${60 + Math.cos(a2) * 54} ${68 + Math.sin(a2) * 54}`} stroke={c} strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.9" />;
          })}
        </g>
      )}
      {!locked && shiny && (
        <g className={still ? "" : "buddy-aura"} fill="#FDE047">
          {[[14, 44, 5], [104, 40, 4], [20, 96, 3.5], [100, 98, 5], [86, 16, 3], [30, 16, 3.5]].map(([x, y, r], i) => <path key={i} d={SPARK(x, y, r)} />)}
        </g>
      )}

      <g transform={`translate(60 76) scale(${scale}) translate(-60 -76)`}>
        {!locked && supremo && (
          <g stroke="#B45309" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M32 66 C2 40 -2 70 10 82 C14 74 22 72 30 78 Z" fill="#FDE68A" />
            <path d="M88 66 C118 40 122 70 110 82 C106 74 98 72 90 78 Z" fill="#FDE68A" />
            <path d="M28 70 C18 60 10 62 8 70 M28 74 C20 68 14 70 12 76" fill="none" opacity="0.6" />
            <path d="M92 70 C102 60 110 62 112 70 M92 74 C100 68 106 70 108 76" fill="none" opacity="0.6" />
          </g>
        )}
        {/* sombra */}
        <ellipse cx="60" cy="108" rx="32" ry="5.5" fill={`url(#h${uid})`} />
        {showFeature && (ev ? eventBehind(species.feature, shape.arm, still) : behind(species.feature, c2))}
        {/* orelhas e braços (atrás do corpo) */}
        {earsArt(ears, shape.top, shape.ear, c1, line, locked ? "#1E293B" : lighten("#FB7185", 0.35))}
        <g fill={`url(#l${uid})`} stroke={line} strokeWidth="2">
          <ellipse cx={60 - shape.arm} cy="80" rx="6.5" ry="9.5" transform={`rotate(24 ${60 - shape.arm} 80)`} />
          <ellipse cx={60 + shape.arm} cy="80" rx="6.5" ry="9.5" transform={`rotate(-24 ${60 + shape.arm} 80)`} />
        </g>
        {tuft && <path d={`M58 ${shape.top + 2} C54 ${shape.top - 8} 62 ${shape.top - 14} 66 ${shape.top - 9} C62 ${shape.top - 10} 60 ${shape.top - 6} 62 ${shape.top + 1}`} fill={c1} stroke={line} strokeWidth="2" strokeLinejoin="round" />}
        {/* corpo */}
        <path d={shape.d} fill={`url(#b${uid})`} />
        <g clipPath={`url(#c${uid})`}>
          {!locked && patternArt(pers.pattern, shape.top, darken(c2, 0.15))}
          <path d={shape.d} fill={`url(#s${uid})`} />
          {!locked && <ellipse cx="60" cy="91" rx="21" ry="15" fill={lighten(c1, 0.55)} opacity="0.75" />}
          {!locked && !plainBelly && bellyMark(species.family, darken(c2, 0.1))}
        </g>
        <path d={shape.d} fill="none" stroke={line} strokeWidth="2.2" />
        {/* brilho */}
        {!locked && <ellipse cx="42" cy={Math.max(46, shape.top + 12)} rx="8.5" ry="4.2" fill="#FFFFFF" opacity="0.55" transform={`rotate(-28 42 ${Math.max(46, shape.top + 12)})`} />}
        {/* pés com almofadinhas */}
        {[46, 74].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="104" rx="9.5" ry="5.5" fill={`url(#l${uid})`} stroke={line} strokeWidth="2" />
            {!locked && [-4, 0, 4].map((d) => <circle key={d} cx={x + d} cy={d === 0 ? 102.4 : 103.4} r="1.3" fill={lighten(c1, 0.6)} />)}
          </g>
        ))}

        {!locked && (
          <g>
            {/* bochechas */}
            {[34, 86].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="79" rx="6.5" ry="3.8" fill="#FB7185" opacity="0.5" />
                <path d={`M${x - 3} 80 L${x - 1.5} 77.5 M${x} 80 L${x + 1.5} 77.5 M${x + 3} 80 L${x + 4.5} 77.5`} stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.6" />
              </g>
            ))}
            {faceArt(pers.face, stage, iris, lid, still ? "" : "buddy-blink")}
          </g>
        )}
        {locked && <text x="60" y="82" textAnchor="middle" fontSize="26" fontWeight="900" fill="#64748B">?</text>}
        {showFeature && !ev && (
          <g transform={ON_TOP.includes(species.feature) ? `translate(0 ${topShift})` : undefined}>{front(species.feature, c1, c2)}</g>
        )}
        {ev && (
          <g>
            {eventBody(species.feature, shape.arm, still)}
            <g transform={`translate(0 ${topShift})`}>{eventHead(species.feature, still)}</g>
          </g>
        )}
      </g>
    </svg>
  );
}

/** Partes desenhadas atrás do corpo (asas, anéis, chamas…). */
function behind(f: Feature, c2: string): ReactNode {
  switch (f) {
    case "wings": return <g opacity="0.85"><path d="M30 64 C6 50 4 76 22 84 Z" fill="#5EEAD4" /><path d="M90 64 C114 50 116 76 98 84 Z" fill="#5EEAD4" /></g>;
    case "flame": return <g><path d="M28 70 C8 56 14 34 26 44 C22 54 34 58 32 70 Z" fill="#F97316" /><path d="M92 70 C112 56 106 34 94 44 C98 54 86 58 88 70 Z" fill="#F97316" /></g>;
    case "book": return <g><path d="M30 70 L4 56 L8 88 L30 92 Z" fill="#FFF1F2" stroke="#9F1239" strokeWidth="2" /><path d="M90 70 L116 56 L112 88 L90 92 Z" fill="#FFF1F2" stroke="#9F1239" strokeWidth="2" /></g>;
    case "comet": return <path d="M28 60 C10 64 2 72 -4 84 C12 78 20 78 30 80 Z" fill="#93C5FD" opacity="0.8" />;
    case "galaxy": return <ellipse cx="60" cy="74" rx="52" ry="14" fill="none" stroke="#C4B5FD" strokeWidth="3" opacity="0.7" transform="rotate(-14 60 74)" />;
    case "sun": return <g stroke="#FDBA74" strokeWidth="5" strokeLinecap="round">{Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <line key={i} x1={60 + Math.cos(a) * 44} y1={72 + Math.sin(a) * 40} x2={60 + Math.cos(a) * 54} y2={72 + Math.sin(a) * 48} />; })}</g>;
    case "ring": return <ellipse cx="60" cy="72" rx="50" ry="11" fill="none" stroke={c2} strokeWidth="4" opacity="0.55" transform="rotate(-10 60 72)" />;
    default: return null;
  }
}

/** Acessórios desenhados na frente/por cima. */
function front(f: Feature, c1: string, c2: string): ReactNode {
  switch (f) {
    case "glasses": return <g fill="none" stroke={INK} strokeWidth="2.6"><circle cx="48" cy="66" r="10" /><circle cx="72" cy="66" r="10" /><path d="M58 66 L62 66" /></g>;
    case "orbit": return <g><ellipse cx="60" cy="40" rx="20" ry="6" fill="none" stroke="#0E7490" strokeWidth="2" /><circle cx="42" cy="38" r="3.2" fill="#F0F9FF" /><circle cx="78" cy="42" r="3.2" fill="#F0F9FF" /><circle cx="60" cy="34" r="3.2" fill="#F0F9FF" /></g>;
    case "antenna": return <g><path d="M60 37 L60 22" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /><rect x="54" y="14" width="12" height="10" rx="2" fill="#22C55E" stroke={INK} strokeWidth="2" /><rect x="57.5" y="17.5" width="5" height="3" fill="#DCFCE7" /></g>;
    case "crystal": return <g><path d="M44 42 L40 22 L50 38 Z" fill="#DDD6FE" stroke="#6D28D9" strokeWidth="1.5" /><path d="M76 42 L80 22 L70 38 Z" fill="#DDD6FE" stroke="#6D28D9" strokeWidth="1.5" /></g>;
    case "apple": return <g><circle cx="60" cy="28" r="9" fill="#EF4444" /><path d="M60 20 L61 14" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" /><path d="M61 16 C66 12 70 14 70 14 C66 18 63 18 61 16 Z" fill="#22C55E" /></g>;
    case "halo": return <g><ellipse cx="60" cy="24" rx="17" ry="5" fill="none" stroke="#FDE68A" strokeWidth="4" /><path d="M48 24 C48 18 56 18 60 24 C64 30 72 30 72 24 C72 18 64 18 60 24 C56 30 48 30 48 24 Z" fill="none" stroke="#D97706" strokeWidth="2" /></g>;
    case "sprout": return <g><path d="M60 37 L60 26" stroke="#15803D" strokeWidth="3" strokeLinecap="round" /><path d="M60 28 C52 18 42 22 44 26 C48 30 56 30 60 28 Z" fill="#4ADE80" /><path d="M60 26 C68 14 78 18 76 22 C72 27 64 28 60 26 Z" fill="#22C55E" /></g>;
    case "mushroom": return <g><path d="M30 44 C32 20 88 20 90 44 Z" fill="#EF4444" /><circle cx="46" cy="32" r="4" fill="#FFF" /><circle cx="64" cy="28" r="5" fill="#FFF" /><circle cx="78" cy="38" r="3.5" fill="#FFF" /></g>;
    case "drop": return <path d="M60 14 C66 24 70 30 70 35 C70 41 65 44 60 44 C55 44 50 41 50 35 C50 30 54 24 60 14 Z" fill="#7DD3FC" stroke="#0369A1" strokeWidth="1.6" />;
    case "compass": return <g><circle cx="60" cy="88" r="9" fill="#FEF3C7" stroke="#92400E" strokeWidth="2" /><path d="M60 81 L63 88 L60 95 L57 88 Z" fill="#DC2626" /></g>;
    case "lava": return <g><path d="M40 42 C44 30 52 36 54 28 C58 36 66 26 70 34 C74 30 80 36 80 42 Z" fill="#F97316" /><path d="M50 38 C54 32 60 36 64 32 C66 36 70 36 72 40 Z" fill="#FDE047" /></g>;
    case "wings": return null;
    case "flowers": return <g>{[[42, 36], [60, 30], [78, 36]].map(([x, y], i) => <g key={i}>{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={x + Math.cos((a * Math.PI) / 180) * 4.5} cy={y + Math.sin((a * Math.PI) / 180) * 4.5} r="3.6" fill={i === 1 ? "#F9A8D4" : "#FDE68A"} />)}<circle cx={x} cy={y} r="2.6" fill="#F59E0B" /></g>)}</g>;
    case "scroll": return <g><rect x="46" y="80" width="28" height="14" rx="3" fill="#FEF9C3" stroke="#A16207" strokeWidth="1.8" /><path d="M51 85 L69 85 M51 89 L64 89" stroke="#A16207" strokeWidth="1.5" /></g>;
    case "owl": return <g><path d="M34 46 L30 28 L46 40 Z" fill={c2} /><path d="M86 46 L90 28 L74 40 Z" fill={c2} /><path d="M56 72 L60 77 L64 72 Z" fill="#F59E0B" /></g>;
    case "nemes": return <g><path d="M30 60 C30 34 90 34 90 60 L94 82 L82 70 L82 52 C74 44 46 44 38 52 L38 70 L26 82 Z" fill="#FBBF24" /><path d="M40 45 Q60 38 80 45 M37 51 Q60 43 83 51 M31 60 L38 60 M82 60 L89 60 M30 68 L38 68 M82 68 L90 68" stroke="#1D4ED8" strokeWidth="2.5" fill="none" /></g>;
    case "laurel": return <g fill="#65A30D">{[0, 1, 2, 3].map((i) => <ellipse key={`l${i}`} cx={38 + i * 5} cy={44 - i * 3} rx="4" ry="2.2" transform={`rotate(-35 ${38 + i * 5} ${44 - i * 3})`} />)}{[0, 1, 2, 3].map((i) => <ellipse key={`r${i}`} cx={82 - i * 5} cy={44 - i * 3} rx="4" ry="2.2" transform={`rotate(35 ${82 - i * 5} ${44 - i * 3})`} />)}</g>;
    case "helmet": return <g><path d="M28 58 C28 26 92 26 92 58 Z" fill="#94A3B8" stroke="#334155" strokeWidth="2" /><path d="M60 26 C60 18 70 12 74 14 C70 18 66 22 64 28" fill="#EF4444" /><rect x="40" y="52" width="40" height="6" rx="2" fill="#334155" /></g>;
    case "hourglass": return <g><rect x="50" y="18" width="20" height="3" rx="1.5" fill="#92400E" /><rect x="50" y="39" width="20" height="3" rx="1.5" fill="#92400E" /><path d="M52 21 L68 21 L60 30 L68 39 L52 39 L60 30 Z" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.5" /><path d="M55 37 L65 37 L60 32 Z" fill="#F59E0B" /></g>;
    case "quill": return <g><path d="M70 40 C82 20 96 14 98 16 C96 26 86 36 74 44 Z" fill="#FFFFFF" stroke="#BE185D" strokeWidth="1.5" /><path d="M74 44 L68 50" stroke={INK} strokeWidth="2" strokeLinecap="round" /></g>;
    case "letter": return <text x="60" y="95" textAnchor="middle" fontSize="16" fontWeight="900" fill="#FFFFFF" opacity="0.9">Aa</text>;
    case "bubble": return <g><path d="M78 16 H104 A6 6 0 0 1 110 22 V34 A6 6 0 0 1 104 40 H88 L82 46 L83 40 H78 A6 6 0 0 1 72 34 V22 A6 6 0 0 1 78 16 Z" fill="#FFFFFF" stroke="#0E7490" strokeWidth="1.8" /><circle cx="83" cy="28" r="2" fill="#0E7490" /><circle cx="91" cy="28" r="2" fill="#0E7490" /><circle cx="99" cy="28" r="2" fill="#0E7490" /></g>;
    case "beret": return <g><ellipse cx="56" cy="40" rx="26" ry="9" fill="#7E22CE" /><circle cx="56" cy="31" r="3" fill="#7E22CE" /></g>;
    case "book": return null;
    case "stars": return <g fill="#FFFFFF">{[[44, 50, 2], [76, 48, 1.6], [40, 88, 1.4], [82, 90, 2], [62, 96, 1.2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity="0.85" />)}</g>;
    case "comet": return <g><circle cx="60" cy="28" r="7" fill="#FDE68A" /><circle cx="60" cy="28" r="3.5" fill="#FFFFFF" /></g>;
    case "moon": return <path d="M64 14 A14 14 0 1 0 72 40 A11 11 0 1 1 64 14 Z" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />;
    case "sun": return <circle cx="60" cy="88" r="5" fill="#FDE047" opacity="0.9" />;
    case "galaxy": return <g><path d="M60 88 C66 84 70 90 64 94 C56 98 50 88 58 82 C68 76 78 90 68 98" stroke="#FFFFFF" strokeWidth="2" fill="none" opacity="0.8" /></g>;
    case "crown": return <g><path d="M40 40 L44 20 L52 32 L60 16 L68 32 L76 20 L80 40 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" /><circle cx="60" cy="32" r="3" fill="#EF4444" /><circle cx="48" cy="35" r="2" fill="#3B82F6" /><circle cx="72" cy="35" r="2" fill="#22C55E" /></g>;
    case "flame": return <path d="M60 12 C68 22 70 28 66 36 C64 30 60 30 60 36 C56 30 52 32 54 38 C48 30 50 20 60 12 Z" fill="#FB923C" stroke="#DC2626" strokeWidth="1.5" />;
    case "cap": return <g><path d="M30 38 L60 26 L90 38 L60 50 Z" fill="#1E293B" /><path d="M44 44 L44 52 C52 58 68 58 76 52 L76 44 L60 50 Z" fill="#334155" /><path d="M86 40 L86 54" stroke="#FBBF24" strokeWidth="2" /><circle cx="86" cy="56" r="2.6" fill="#FBBF24" /></g>;
    case "headphones": return <g><path d="M28 66 C26 34 94 34 92 66" stroke="#1E293B" strokeWidth="5" fill="none" strokeLinecap="round" /><rect x="20" y="58" width="12" height="20" rx="5" fill="#F43F5E" stroke="#1E293B" strokeWidth="2" /><rect x="88" y="58" width="12" height="20" rx="5" fill="#F43F5E" stroke="#1E293B" strokeWidth="2" /></g>;
    case "star": return <path d="M60 14 L65 26 L78 27 L68 35 L71 48 L60 41 L49 48 L52 35 L42 27 L55 26 Z" fill="#FDE047" stroke="#CA8A04" strokeWidth="1.8" strokeLinejoin="round" />;
    case "bow": return <g><path d="M60 40 C50 28 38 30 40 42 C42 50 54 46 60 40 Z" fill="#F43F5E" /><path d="M60 40 C70 28 82 30 80 42 C78 50 66 46 60 40 Z" fill="#F43F5E" /><circle cx="60" cy="40" r="4" fill="#BE123C" /></g>;
    case "scarf": return <g><path d="M30 84 C44 92 76 92 90 84 L90 92 C76 100 44 100 30 92 Z" fill="#F43F5E" /><path d="M70 92 L76 108 L66 108 L64 94 Z" fill="#E11D48" /><path d="M36 88 L36 94 M46 90 L46 96 M74 90 L74 96 M84 88 L84 94" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="2" /></g>;
    default: return <circle cx="60" cy="30" r="4" fill={c1} />;
  }
}


const EGG = "M60 12 C83 12 95 49 95 72 C95 95 79 107 60 107 C41 107 25 95 25 72 C25 49 37 12 60 12 Z";

/** Desenhos dentro da casca, um para cada ovo. */
function eggPattern(k: TierKey, e1: string, e2: string): ReactNode {
  const dark = darken(e2, 0.25);
  switch (k) {
    case "pingo":
      return (
        <g>
          <g fill="#FFFFFF" opacity="0.6">
            {[[70, 40, 5], [44, 56, 6.5], [74, 66, 4], [52, 86, 5], [80, 90, 3], [38, 78, 3], [58, 28, 3]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
          </g>
          {[[64, 52], [42, 92], [80, 78]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 5} C${x + 3} ${y - 1} ${x + 4} ${y + 1} ${x + 4} ${y + 2.5} C${x + 4} ${y + 5} ${x + 2} ${y + 6} ${x} ${y + 6} C${x - 2} ${y + 6} ${x - 4} ${y + 5} ${x - 4} ${y + 2.5} C${x - 4} ${y + 1} ${x - 3} ${y - 1} ${x} ${y - 5} Z`} fill={darken(e2, 0.05)} opacity="0.55" />
          ))}
        </g>
      );
    case "broto":
      return (
        <g>
          <path d="M20 70 Q30 62 40 70 T60 70 T80 70 T100 70 L100 80 Q90 88 80 80 T60 80 T40 80 T20 80 Z" fill={dark} opacity="0.35" />
          {[32, 52, 72, 90].map((x, i) => (
            <path key={i} d={`M${x} ${i % 2 ? 60 : 92} c-6 -3 -6 -9 0 -11 c6 2 6 8 0 11 Z`} fill="#FFFFFF" opacity="0.55" />
          ))}
          <g fill="#FFFFFF" opacity="0.5">{[[46, 40, 2.4], [72, 46, 2], [60, 98, 2.2]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>
        </g>
      );
    case "estrela":
      return (
        <g>
          <path d="M20 64 L28 56 L36 64 L44 56 L52 64 L60 56 L68 64 L76 56 L84 64 L92 56 L100 64 L100 72 L92 64 L84 72 L76 64 L68 72 L60 64 L52 72 L44 64 L36 72 L28 64 L20 72 Z" fill="#FFFFFF" opacity="0.75" />
          <g fill="#FFFFFF">{[[48, 38, 6], [72, 32, 4], [46, 88, 4.5], [74, 86, 6], [60, 98, 3]].map(([x, y, r], i) => <path key={i} d={SPARK(x, y, r)} opacity="0.85" />)}</g>
          <g fill={dark} opacity="0.35">{[[66, 44, 2], [38, 50, 1.6], [84, 50, 1.6], [58, 80, 1.8]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}</g>
        </g>
      );
    case "cometa":
      return (
        <g>
          <path d="M30 92 C44 78 60 62 78 44" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" opacity="0.22" />
          <path d="M36 86 C48 74 62 60 78 44" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.55" />
          <circle cx="79" cy="43" r="7" fill="#FFFFFF" />
          <circle cx="79" cy="43" r="3.5" fill={lighten(e1, 0.4)} />
          <g>
            <circle cx="46" cy="44" r="6" fill={dark} opacity="0.55" />
            <ellipse cx="46" cy="44" rx="10" ry="2.6" fill="none" stroke="#FFFFFF" strokeWidth="1.4" opacity="0.75" transform="rotate(-18 46 44)" />
          </g>
          <g fill="#FFFFFF">{[[66, 82, 2.2], [52, 98, 1.6], [82, 70, 1.6], [40, 70, 1.4], [62, 30, 1.6]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity="0.85" />)}</g>
        </g>
      );
    case "coroa":
      return (
        <g>
          <rect x="20" y="64" width="80" height="10" fill="#FFFFFF" opacity="0.65" />
          <path d="M20 64 L100 64 M20 74 L100 74" stroke={dark} strokeWidth="1.4" opacity="0.6" />
          {[["#EF4444", 36], ["#3B82F6", 48], ["#22C55E", 60], ["#3B82F6", 72], ["#EF4444", 84]].map(([c, x], i) => (
            <g key={i}><circle cx={x as number} cy="69" r="3.2" fill={c as string} stroke={dark} strokeWidth="0.8" /><circle cx={(x as number) - 1} cy="68" r="1" fill="#FFFFFF" opacity="0.8" /></g>
          ))}
          <path d="M44 56 L47 40 L54 49 L60 34 L66 49 L73 40 L76 56 Z" fill="#FFFFFF" stroke={dark} strokeWidth="1.4" strokeLinejoin="round" opacity="0.9" />
          <circle cx="60" cy="48" r="2.6" fill="#EF4444" />
          <g fill="#FFFFFF" opacity="0.5">{[[40, 88, 3], [60, 92, 3.5], [80, 88, 3]].map(([x, y, r], i) => <path key={i} d={SPARK(x, y, r)} />)}</g>
        </g>
      );
    case "supremo":
      return (
        <g>
          <g stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" fill="none">
            <path d="M60 12 L40 46 L60 70 L80 46 Z M40 46 L25 72 L60 70 L95 72 L80 46 M25 72 L60 107 L95 72" />
          </g>
          {[["#F43F5E", 40], ["#FDE047", 52], ["#FFFFFF", 60], ["#38BDF8", 68], ["#A855F7", 80]].map(([c, x], i) => (
            <path key={i} d={`M${x} 64 L${(x as number) + 3.5} 68.5 L${x} 73 L${(x as number) - 3.5} 68.5 Z`} fill={c as string} stroke="#FFFFFF" strokeWidth="0.8" />
          ))}
          <g fill="#FFFFFF">{[[48, 42, 5], [72, 50, 6], [50, 86, 4], [74, 90, 3.5], [60, 28, 3.5]].map(([x, y, r], i) => <path key={i} d={SPARK(x, y, r)} />)}</g>
        </g>
      );
    default:
      return null;
  }
}

/** Ovo de cada tempo de sessão, num ninho. progress (0–1) faz rachaduras aparecerem. */
export function EggArt({ tier, progress = 0, size = 120, className = "", still = false, locked = false }: { tier: TierKey | null; progress?: number; size?: number; className?: string; still?: boolean; locked?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const t = tierByKey(tier);
  const [e1, e2] = locked ? ["#334155", "#1E293B"] : t ? t.colors : ["#F1F5F9", "#94A3B8"];
  const p = Math.max(0, Math.min(1, progress));
  const wobble = !still && p >= 0.85;
  const k = locked ? null : t?.key;
  const line = locked ? "#0F172A" : k === "supremo" ? "#6D28D9" : darken(e2, 0.35);
  const nest = locked ? ["#334155", "#1E293B"] : ["#C08457", "#7C4A26"];
  const crack = (d: string) => (
    <g>
      <path d={d} stroke={INK} strokeWidth="2.4" fill="none" strokeLinejoin="round" strokeLinecap="round" opacity="0.75" />
      <path d={d} stroke="#FFFFFF" strokeWidth="0.9" fill="none" strokeLinejoin="round" opacity="0.6" transform="translate(0.8 -0.8)" />
    </g>
  );
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={`${wobble ? "egg-wobble" : still ? "" : "buddy-float"} ${className}`} role="img" aria-label={t ? t.label : "Ovo"}>
      <defs>
        <linearGradient id={`e${uid}`} x1="0" y1="0" x2="1" y2="1">
          {k === "supremo"
            ? RAINBOW.map((c, i) => <stop key={c} offset={i / (RAINBOW.length - 1)} stopColor={c} />)
            : [<stop key="a" offset="0" stopColor={locked ? e1 : lighten(e1, 0.2)} />, <stop key="b" offset="0.55" stopColor={e1} />, <stop key="c" offset="1" stopColor={e2} />]}
        </linearGradient>
        <radialGradient id={`i${uid}`} cx="0.36" cy="0.28" r="0.75">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={locked ? 0 : 0.45} />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.22" />
        </radialGradient>
        <radialGradient id={`g${uid}`} cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor={k === "supremo" ? "#F0ABFC" : e2} stopOpacity={locked ? 0 : k === "supremo" || k === "coroa" ? 0.7 : 0.2 + p * 0.4} />
          <stop offset="1" stopColor={e2} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`n${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={nest[0]} />
          <stop offset="1" stopColor={nest[1]} />
        </linearGradient>
        <clipPath id={`c${uid}`}><path d={EGG} /></clipPath>
      </defs>
      <circle cx="60" cy="64" r="56" fill={`url(#g${uid})`} />
      {k === "supremo" && (
        <g className={still ? "" : "buddy-spin"} style={{ transformOrigin: "60px 62px" }} fill="#FDE047">
          {[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * Math.PI * 2; return <path key={i} d={SPARK(60 + Math.cos(a) * 50, 62 + Math.sin(a) * 50, i % 2 ? 3 : 4.5)} opacity="0.9" />; })}
        </g>
      )}
      <ellipse cx="60" cy="112" rx="36" ry="4.5" fill="#000" opacity="0.2" />
      {/* fundo do ninho */}
      <ellipse cx="60" cy="102" rx="36" ry="9" fill={nest[1]} stroke={locked ? "#0F172A" : "#5B3416"} strokeWidth="1.6" />
      {/* casca */}
      <path d={EGG} fill={`url(#e${uid})`} />
      <g clipPath={`url(#c${uid})`}>
        {k && eggPattern(k, e1, e2)}
        <path d={EGG} fill={`url(#i${uid})`} />
      </g>
      <path d={EGG} fill="none" stroke={line} strokeWidth="2.2" />
      {k === "broto" && (
        <g stroke="#14532D" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M60 13 C60 8 59 5 61 1" fill="none" strokeLinecap="round" />
          <path d="M60 6 C51 -1 43 4 46 9 C50 12 56 10 60 6 Z" fill="#4ADE80" />
          <path d="M61 4 C68 -3 77 1 74 6 C70 9 64 8 61 4 Z" fill="#22C55E" />
        </g>
      )}
      {/* brilhos */}
      {!locked && (
        <g fill="#FFFFFF">
          <path d="M42 36 C46 26 52 21 57 20" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="4.5" strokeLinecap="round" fill="none" />
          <circle cx="39" cy="45" r="2.2" opacity="0.8" />
          <path d="M88 70 C88 82 84 92 76 99" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      )}
      {locked && <text x="60" y="76" textAnchor="middle" fontSize="24" fontWeight="900" fill="#64748B">?</text>}
      {p >= 0.45 && crack("M40 58 L48 64 L44 70 L52 74")}
      {p >= 0.75 && crack("M70 44 L64 52 L72 56 L66 64")}
      {p >= 0.92 && crack("M56 88 L62 82 L66 90 L74 84")}
      {/* borda da frente do ninho */}
      <path d="M22 98 Q60 118 98 98 Q99 108 60 114 Q21 108 22 98 Z" fill={`url(#n${uid})`} stroke={locked ? "#0F172A" : "#5B3416"} strokeWidth="1.6" strokeLinejoin="round" />
      {!locked && (
        <g stroke="#F5D0A9" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" fill="none">
          <path d="M28 102 Q36 108 44 106 M48 108 Q58 112 68 108 M74 106 Q84 108 92 102" />
          <path d="M34 106 L40 102 M56 111 L62 107 M80 107 L86 103" opacity="0.6" />
        </g>
      )}
    </svg>
  );
}