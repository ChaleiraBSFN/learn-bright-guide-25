// Preço do plano Buddy por moeda, escolhida a partir do idioma da interface.
// Os mesmos valores (e a mesma regra de promoção) ficam no servidor em
// supabase/functions/_shared/buddy-plan.ts, que é quem decide o valor cobrado no Stripe.

export type PlanCurrency = 'BRL' | 'USD' | 'EUR' | 'JPY' | 'CNY';

type PlanPrice = {
  currency: PlanCurrency;
  amount: number;
  locale: string;
};

const LANG_PRICE: Record<string, PlanPrice> = {
  'pt-BR': { currency: 'BRL', amount: 9.9, locale: 'pt-BR' },
  en: { currency: 'USD', amount: 3.49, locale: 'en-US' },
  es: { currency: 'EUR', amount: 2.99, locale: 'es-ES' },
  fr: { currency: 'EUR', amount: 2.99, locale: 'fr-FR' },
  de: { currency: 'EUR', amount: 2.99, locale: 'de-DE' },
  it: { currency: 'EUR', amount: 2.99, locale: 'it-IT' },
  ja: { currency: 'JPY', amount: 500, locale: 'ja-JP' },
  zh: { currency: 'CNY', amount: 24.9, locale: 'zh-CN' },
  ru: { currency: 'USD', amount: 3.49, locale: 'ru-RU' },
};

export function getPlanPrice(lang?: string): PlanPrice {
  const normalized = !lang ? 'pt-BR' : lang === 'pt' ? 'pt-BR' : lang;
  return LANG_PRICE[normalized] ?? LANG_PRICE[normalized.split('-')[0]] ?? LANG_PRICE['pt-BR'];
}

function format({ currency, locale }: PlanPrice, amount: number): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}

export function formatPlanPrice(lang?: string): string {
  const plan = getPlanPrice(lang);
  return format(plan, plan.amount);
}

/** Promoção configurada no painel admin (site_settings.promo). */
export type PlanPromoSettings = {
  enabled: boolean;
  percent: number;
  duration: 'once' | 'forever';
  endsAt: string;
  label: string;
};

export type ActivePlanPromo = { percent: number; duration: 'once' | 'forever'; endsAt: string | null; label: string };

export const MAX_PROMO_PERCENT = 90;

export function activePlanPromo(raw: Partial<PlanPromoSettings> | null | undefined, now = new Date()): ActivePlanPromo | null {
  if (!raw || raw.enabled !== true) return null;
  const { percent } = raw;
  if (typeof percent !== 'number' || !Number.isInteger(percent) || percent < 1 || percent > MAX_PROMO_PERCENT) return null;
  const endsAt = typeof raw.endsAt === 'string' && raw.endsAt.trim() ? raw.endsAt : null;
  if (endsAt) {
    const end = Date.parse(endsAt);
    if (!Number.isFinite(end) || now.getTime() >= end) return null;
  }
  return {
    percent,
    duration: raw.duration === 'forever' ? 'forever' : 'once',
    endsAt,
    label: typeof raw.label === 'string' ? raw.label.trim() : '',
  };
}

/** Preço final a mostrar, já com a promoção ativa (se houver). */
export function planPricing(lang: string | undefined, promoRaw: Partial<PlanPromoSettings> | null | undefined, now = new Date()) {
  const plan = getPlanPrice(lang);
  const original = format(plan, plan.amount);
  const promo = activePlanPromo(promoRaw, now);
  if (!promo) return { price: original, original, promo: null };
  const factor = plan.currency === 'JPY' ? 1 : 100;
  const discounted = Math.round(plan.amount * factor * (100 - promo.percent) / 100) / factor;
  return { price: format(plan, discounted), original, promo };
}
