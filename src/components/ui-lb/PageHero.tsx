import type { ReactNode, CSSProperties } from 'react';
import { ArrowLeft, type LucideIcon } from 'lucide-react';

type Tone = 'blue' | 'gold' | 'violet';
const TINT: Record<Tone, string> = { blue: '217 91% 60%', gold: '38 92% 55%', violet: '262 83% 66%' };
const GRAD: Record<Tone, string> = { blue: 'lb-grad-text', gold: 'lb-grad-text--gold', violet: 'lb-grad-text--violet' };

interface PageHeroProps {
  badge?: string;
  icon?: LucideIcon;
  title: string;
  highlight?: string;
  subtitle?: ReactNode;
  tone?: Tone;
  onBack?: () => void;
  right?: ReactNode;
  children?: ReactNode;
  align?: 'left' | 'center';
}

/** Cabeçalho de página no estilo da página Pro: selo, título forte com destaque em gradiente e subtítulo. */
export const PageHero = ({ badge, icon: Icon, title, highlight, subtitle, tone = 'blue', onBack, right, children, align = 'left' }: PageHeroProps) => (
  <header className={`space-y-4 ${align === 'center' ? 'text-center' : ''}`} style={{ '--tint': TINT[tone] } as CSSProperties}>
    {(onBack || right) && (
      <div className="flex items-center justify-between gap-3">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Voltar" className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </button>
        ) : <span />}
        {right}
      </div>
    )}
    {badge && (
      <span className="lb-pill">{Icon && <Icon className="h-4 w-4" />}{badge}</span>
    )}
    <h1 className="font-display text-3xl font-black leading-[1.05] tracking-tight sm:text-4xl md:text-5xl">
      {title}{highlight && <> <span className={GRAD[tone]}>{highlight}</span></>}
    </h1>
    {subtitle && <p className={`max-w-2xl text-base text-muted-foreground sm:text-lg ${align === 'center' ? 'mx-auto' : ''}`}>{subtitle}</p>}
    {children}
  </header>
);
