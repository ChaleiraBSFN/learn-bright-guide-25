import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { CSSProperties } from "react";
import {
  BookOpen, Brain, Dumbbell, ChevronRight, ChevronLeft, Sparkles, CheckCircle2,
  Cpu, Map, Trophy, Users, Coins, HeartHandshake, MessageSquare,
  Heart, Star, Zap, Megaphone, Loader2, Crown, Egg,
} from "lucide-react";
import { tx } from "@/i18n/tx";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useFeature } from "@/hooks/useFeature";

const ICON_MAP: Record<string, typeof BookOpen> = {
  "book-open": BookOpen,
  brain: Brain,
  dumbbell: Dumbbell,
  cpu: Cpu,
  map: Map,
  trophy: Trophy,
  users: Users,
  coins: Coins,
  "heart-handshake": HeartHandshake,
  "message-square": MessageSquare,
  sparkles: Sparkles,
  heart: Heart,
  star: Star,
  zap: Zap,
  megaphone: Megaphone,
};

const TINT: Record<string, string> = {
  primary: "var(--primary)", secondary: "var(--secondary)", accent: "var(--accent)",
  violet: "262 83% 58%", rose: "347 77% 55%", amber: "38 92% 50%",
};

const THEME_MAP: Record<string, { color: string; bgGradient: string; borderColor: string }> = {
  primary: {
    color: "text-primary",
    bgGradient: "from-primary/10 via-primary/5 to-transparent",
    borderColor: "border-primary dark:border-primary/30",
  },
  secondary: {
    color: "text-secondary",
    bgGradient: "from-secondary/10 via-secondary/5 to-transparent",
    borderColor: "border-secondary dark:border-secondary/30",
  },
  accent: {
    color: "text-accent",
    bgGradient: "from-accent/10 via-accent/5 to-transparent",
    borderColor: "border-accent dark:border-accent/30",
  },
  violet: {
    color: "text-violet-500",
    bgGradient: "from-violet-500/10 via-fuchsia-500/5 to-transparent",
    borderColor: "border-violet-700 dark:border-violet-500/30",
  },
  rose: {
    color: "text-rose-500",
    bgGradient: "from-rose-500/10 via-pink-500/5 to-transparent",
    borderColor: "border-rose-700 dark:border-rose-500/30",
  },
  amber: {
    color: "text-amber-500",
    bgGradient: "from-amber-500/10 via-orange-500/5 to-transparent",
    borderColor: "border-amber-700 dark:border-amber-500/30",
  },
};

interface CarouselItemRow {
  id: string;
  item_key: string;
  title: string;
  description: string;
  detail: string;
  examples: string[];
  icon: string;
  color_theme: string;
  sort_order: number;
  active: boolean;
}

interface Feature {
  id: string;
  tint: string;
  icon: typeof BookOpen;
  color: string;
  bgGradient: string;
  borderColor: string;
  title: string;
  description: string;
  detail: string;
  examples: string[];
  route?: string;
}

const TRANSLATION_CACHE_KEY = 'lb_carousel_translations_v1';
type CarouselTranslation = { title: string; description: string; detail: string; examples: string[] };
type TranslationCache = Record<string, Record<string, CarouselTranslation>>;

function readTranslationCache(): TranslationCache {
  try { return JSON.parse(localStorage.getItem(TRANSLATION_CACHE_KEY) || '{}'); } catch { return {}; }
}
function writeTranslationCache(cache: TranslationCache) {
  try { localStorage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(cache)); } catch {}
}

const loadingLabels: Record<string, string> = {
  'pt-BR': 'Traduzindo...',
  'en': 'Translating...',
  'es': 'Traduciendo...',
  'fr': 'Traduction...',
  'de': 'Übersetzen...',
  'it': 'Traduzione...',
  'ja': '翻訳中...',
  'zh': '翻译中...',
  'ru': 'Перевод...',
};

const saibaMaisLabels: Record<string, string> = {
  'pt-BR': 'Saiba mais',
  'en': 'Learn more',
  'es': 'Saber más',
  'fr': 'En savoir plus',
  'de': 'Mehr erfahren',
  'it': 'Scopri di più',
  'ja': '詳細を見る',
  'zh': '了解更多',
  'ru': 'Подробнее',
};

const exemplosLabels: Record<string, string> = {
  'pt-BR': 'Exemplos',
  'en': 'Examples',
  'es': 'Ejemplos',
  'fr': 'Exemples',
  'de': 'Beispiele',
  'it': 'Esempi',
  'ja': '例',
  'zh': '示例',
  'ru': 'Примеры',
};

