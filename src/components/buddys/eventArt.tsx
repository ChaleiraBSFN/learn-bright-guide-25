import type { ReactNode } from "react";
import type { Feature } from "@/lib/buddys";

/**
 * Arte dos Buddys de evento: acessórios próprios (cabeça e corpo), coisas atrás do corpo e uma aura
 * animada por evento. As animações usam classes de src/index.css e param com `still` ou com
 * "prefers-reduced-motion". Coordenadas no viewBox 120×120 do BuddyArt.
 */

const INK = "#1E293B";

export const EVENT_FEATURES: Feature[] = ["santa", "fireworks", "carnival", "bunny", "junina", "balloons", "witch", "cake"];
export const isEventFeature = (f: Feature) => EVENT_FEATURES.includes(f);

const anim = (still: boolean, cls: string, delay = 0, dur?: number) =>
  still ? {} : { className: cls, style: { animationDelay: `${delay}s`, ...(dur ? { animationDuration: `${dur}s` } : {}) } };

const star = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.29} ${y - r * 0.4} L${x + r * 0.95} ${y - r * 0.31} L${x + r * 0.47} ${y + r * 0.15} L${x + r * 0.59} ${y + r * 0.81} L${x} ${y + r * 0.5} L${x - r * 0.59} ${y + r * 0.81} L${x - r * 0.47} ${y + r * 0.15} L${x - r * 0.95} ${y - r * 0.31} L${x - r * 0.29} ${y - r * 0.4} Z`;

/** Floco de neve de 6 pontas. */
function flake(x: number, y: number, r: number, key: number, still: boolean, delay: number) {
  return (
    <g key={key} {...anim(still, "event-fall", delay, 5.5)}>
      <g stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.95">
        {[0, 60, 120].map((a) => {
          const c = Math.cos((a * Math.PI) / 180) * r, s = Math.sin((a * Math.PI) / 180) * r;
          return <line key={a} x1={x - c} y1={y - s} x2={x + c} y2={y + s} />;
        })}
      </g>
    </g>
  );
}

/** Aura do evento: brilho dourado + partículas próprias. Fica atrás de tudo. */
export function eventAura(f: Feature, uid: string, still: boolean): ReactNode {
  const glow = (
    <g {...anim(still, "buddy-aura")}>
      <circle cx="60" cy="68" r="56" fill={`url(#ev${uid})`} />
      <circle cx="60" cy="68" r="53" fill="none" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="2 5" opacity="0.7" />
    </g>
  );
  let parts: ReactNode = null;
  switch (f) {
    case "santa":
      parts = [[14, 20, 4], [32, 8, 3], [96, 14, 4.5], [108, 40, 3], [10, 58, 3.5], [104, 74, 3], [22, 92, 2.5], [86, 6, 2.5]]
        .map(([x, y, r], i) => flake(x, y, r, i, still, i * 0.6));
      break;
    case "fireworks":
      parts = [[18, 24, "#F43F5E"], [100, 20, "#38BDF8"], [12, 74, "#FACC15"], [106, 70, "#A78BFA"]].map(([x, y, c], i) => (
        <g key={i} {...anim(still, "event-burst", i * 0.5, 2.2)}>
          <g stroke={c as string} strokeWidth="1.8" strokeLinecap="round">
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2;
              return <line key={k} x1={(x as number) + Math.cos(a) * 3} y1={(y as number) + Math.sin(a) * 3} x2={(x as number) + Math.cos(a) * 9} y2={(y as number) + Math.sin(a) * 9} />;
            })}
          </g>
          <circle cx={x as number} cy={y as number} r="1.8" fill="#FFFFFF" />
        </g>
      ));
      break;
    case "carnival": {
      const colors = ["#F43F5E", "#FACC15", "#22C55E", "#38BDF8", "#A855F7", "#FB923C"];
      parts = (
        <g>
          <path d="M6 30 C20 18 26 42 40 28 S58 22 64 12" stroke="#38BDF8" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.8" />
          <path d="M116 36 C104 26 98 48 86 36 S70 30 66 18" stroke="#F43F5E" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.8" />
          {[[14, 12], [30, 50], [102, 10], [108, 56], [8, 86], [96, 96], [52, 6], [80, 26]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="4" height="2.4" rx="0.6" fill={colors[i % colors.length]} transform={`rotate(${i * 37} ${x + 2} ${y + 1})`} {...anim(still, "event-fall", i * 0.45, 4.5)} />
          ))}
        </g>
      );
      break;
    }
    case "bunny":
      parts = [[14, 30, "#FBCFE8"], [104, 26, "#BAE6FD"], [10, 82, "#FDE68A"], [108, 84, "#BBF7D0"]].map(([x, y, c], i) => (
        <g key={i} {...anim(still, "event-sway", i * 0.7, 3.2)}>
          <ellipse cx={x as number} cy={y as number} rx="5" ry="6.5" fill={c as string} stroke="#FFFFFF" strokeWidth="1" />
          <path d={`M${(x as number) - 5} ${y} L${(x as number) - 2} ${(y as number) - 2} L${x} ${y} L${(x as number) + 2} ${(y as number) - 2} L${(x as number) + 5} ${y}`} stroke="#FFFFFF" strokeWidth="1" fill="none" />
        </g>
      ));
      break;
    case "junina": {
      const flags = ["#F43F5E", "#FACC15", "#22C55E", "#38BDF8", "#A855F7", "#FB923C", "#F43F5E", "#FACC15", "#22C55E"];
      parts = (
        <g>
          <path d="M2 14 Q60 40 118 14" stroke="#78350F" strokeWidth="1" fill="none" />
          {flags.map((c, i) => {
            const t = (i + 0.5) / flags.length, x = 2 + t * 116, y = 14 + 4 * 26 * t * (1 - t);
            return <path key={i} d={`M${x - 4.5} ${y} L${x + 4.5} ${y} L${x} ${y + 9} Z`} fill={c} {...anim(still, "event-sway", i * 0.2, 2.6)} style={still ? undefined : { transformOrigin: `${x}px ${y}px`, animationDelay: `${i * 0.2}s` }} />;
          })}
        </g>
      );
      break;
    }
    case "balloons":
      parts = [[12, 30, "#FACC15"], [106, 46, "#22C55E"], [16, 92, "#F43F5E"], [102, 100, "#A855F7"]].map(([x, y, c], i) => (
        <path key={i} d={star(x as number, y as number, 4)} fill={c as string} {...anim(still, "event-burst", i * 0.6, 2.6)} />
      ));
      break;
    case "witch":
      parts = (
        <g>
          <path d="M98 10 A9 9 0 1 0 108 24 A7 7 0 1 1 98 10 Z" fill="#FEF9C3" opacity="0.9" />
          {[[16, 22], [92, 40], [10, 66]].map(([x, y], i) => (
            <g key={i} {...anim(still, "event-flap", i * 0.4, 0.9)} style={still ? undefined : { transformOrigin: `${x}px ${y}px`, animationDelay: `${i * 0.4}s` }}>
              <path d={`M${x} ${y} C${x - 4} ${y - 5} ${x - 9} ${y - 3} ${x - 11} ${y + 1} C${x - 8} ${y} ${x - 6} ${y + 2} ${x - 5} ${y + 3} C${x - 3} ${y + 1} ${x - 1} ${y + 2} ${x} ${y + 3} C${x + 1} ${y + 2} ${x + 3} ${y + 1} ${x + 5} ${y + 3} C${x + 6} ${y + 2} ${x + 8} ${y} ${x + 11} ${y + 1} C${x + 9} ${y - 3} ${x + 4} ${y - 5} ${x} ${y} Z`} fill="#312E81" />
              <circle cx={x - 1.3} cy={y + 0.5} r="0.6" fill="#FDE047" /><circle cx={x + 1.3} cy={y + 0.5} r="0.6" fill="#FDE047" />
            </g>
          ))}
        </g>
      );
      break;
    case "cake":
      parts = [[14, 34, "#F9A8D4"], [104, 30, "#93C5FD"], [12, 84, "#FDE68A"], [106, 88, "#C4B5FD"]].map(([x, y, c], i) => (
        <g key={i} {...anim(still, "event-sway", i * 0.5, 3)}>
          <rect x={(x as number) - 2} y={y as number} width="4" height="10" rx="1" fill={c as string} />
          <path d={`M${x} ${(y as number) - 6} C${(x as number) + 2.5} ${(y as number) - 3} ${(x as number) + 1.5} ${(y as number) - 0.5} ${x} ${(y as number) - 0.5} C${(x as number) - 1.5} ${(y as number) - 0.5} ${(x as number) - 2.5} ${(y as number) - 3} ${x} ${(y as number) - 6} Z`} fill="#FB923C" {...anim(still, "event-flicker", i * 0.3, 0.8)} />
        </g>
      ));
      break;
  }
  return <g>{glow}{parts}</g>;
}

