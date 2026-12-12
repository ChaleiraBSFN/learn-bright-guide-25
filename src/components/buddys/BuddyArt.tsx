import { useId, type ReactNode } from "react";
import { FAMILIES, type Family, type Feature, type Species, type StageKey } from "@/lib/buddys";

const INK = "#1E293B";

interface Props {
  species: Species;
  stage?: StageKey;
  locked?: boolean;
  size?: number;
  className?: string;
  /** sem animação de flutuar/piscar */
  still?: boolean;
}

/** Desenho de um Buddy. Filhote é menor e de olhos grandes; Jovem ganha o acessório; Mestre ganha aura. */
export function BuddyArt({ species, stage = "jovem", locked = false, size = 120, className = "", still = false }: Props) {
  const uid = useId().replace(/:/g, "");
  const [c1, c2] = locked ? ["#334155", "#1E293B"] : species.colors;
  const scale = stage === "filhote" ? 0.8 : stage === "jovem" ? 0.92 : 1;
  const eye = stage === "filhote" ? { rx: 8.5, ry: 9.5, p: 4.8 } : { rx: 7, ry: 8, p: 4.2 };
  const showFeature = !locked && (stage !== "filhote" || species.feature === "glasses");
  const aura = !locked && stage === "mestre";
  const famColor = FAMILIES[species.family].color;

  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={`${still ? "" : "buddy-float"} ${className}`} role="img" aria-label={locked ? "???" : species.name}>
      <defs>
        <linearGradient id={`b${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
        <radialGradient id={`a${uid}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={famColor} stopOpacity="0.55" />
          <stop offset="1" stopColor={famColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {aura && (
        <g className={still ? "" : "buddy-aura"}>
          <circle cx="60" cy="68" r="56" fill={`url(#a${uid})`} />
          {[[18, 30], [100, 26], [12, 86], [106, 92], [60, 10]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y - 4} L${x + 1.2} ${y - 1.2} L${x + 4} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 4} L${x - 1.2} ${y + 1.2} L${x - 4} ${y} L${x - 1.2} ${y - 1.2} Z`} fill="#FFFFFF" opacity="0.85" />
          ))}
        </g>
      )}

      <g transform={`translate(60 76) scale(${scale}) translate(-60 -76)`}>
        {/* sombra */}
        <ellipse cx="60" cy="108" rx="30" ry="4.5" fill="#000" opacity="0.18" />
        {showFeature && behind(species.feature, c2)}
        {/* pés e braços */}
        <ellipse cx="46" cy="102" rx="9" ry="5" fill={c2} />
        <ellipse cx="74" cy="102" rx="9" ry="5" fill={c2} />
        <ellipse cx="25" cy="76" rx="6" ry="9" fill={c2} transform="rotate(20 25 76)" />
        <ellipse cx="95" cy="76" rx="6" ry="9" fill={c2} transform="rotate(-20 95 76)" />
        {/* corpo */}
        <path d="M60 36 C87 36 97 53 97 72 C97 93 82 104 60 104 C38 104 23 93 23 72 C23 53 33 36 60 36 Z" fill={`url(#b${uid})`} />
        <path d="M44 44 C50 40 58 39 64 40" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" fill="none" />
        <ellipse cx="60" cy="86" rx="22" ry="13" fill="#FFFFFF" opacity={locked ? 0.05 : 0.28} />

        {!locked && (
          <g>
            <g className={still ? "" : "buddy-blink"} style={{ transformOrigin: "60px 66px" }}>
              <ellipse cx="48" cy="66" rx={eye.rx} ry={eye.ry} fill="#FFFFFF" />
              <ellipse cx="72" cy="66" rx={eye.rx} ry={eye.ry} fill="#FFFFFF" />
              <circle cx="48.8" cy="67.2" r={eye.p} fill={INK} />
              <circle cx="72.8" cy="67.2" r={eye.p} fill={INK} />
              <circle cx="50.4" cy="65" r="1.7" fill="#FFFFFF" />
              <circle cx="74.4" cy="65" r="1.7" fill="#FFFFFF" />
            </g>
            <ellipse cx="37" cy="78" rx="5.5" ry="3.2" fill="#FB7185" opacity="0.45" />
            <ellipse cx="83" cy="78" rx="5.5" ry="3.2" fill="#FB7185" opacity="0.45" />
            <path d="M54 79 Q60 85 66 79" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </g>
        )}
        {locked && <text x="60" y="80" textAnchor="middle" fontSize="26" fontWeight="900" fill="#64748B">?</text>}
        {showFeature && front(species.feature, c1, c2)}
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
    case "nemes": return <g><path d="M30 60 C30 34 90 34 90 60 L94 82 L82 70 L82 52 C74 44 46 44 38 52 L38 70 L26 82 Z" fill="#FBBF24" /><path d="M36 52 L84 52 M33 60 L87 60 M31 68 L89 68" stroke="#1D4ED8" strokeWidth="2.5" /></g>;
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
    default: return <circle cx="60" cy="30" r="4" fill={c1} />;
  }
}

/** Ovo que vai rachando conforme esquenta (progress 0–1). */
export function EggArt({ family, progress, size = 120, className = "", still = false }: { family: Family | null; progress: number; size?: number; className?: string; still?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const [e1, e2] = family ? FAMILIES[family].egg : ["#F1F5F9", "#94A3B8"];
  const p = Math.max(0, Math.min(1, progress));
  const wobble = !still && p >= 0.8;
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={`${wobble ? "egg-wobble" : still ? "" : "buddy-float"} ${className}`} role="img" aria-label="Ovo">
      <defs>
        <linearGradient id={`e${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={e1} />
          <stop offset="1" stopColor={e2} />
        </linearGradient>
        <radialGradient id={`g${uid}`} cx="0.5" cy="0.55" r="0.5">
          <stop offset="0" stopColor={e2} stopOpacity={0.15 + p * 0.45} />
          <stop offset="1" stopColor={e2} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="64" r="56" fill={`url(#g${uid})`} />
      <ellipse cx="60" cy="108" rx="26" ry="4.5" fill="#000" opacity="0.18" />
      <path d="M60 14 C82 14 94 50 94 72 C94 94 79 106 60 106 C41 106 26 94 26 72 C26 50 38 14 60 14 Z" fill={`url(#e${uid})`} />
      <path d="M44 34 C48 26 54 22 58 21" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="4" strokeLinecap="round" fill="none" />
      <g fill="#FFFFFF" opacity="0.45">
        <circle cx="72" cy="46" r="5" /><circle cx="44" cy="70" r="6.5" /><circle cx="70" cy="84" r="4" /><circle cx="80" cy="66" r="2.6" />
      </g>
      {family === "constelacao" && <g fill="#FFFFFF">{[[50, 40], [70, 60], [46, 86], [76, 90]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" />)}</g>}
      {p >= 0.45 && <path d="M40 58 L48 64 L44 70 L52 74" stroke="#1E293B" strokeWidth="2" fill="none" strokeLinejoin="round" opacity="0.7" />}
      {p >= 0.75 && <path d="M70 44 L64 52 L72 56 L66 64" stroke="#1E293B" strokeWidth="2" fill="none" strokeLinejoin="round" opacity="0.7" />}
      {p >= 0.92 && <path d="M56 88 L62 82 L66 90 L74 84" stroke="#1E293B" strokeWidth="2" fill="none" strokeLinejoin="round" opacity="0.7" />}
    </svg>
  );
}
