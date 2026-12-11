import { memo } from "react";

interface Props {
  /** 0..1 do tempo já decorrido */
  progress: number;
  label: string;
  sublabel?: string;
  running: boolean;
  size?: number;
}

/**
 * Anel do cronômetro. Só re-renderiza quando o segundo muda (o pai controla isso);
 * a transição do traço é feita pela GPU via CSS, então fica suave sem rAF.
 */
export const TimerRing = memo(function TimerRing({ progress, label, sublabel, running, size = 260 }: Props) {
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * Math.min(1, Math.max(0, progress));

  return (
    <div className="relative mx-auto grid place-items-center" style={{ width: size, height: size }}>
      <div
        aria-hidden="true"
        className={`absolute inset-6 rounded-full bg-gradient-to-br from-primary/40 via-secondary/30 to-accent/30 blur-2xl transition-opacity duration-700 ${
          running ? "animate-[pulse-glow_3s_ease-in-out_infinite] opacity-100" : "opacity-40"
        }`}
      />
      <svg width={size} height={size} className="relative -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="lb-timer-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="hsl(var(--primary))" />
            <stop offset="55%" stopColor="hsl(var(--secondary))" />
            <stop offset="100%" stopColor="hsl(var(--accent))" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="url(#lb-timer-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - offset}
          style={{ transition: running ? "stroke-dashoffset 1s linear" : "stroke-dashoffset 300ms ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span role="timer" aria-live="off" className="font-display text-5xl font-bold tabular-nums tracking-tight text-foreground sm:text-6xl">
          {label}
        </span>
        {sublabel && <span className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{sublabel}</span>}
      </div>
    </div>
  );
});