/** Partes atrás do corpo. */
export function eventBehind(f: Feature, arm: number, still: boolean): ReactNode {
  switch (f) {
    case "balloons": {
      const hx = 60 + arm + 2;
      return (
        <g>
          {[[hx - 10, 16, "#F43F5E"], [hx + 4, 10, "#38BDF8"], [hx + 14, 26, "#FACC15"]].map(([x, y, c], i) => (
            <g key={i} {...anim(still, "event-sway", i * 0.5, 3.4)} style={still ? undefined : { transformOrigin: `${hx}px 86px`, animationDelay: `${i * 0.5}s` }}>
              <path d={`M${x} ${(y as number) + 11} Q${(x as number) + 2} ${((y as number) + 86) / 2} ${hx} 86`} stroke="#64748B" strokeWidth="0.9" fill="none" />
              <ellipse cx={x as number} cy={y as number} rx="8" ry="10" fill={c as string} stroke={INK} strokeOpacity="0.35" strokeWidth="1" />
              <ellipse cx={(x as number) - 3} cy={(y as number) - 4} rx="2" ry="3" fill="#FFFFFF" opacity="0.6" />
              <path d={`M${(x as number) - 2} ${(y as number) + 10} L${(x as number) + 2} ${(y as number) + 10} L${x} ${(y as number) + 12.5} Z`} fill={c as string} />
            </g>
          ))}
        </g>
      );
    }
    case "carnival":
      // pluma da máscara saindo por trás da cabeça
      return <g><path d="M84 46 C96 26 108 22 110 24 C106 34 98 44 88 52 Z" fill="#A855F7" /><path d="M86 46 C98 30 104 28 106 30" stroke="#F0ABFC" strokeWidth="1.4" fill="none" /></g>;
    default: return null;
  }
}

