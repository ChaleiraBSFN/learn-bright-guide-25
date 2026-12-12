import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Crown } from 'lucide-react';
import { useSubscription } from '@/hooks/useSubscription';
import { formatPlanPrice } from '@/lib/currency';
import { tx } from '@/i18n/tx';
import { COMPARE, CompareTable } from '@/components/pro/CompareTable';

/** Planos no início: cartão 3D do Pro + a mesma comparação da página Pro (só vitrine). */
export const PlanComparison = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { isBuddy } = useSubscription();
  const reduce = useReducedMotion();
  const price = formatPlanPrice(i18n.language);
  // No início mostra as diferenças mais fortes; a lista completa fica na página Pro.
  const rows = COMPARE.filter((r) => r.free !== r.pro).slice(0, 9);

  return (
    <section aria-labelledby="plans-heading" className="space-y-6">
      <div className="text-center">
        <h2 id="plans-heading" className="font-display text-3xl font-black sm:text-4xl">{tx('Free ou Pro?')}</h2>
        <p className="mt-2 text-muted-foreground">{t('plans.buddySubtitle', 'Estude mais rápido, com ferramentas premium e sem anúncios.')}</p>
      </div>

      <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,320px)_1fr]">
        <button type="button" onClick={() => navigate('/pro')} className="group relative mx-auto w-full max-w-[300px] text-left" aria-label={tx('Ver o plano Pro')}>
          <div className="pro-card relative aspect-[4/5] overflow-hidden rounded-[32px] p-6 transition-transform duration-300 group-hover:-translate-y-1">
            <div className="pro-card__shine" aria-hidden="true" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/70">Learn Buddy</span>
                <Crown className="h-6 w-6 text-accent" />
              </div>
              <div className="my-auto grid place-items-center">
                <motion.div
                  animate={reduce ? undefined : { y: [0, -10, 0], rotate: [0, -4, 0] }}
                  transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                  className="grid h-28 w-28 place-items-center rounded-[32px] bg-gradient-to-br from-accent via-[hsl(38_92%_65%)] to-[hsl(25_95%_55%)] shadow-[0_30px_60px_-20px_hsl(var(--accent)/0.8)]"
                >
                  <Crown className="h-14 w-14 text-accent-foreground drop-shadow" />
                </motion.div>
              </div>
              <div className="space-y-1">
                <p className="font-display text-3xl font-black">{price}<span className="text-base font-semibold text-muted-foreground">{tx('/mês')}</span></p>
                <p className="text-sm text-foreground/70">{tx('Plano Buddy · acesso a tudo')}</p>
              </div>
            </div>
          </div>
        </button>

        <div className="space-y-4">
          <CompareTable rows={rows} />
          <div className="flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <button type="button" onClick={() => navigate('/pro')}
              className="liquid-btn inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-accent to-[hsl(25_95%_55%)] px-6 font-bold text-accent-foreground transition active:scale-95">
              <Crown className="h-5 w-5" />
              {isBuddy ? t('plans.manageBuddy', 'Gerenciar meu plano Buddy') : t('plans.upgradeCta', 'Assinar por apenas {{price}}', { price })}
            </button>
            <button type="button" onClick={() => navigate('/pro')} className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
              {tx('Ver todos os benefícios')} <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