function FeatureCarouselContent() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const lang = i18n.language || 'pt-BR';
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState<Feature | null>(null);
  const [index, setIndex] = useState(0);
  const trackRef = useRef<HTMLDivElement>(null);

  const { data: rows = [] } = useQuery({
    queryKey: ["carousel-items-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("carousel_items")
        .select("*")
        .eq("active", true)
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data || []) as CarouselItemRow[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const cachedTranslations = useMemo(() => {
    if (lang === 'pt-BR' || rows.length === 0) return undefined;
    const cache = readTranslationCache();
    const result: Record<string, CarouselTranslation> = {};
    for (const r of rows) {
      const key = `${r.id}:${r.title}:${r.description}:${r.detail}:${(r.examples || []).join('§')}`;
      const cached = cache[lang]?.[key];
      if (cached) result[r.id] = cached;
    }
    return Object.keys(result).length === rows.length ? result : undefined;
  }, [rows, lang]);

  const { data: translations } = useQuery({
    queryKey: ['carousel-translations', lang, rows.map(r => `${r.id}:${r.title}`).join('|')],
    enabled: rows.length > 0 && lang !== 'pt-BR',
    staleTime: 60 * 60 * 1000,
    initialData: cachedTranslations,
    queryFn: async () => {

      const cache = readTranslationCache();
      const result: Record<string, CarouselTranslation> = {};
      const toTranslate: CarouselItemRow[] = [];

      for (const r of rows) {
        const key = `${r.id}:${r.title}:${r.description}:${r.detail}:${(r.examples || []).join('§')}`;
        const cached = cache[lang]?.[key];
        if (cached) result[r.id] = cached;
        else toTranslate.push(r);
      }

      if (toTranslate.length > 0) {
        const content: Record<string, CarouselTranslation> = {};
        toTranslate.forEach(r => {
          content[r.id] = {
            title: r.title,
            description: r.description,
            detail: r.detail,
            examples: r.examples || [],
          };
        });

        const { data, error } = await supabase.functions.invoke('translate-content', {
          body: { content, targetLanguage: lang },
        });

        if (!error && data) {
          if (!cache[lang]) cache[lang] = {};
          for (const r of toTranslate) {
            const tr = (data as any)[r.id];
            if (tr && tr.title && tr.description) {
              const merged: CarouselTranslation = {
                title: tr.title,
                description: tr.description,
                detail: tr.detail || r.detail,
                examples: Array.isArray(tr.examples) && tr.examples.length ? tr.examples : (r.examples || []),
              };
              result[r.id] = merged;
              const key = `${r.id}:${r.title}:${r.description}:${r.detail}:${(r.examples || []).join('§')}`;
              cache[lang][key] = merged;
            }
          }
          writeTranslationCache(cache);
        }
      }
      return result;
    },
  });

  const features: Feature[] = useMemo(() => {
    const premiumFeature: Feature = {
      id: 'buddy-premium',
      icon: Crown,
      ...THEME_MAP.amber,
      tint: TINT.amber,
      title: t('plans.buddyTitle', 'Plano Buddy'),
      description: t('plans.buddySubtitle', 'Estude mais rápido, com ferramentas premium e sem anúncios.'),
      detail: t('plans.buddySubtitle', 'Estude mais rápido, com ferramentas premium e sem anúncios.'),
      examples: [
        t('plans.buddy.item1', 'Geração prioritária, bem mais rápida'),
        t('plans.buddy.item2', '30 créditos extras todo mês'),
        t('plans.buddy.item5', 'Flashcards, resumos, quizzes e analytics'),
        t('plans.buddy.item6', 'Experiência sem anúncios'),
      ],
      route: '/pro',
    };

    const buddysFeature: Feature = {
      id: 'buddys',
      icon: Egg,
      ...THEME_MAP.primary,
      tint: '292 84% 61%',
      title: tx('Buddys: choque estudando'),
      description: tx('Um ovo para cada tempo: 10, 15, 25, 45, 60 min — e o Supremo para quem estuda 2 horas.'),
      detail: tx('Um ovo para cada tempo: 10, 15, 25, 45, 60 min — e o Supremo para quem estuda 2 horas.'),
      examples: [],
      route: '/buddys',
    };

    return [
      premiumFeature,
      buddysFeature,
      ...rows.map((r) => {
        const theme = THEME_MAP[r.color_theme] || THEME_MAP.primary;
        const Icon = ICON_MAP[r.icon] || Sparkles;
        const tr = lang !== 'pt-BR' ? translations?.[r.id] : undefined;
        return {
          id: r.item_key,
          icon: Icon,
          ...theme,
          tint: TINT[r.color_theme] || TINT.primary,
          title: tr?.title ?? r.title,
          description: tr?.description ?? r.description,
          detail: tr?.detail ?? r.detail,
          examples: tr?.examples ?? (r.examples || []),
        };
      }),
    ];
  }, [rows, translations, lang, t]);

  // Card atual a partir da rolagem (rolagem nativa com encaixe).
  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    if (!card) return;
    const w = card.getBoundingClientRect().width + 16;
    setIndex(Math.max(0, Math.min(features.length - 1, Math.round(el.scrollLeft / w))));
  }, [features.length]);

  const goTo = useCallback((i: number) => {
    const el = trackRef.current;
    if (!el) return;
    const n = features.length;
    const target = ((i % n) + n) % n;
    const card = el.children[target] as HTMLElement | undefined;
    if (card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 4, behavior: "smooth" });
  }, [features.length]);

  // Avança sozinho a cada 5 s; pausa com o mouse em cima, aba oculta ou "menos movimento".
  useEffect(() => {
    if (paused || features.length < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => { if (!document.hidden) goTo(index + 1); }, 5000);
    return () => window.clearInterval(id);
  }, [paused, index, features.length, goTo]);

  if (features.length === 0) return null;

  return (
    <>
      <section
        aria-roledescription="carousel"
        aria-label={t("carousel.label", "Novidades do Learn Buddy")}
        className="relative"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={() => setPaused(false)}
      >
        <div className="mb-3 flex items-end justify-between gap-3">
          <h2 className="font-display text-xl font-black sm:text-2xl">
            {t("carousel.title", "Descubra o")} <span className="lb-grad-text">{t("carousel.highlight", "Learn Buddy")}</span>
          </h2>
          <div className="flex shrink-0 gap-2">
            <button type="button" aria-label={t("carousel.prev", "Anterior")} onClick={() => goTo(index - 1)}
              className="grid h-10 w-10 place-items-center rounded-full bg-card ring-1 ring-foreground/10 transition hover:-translate-x-0.5 hover:ring-primary/40 active:scale-95">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" aria-label={t("carousel.next", "Próximo")} onClick={() => goTo(index + 1)}
              className="grid h-10 w-10 place-items-center rounded-full bg-card ring-1 ring-foreground/10 transition hover:translate-x-0.5 hover:ring-primary/40 active:scale-95">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          onScroll={onScroll}
          className="-mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-1 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {features.map((feat, i) => (
            <FeatureCard
              key={feat.id}
              feature={feat}
              current={i === index}
              position={`${i + 1} / ${features.length}`}
              ctaLabel={saibaMaisLabels[lang] || saibaMaisLabels['en']}
              onOpen={() => setActive(feat)}
            />
          ))}
        </div>

        <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label={t("carousel.dots", "Escolher cartão")}>
          {features.map((feat, i) => (
            <button key={feat.id} type="button" role="tab" aria-selected={i === index} aria-label={feat.title}
              onClick={() => goTo(i)}
              className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-2 bg-foreground/20 hover:bg-foreground/40"}`} />
          ))}
        </div>
      </section>

      <Dialog open={!!active} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto rounded-3xl sm:max-w-xl">
          {active && (
            <>
              <DialogHeader>
                <div className="mb-2 flex items-center gap-3">
                  <span className="tint-icon" style={{ ["--tint" as string]: active.tint } as CSSProperties}>
                    <active.icon className="h-6 w-6" />
                  </span>
                  <DialogTitle className="font-display text-xl font-black sm:text-2xl">{active.title}</DialogTitle>
                </div>
                <DialogDescription className="text-sm leading-relaxed text-foreground/80 sm:text-base">{active.detail}</DialogDescription>
              </DialogHeader>
              {active.examples.length > 0 && (
                <div className="mt-4 space-y-3">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                    <Sparkles className={`h-4 w-4 ${active.color}`} />
                    {exemplosLabels[lang] || exemplosLabels['en']}
                  </h4>
                  <ul className="space-y-2.5">
                    {active.examples.map((ex, idx) => (
                      <li key={idx} className="flex gap-2.5 text-sm leading-relaxed text-foreground sm:text-base">
                        <CheckCircle2 className={`mt-0.5 h-5 w-5 flex-shrink-0 ${active.color}`} />
                        <span>{ex}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function FeatureCard({ feature, current, position, ctaLabel, onOpen }: {
  feature: Feature; current: boolean; position: string; ctaLabel: string; onOpen: () => void;
}) {
  const navigate = useNavigate();
  const activate = () => (feature.route ? navigate(feature.route) : onOpen());
  return (
    <button
      type="button"
      onClick={activate}
      aria-label={`${feature.title} — ${position}`}
      className={`tint-card group flex w-[78%] shrink-0 snap-start flex-col p-5 text-left transition-transform duration-300 hover:-translate-y-1 sm:w-[46%] sm:p-6 lg:w-[31%] ${current ? "" : "opacity-90"}`}
      style={{ ["--tint" as string]: feature.tint } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="tint-icon"><feature.icon className="h-6 w-6" /></span>
        <span className="rounded-full bg-background/60 px-2.5 py-1 text-xs font-semibold tabular-nums text-muted-foreground ring-1 ring-foreground/10">{position}</span>
      </div>
      <h3 className="mt-5 font-display text-lg font-black leading-tight sm:text-xl">{feature.title}</h3>
      <p className="mt-1.5 line-clamp-3 text-sm leading-snug text-muted-foreground">{feature.description}</p>
      <span className={`mt-auto inline-flex items-center gap-1 pt-4 text-sm font-bold ${feature.color} transition-all group-hover:gap-2`}>
        {ctaLabel}<ChevronRight className="h-4 w-4" />
      </span>
    </button>
  );
}
/** Some quando a seção "carousel" está desligada no painel admin. */
export function FeatureCarousel() {
  return useFeature("carousel").on ? <FeatureCarouselContent /> : null;
}