/** Acessórios da cabeça (sobem e descem com a altura do corpo). */
export function eventHead(f: Feature, still: boolean): ReactNode {
  switch (f) {
    case "santa":
      return (
        <g>
          <path d="M34 42 C36 22 56 10 74 14 C86 16 92 24 94 32 C88 28 82 28 80 34 L84 42 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M50 22 C58 16 70 16 76 20" stroke="#FCA5A5" strokeWidth="2" fill="none" opacity="0.6" />
          <rect x="30" y="38" width="58" height="9" rx="4.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {[36, 44, 52, 60, 68, 76, 82].map((x) => <circle key={x} cx={x} cy={42.5} r="1.2" fill="#E2E8F0" />)}
          <circle cx="95" cy="34" r="5.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          {/* azevinho */}
          <path d="M40 38 C36 33 30 34 30 34 C33 37 34 39 40 38 Z M40 38 C38 32 41 28 41 28 C43 32 43 35 40 38 Z" fill="#16A34A" />
          <circle cx="41" cy="38" r="1.8" fill="#EF4444" /><circle cx="38.5" cy="39.5" r="1.5" fill="#EF4444" />
        </g>
      );
    case "fireworks":
      return (
        <g transform="rotate(-10 60 30)">
          <path d="M46 40 L60 8 L74 40 Z" fill="#FACC15" stroke="#A16207" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M51 30 L69 30 M48.5 36 L71.5 36 M55 20 L65 20" stroke="#7C3AED" strokeWidth="2.4" />
          <ellipse cx="60" cy="40" rx="15" ry="3.2" fill="#F43F5E" />
          <path d={star(60, 6, 5.5)} fill="#FDE047" stroke="#CA8A04" strokeWidth="1" {...anim(still, "event-burst", 0, 1.8)} />
        </g>
      );
    case "bunny":
      return (
        <g>
          {[[-1, 46], [1, 74]].map(([dir, x]) => (
            <g key={x} transform={`rotate(${dir * 10} ${x} 40)`}>
              <path d={`M${x - 8} 42 C${x - 12} 22 ${x - 8} 2 ${x} 2 C${x + 8} 2 ${x + 12} 22 ${x + 8} 42 Z`} fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.6" />
              <path d={`M${x - 4} 38 C${x - 6} 24 ${x - 4} 8 ${x} 8 C${x + 4} 8 ${x + 6} 24 ${x + 4} 38 Z`} fill="#F9A8D4" />
            </g>
          ))}
          <path d="M60 40 C54 34 46 35 47 41 C48 46 56 44 60 40 Z M60 40 C66 34 74 35 73 41 C72 46 64 44 60 40 Z" fill="#FACC15" />
          <circle cx="60" cy="40" r="2.6" fill="#EAB308" />
        </g>
      );
    case "junina":
      return (
        <g>
          <ellipse cx="60" cy="40" rx="36" ry="7" fill="#FDE68A" stroke="#A16207" strokeWidth="1.6" />
          <path d="M40 40 C40 22 80 22 80 40 Z" fill="#FCD34D" stroke="#A16207" strokeWidth="1.6" />
          <path d="M41 36 C50 33 70 33 79 36" stroke="#DC2626" strokeWidth="3" fill="none" />
          {/* trama da palha */}
          <path d="M46 28 L52 34 M54 26 L60 34 M62 26 L68 34 M70 28 L75 33 M30 40 L36 44 M84 44 L90 40" stroke="#B45309" strokeWidth="0.9" opacity="0.7" />
          <rect x="66" y="24" width="7" height="6" fill="#60A5FA" stroke="#1D4ED8" strokeWidth="0.8" transform="rotate(12 69 27)" />
          <path d="M66 27 L73 27 M69.5 24 L69.5 30" stroke="#1D4ED8" strokeWidth="0.6" strokeDasharray="1 1" transform="rotate(12 69 27)" />
        </g>
      );
    case "balloons":
      return (
        <g>
          <path d="M40 42 C40 26 80 26 80 42 Z" fill="#22C55E" stroke="#166534" strokeWidth="1.4" />
          <path d="M40 42 C40 26 60 24 60 42 Z" fill="#FACC15" opacity="0.9" />
          <path d="M60 26 L60 42" stroke="#166534" strokeWidth="1" />
          <rect x="58.5" y="18" width="3" height="9" fill={INK} />
          <g {...anim(still, "event-spin", 0, 0.9)} style={still ? undefined : { transformOrigin: "60px 18px" }}>
            <ellipse cx="51" cy="18" rx="9" ry="2.6" fill="#EF4444" />
            <ellipse cx="69" cy="18" rx="9" ry="2.6" fill="#3B82F6" />
          </g>
          <circle cx="60" cy="18" r="2.2" fill="#FDE047" stroke={INK} strokeWidth="0.8" />
        </g>
      );
    case "witch":
      return (
        <g transform="rotate(8 60 36)">
          <ellipse cx="60" cy="42" rx="34" ry="6.5" fill="#3B0764" stroke="#1E1B4B" strokeWidth="1.4" />
          <path d="M42 41 C46 30 50 20 56 12 C62 4 72 2 80 6 C72 8 68 14 68 22 L76 41 Z" fill="#581C87" stroke="#1E1B4B" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M44 36 L74 36 L75.5 40 L43 40 Z" fill="#F97316" />
          <rect x="55" y="34.5" width="7" height="7" rx="1" fill="none" stroke="#FACC15" strokeWidth="1.6" />
          <path d={star(64, 24, 3)} fill="#FDE047" />
        </g>
      );
    case "cake":
      return (
        <g transform="rotate(-8 60 30)">
          <path d="M46 40 L48 24 L54 32 L60 20 L66 32 L72 24 L74 40 Z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="60" cy="33" r="2.4" fill="#EC4899" /><circle cx="51" cy="36" r="1.6" fill="#38BDF8" /><circle cx="69" cy="36" r="1.6" fill="#22C55E" />
          {[48, 60, 72].map((x, i) => <circle key={x} cx={x} cy={[24, 20, 24][i]} r="1.6" fill="#FEF3C7" />)}
        </g>
      );
    default: return null;
  }
}

/** Acessórios do corpo (cachecol, coisas nas mãos…). */
export function eventBody(f: Feature, arm: number, still: boolean): ReactNode {
  const lx = 60 - arm, rx = 60 + arm; // mãos
  switch (f) {
    case "santa":
      return (
        <g>
          <path d="M32 84 C46 92 74 92 88 84 L88 91 C74 99 46 99 32 91 Z" fill="#16A34A" />
          <path d="M38 87 L38 94 M46 89 L46 96 M54 90 L54 97 M66 90 L66 97 M74 89 L74 96 M82 87 L82 94" stroke="#DC2626" strokeWidth="2.4" />
          <path d="M70 92 L77 108 L67 108 L64 94 Z" fill="#15803D" />
          <path d="M67 104 L77 104" stroke="#F8FAFC" strokeWidth="2" />
          {/* presente na mão */}
          <g transform={`translate(${rx - 8} 82)`}>
            <rect x="0" y="4" width="16" height="13" rx="1.5" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.2" />
            <rect x="6.5" y="4" width="3" height="13" fill="#FACC15" />
            <rect x="0" y="9" width="16" height="3" fill="#FACC15" />
            <path d="M8 4 C4 -1 1 1 3 4 Z M8 4 C12 -1 15 1 13 4 Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.8" />
          </g>
        </g>
      );
    case "fireworks":
      return (
        <g>
          <path d="M52 86 L60 90 L68 86 L68 94 L60 90 L52 94 Z" fill="#7C3AED" stroke="#4C1D95" strokeWidth="1" />
          <circle cx="60" cy="90" r="2" fill="#FACC15" />
          {/* estrelinha na mão */}
          <path d={`M${rx} 88 L${rx + 6} 70`} stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
          <g {...anim(still, "event-burst", 0.3, 1.2)} style={still ? undefined : { transformOrigin: `${rx + 6}px 70px`, animationDelay: "0.3s" }}>
            {Array.from({ length: 8 }, (_, k) => {
              const a = (k / 8) * Math.PI * 2;
              return <line key={k} x1={rx + 6} y1={70} x2={rx + 6 + Math.cos(a) * 7} y2={70 + Math.sin(a) * 7} stroke={k % 2 ? "#FDE047" : "#FB923C"} strokeWidth="1.4" strokeLinecap="round" />;
            })}
          </g>
        </g>
      );
    case "carnival":
      return (
        <g>
          {[[40, 94, "#F43F5E"], [50, 98, "#FACC15"], [62, 99, "#22C55E"], [74, 96, "#38BDF8"], [82, 92, "#A855F7"]].map(([x, y, c], i) => (
            <circle key={i} cx={x as number} cy={y as number} r="2.6" fill={c as string} stroke="#FFFFFF" strokeWidth="0.8" />
          ))}
          <path d={`M${lx} 86 C${lx - 6} 80 ${lx - 4} 72 ${lx + 2} 74`} stroke="#FACC15" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path fillRule="evenodd" d="M30 64 C32 56 44 54 52 58 C56 60 64 60 68 58 C76 54 88 56 90 64 C92 72 84 78 74 76 C68 75 64 70 60 70 C56 70 52 75 46 76 C36 78 28 72 30 64 Z M40 66 A7 6 0 1 0 54 66 A7 6 0 1 0 40 66 Z M66 66 A7 6 0 1 0 80 66 A7 6 0 1 0 66 66 Z" fill="#7C3AED" stroke="#FACC15" strokeWidth="1.6" />
          {[[36, 60], [60, 61], [84, 60]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#FACC15" />)}
          <path d="M30 64 L22 70 M90 64 L98 70" stroke="#FACC15" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case "bunny":
      return (
        <g transform={`translate(${rx - 7} 78)`}>
          <ellipse cx="7" cy="9" rx="8" ry="10" fill="#FDE68A" stroke="#CA8A04" strokeWidth="1.2" />
          <path d="M-0.5 7 L2.5 4 L5.5 7 L8.5 4 L11.5 7 L14.5 4" stroke="#EC4899" strokeWidth="1.6" fill="none" />
          <path d="M0 12 L14 12" stroke="#38BDF8" strokeWidth="2" />
          {[3, 7, 11].map((x) => <circle key={x} cx={x} cy={15.5} r="1.1" fill="#22C55E" />)}
        </g>
      );
    case "junina":
      return (
        <g>
          <path d="M40 84 L80 84 L60 100 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M46 84 L60 96 M54 84 L62 92 M66 84 L58 92 M74 84 L60 96" stroke="#FCA5A5" strokeWidth="0.9" opacity="0.8" />
          <path d="M44 84 L76 84" stroke="#FEF3C7" strokeWidth="2" strokeDasharray="2 2" />
          {/* sardinhas */}
          {[[38, 74], [41, 76], [79, 74], [82, 76]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.9" fill="#9A3412" opacity="0.6" />)}
        </g>
      );
    case "balloons":
      // pirulito na outra mão
      return (
        <g>
          <path d={`M${lx + 1} 90 L${lx - 4} 70`} stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx={lx - 5} cy={64} r="8" fill="#F472B6" stroke="#BE185D" strokeWidth="1.2" />
          <path d={`M${lx - 5} 64 m-5 0 a5 5 0 0 1 10 0 a3.5 3.5 0 0 1 -7 0 a2 2 0 0 1 4 0`} stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
        </g>
      );
    case "witch":
      return (
        <g transform={`translate(${rx - 9} 80)`}>
          <path d="M3 4 C3 -4 15 -4 15 4" stroke={INK} strokeWidth="1.2" fill="none" />
          <ellipse cx="9" cy="11" rx="10" ry="8.5" fill="#F97316" stroke="#9A3412" strokeWidth="1.2" />
          <path d="M5 4 C3 8 3 14 5 18 M13 4 C15 8 15 14 13 18" stroke="#EA580C" strokeWidth="1" fill="none" />
          <path d="M8 2.6 L9 0 L10 2.6" stroke="#15803D" strokeWidth="1.6" fill="none" />
          <g {...anim(still, "event-flicker", 0, 1.1)}>
            <path d="M4 9 L7 7 L7 10 Z M14 9 L11 7 L11 10 Z M4.5 13 C7 16 11 16 13.5 13 L11.5 14.2 L10 13 L8 14.2 L6.5 13 Z" fill="#FDE047" />
          </g>
        </g>
      );
    case "cake":
      return (
        <g transform={`translate(${rx - 11} 80)`}>
          <rect x="0" y="9" width="22" height="11" rx="2" fill="#FBCFE8" stroke="#BE185D" strokeWidth="1.2" />
          <path d="M0 12 C3 15 5 12 7.3 14 C9.6 16 12 12 14.6 14 C17 16 19 12 22 13 L22 10 L0 10 Z" fill="#FFFFFF" />
          <rect x="1" y="20" width="20" height="2" rx="1" fill="#E2E8F0" />
          {[6, 11, 16].map((x, i) => (
            <g key={x}>
              <rect x={x - 1} y="3" width="2" height="6.5" fill={["#38BDF8", "#FACC15", "#A78BFA"][i]} />
              <path d={`M${x} -2 C${x + 2} 0.5 ${x + 1.2} 2.6 ${x} 2.6 C${x - 1.2} 2.6 ${x - 2} 0.5 ${x} -2 Z`} fill="#FB923C" {...anim(still, "event-flicker", i * 0.25, 0.7)} />
            </g>
          ))}
          {[4, 9, 14, 19].map((x) => <circle key={x} cx={x} cy={16.5} r="1" fill="#EC4899" />)}
        </g>
      );
    default: return null;
  }
}
