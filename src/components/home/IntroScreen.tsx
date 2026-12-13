import { FormEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles, ArrowRight, BookOpen, PenTool, CalendarDays, History, Presentation, Network, Egg, Flame } from "lucide-react";
import { useStudyRoutine } from "@/hooks/useStudyRoutine";
import { tx } from "@/i18n/tx";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { motion, AnimatePresence } from "framer-motion";
import { TodayPanel } from "@/components/home/TodayPanel";
import { StartGrid } from "@/components/home/StartGrid";
import { BuddysBanner } from "@/components/buddys/BuddysBanner";
import { IntroShowcase } from "@/components/home/IntroShowcase";
import { RewardedAdButton } from "@/components/RewardedAdButton";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { DEFAULT_SITE_SETTINGS, LEGACY_HOME_DEFAULTS } from "@/lib/siteSettings";

export type IntroMode = "study" | "plan" | "exercises" | "history";

interface IntroScreenProps {
  onSubmitTopic: (topic: string, mode: IntroMode) => void;
  onExplore: () => void;
  onPractice: () => void;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return "Estudando de madrugada";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
};

const MODE_ICONS: Record<IntroMode, typeof BookOpen> = {
  study: BookOpen,
  plan: CalendarDays,
  exercises: PenTool,
  history: History,
};

const MODE_LABEL_KEYS: Record<IntroMode, string> = {
  study: "tabs.study",
  plan: "tabs.plan",
  exercises: "tabs.exercises",
  history: "tabs.history",
};

/**
 * Gemini-style intro: on first load only the greeting and a single centered
 * glass input are visible. The rest of the home reveals after interaction.
 */
export const IntroScreen = ({ onSubmitTopic, onExplore, onPractice }: IntroScreenProps) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile } = useProfile();
  const { settings: site } = useSiteSettings();
  const { streak } = useStudyRoutine();
  const firstName = (profile?.display_name || user?.email?.split("@")[0] || "").split(" ")[0];
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<IntroMode>("study");
  const [menuOpen, setMenuOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 120);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [menuOpen]);

  const chips = [
    t("home.chip1", "Fotossíntese"),
    t("home.chip2", "Revolução Francesa"),
    t("home.chip3", "Equação do 2º grau"),
    t("home.chip4", "Tabela periódica"),
    t("home.chip5", "Present Perfect"),
  ];
  const CHIP_EMOJI = ["🌱", "⚔️", "📐", "⚗️", "🇬🇧"];
  const perks = [
    { icon: Presentation, label: tx("Explicação na lousa") },
    { icon: PenTool, label: tx("Exercícios com correção") },
    { icon: Network, label: tx("Mapa visual") },
    { icon: Egg, label: tx("Buddys para chocar") },
  ];

  // Textos do painel admin só substituem a tradução quando o admin os mudou.
  const pick = (key: "heroTitle" | "heroHighlight" | "heroSubtitle" | "inputPlaceholder", fallback: string) =>
    site.home[key].trim() && site.home[key] !== DEFAULT_SITE_SETTINGS.home[key] && !LEGACY_HOME_DEFAULTS[key].includes(site.home[key]) ? site.home[key] : fallback;
  const siteChips = JSON.stringify(site.home.suggestions) !== JSON.stringify(DEFAULT_SITE_SETTINGS.home.suggestions) && site.home.suggestions.length ? site.home.suggestions : null;

  const modes: IntroMode[] = user
    ? ["study", "plan", "exercises", "history"]
    : ["study", "plan", "exercises"];

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const topic = value.trim();
    if (mode === "history") {
      onSubmitTopic("", "history");
      return;
    }
    if (topic) onSubmitTopic(topic, mode);
    else onExplore();
  };

  const ModeIcon = MODE_ICONS[mode];

  return (
    <section className="relative isolate flex flex-col items-center gap-7 px-0 pt-4 text-center sm:px-2 md:pt-10">
      <motion.div
        className="hero-aurora"
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.35, ease: "easeOut" }}
      />
      <IntroShowcase />

      {/* Input zooms in first (Gemini-style) */}
      <motion.form
        onSubmit={submit}
        className="order-2 w-full max-w-xl"
        initial={{ opacity: 0, scale: 0.78, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.div
          className="liquid-glass relative flex items-center gap-2 rounded-full p-2 pl-3 transition-shadow focus-within:shadow-[0_0_0_2px_hsl(var(--primary)/0.5)]"
          initial={{ boxShadow: "0 0 0 0 hsl(var(--primary)/0)" }}
          animate={{ boxShadow: "0 0 0 2px hsl(var(--primary)/0.45)" }}
          transition={{ duration: 0.5, delay: 0.25, ease: "easeOut" }}
        >
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={t(MODE_LABEL_KEYS[mode])}
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
            >
              <ModeIcon className="h-5 w-5" />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="liquid-glass absolute bottom-12 left-0 z-50 w-56 overflow-hidden rounded-2xl p-1.5 text-left"
                >
                  {modes.map((m) => {
                    const Icon = MODE_ICONS[m];
                    const active = m === mode;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMode(m);
                          setMenuOpen(false);
                          if (m === "history") onSubmitTopic("", "history");
                          else inputRef.current?.focus({ preventScroll: true });
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                          active ? "bg-primary/15 text-primary" : "text-foreground hover:bg-muted/60"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {t(MODE_LABEL_KEYS[m])}
                        {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={pick("inputPlaceholder", t("intro.placeholder", "O que você quer aprender hoje?"))}
            aria-label={t("intro.placeholder", "O que você quer aprender hoje?")}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground md:text-base"
          />
          <button
            type="submit"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 active:scale-95"
            aria-label={t("intro.button", "Gerar")}
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </motion.div>
      </motion.form>

      {/* Texts, chips and actions fade in right after */}
      <motion.div
        className="order-1 space-y-4 2xl:max-w-3xl"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3, ease: "easeOut" }}
      >
        <span className="liquid-glass-soft inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-4 py-1.5 text-xs font-medium text-primary md:text-sm">
          <Sparkles className="h-4 w-4" />
          {user ? `${tx(greeting())}${firstName ? `, ${firstName}` : ""}! 👋` : tx("Grátis para começar · feito para estudantes")}
          {user && streak > 0 && (
            <span className="inline-flex items-center gap-1 font-bold text-orange-400">
              <Flame className="h-3.5 w-3.5" />{tx(streak === 1 ? "{n} dia seguido" : "{n} dias seguidos").replace("{n}", String(streak))}
            </span>
          )}
        </span>
        <h1 className="text-balance font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl md:text-6xl">
          {pick("heroTitle", t("hero.title"))} <span className="gradient-text inline-block">{pick("heroHighlight", t("hero.titleHighlight"))}</span>
        </h1>
        <p className="mx-auto max-w-xl text-balance text-sm text-muted-foreground md:text-lg">{pick("heroSubtitle", t("hero.description"))}</p>
        <ul className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-semibold text-foreground/85 md:text-sm">
          {perks.map(({ icon: Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5"><Icon className="h-4 w-4 text-primary" />{label}</li>
          ))}
        </ul>
      </motion.div>

      <motion.div
        className="order-3 flex flex-wrap items-center justify-center gap-2"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.45, ease: "easeOut" }}
      >
        <span className="w-full text-xs font-semibold text-muted-foreground sm:w-auto">{tx("Experimente:")}</span>
        {(siteChips ?? chips).map((chip, i) => (
          <button
            key={chip}
            type="button"
            onClick={() => onSubmitTopic(chip, mode === "history" ? "study" : mode)}
            className="liquid-glass-soft px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:text-primary"
          >
            {!siteChips && <span aria-hidden="true" className="mr-1">{CHIP_EMOJI[i]}</span>}{chip}
          </button>
        ))}
      </motion.div>

      <motion.div
        className="order-4 w-full 2xl:grid 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] 2xl:items-stretch 2xl:gap-5"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.45, ease: "easeOut" }}
      >
        <div className="min-w-0">
          {site.home.showTodayPanel && <TodayPanel />}
          <RewardedAdButton className="mt-3 text-left" />
        </div>
        {site.home.showStartGrid && <BuddysBanner className="mt-4 2xl:mt-0 2xl:flex 2xl:flex-col 2xl:justify-center" />}
      </motion.div>

      <div className="order-5 w-full">
        {site.home.showStartGrid && <StartGrid onPractice={onPractice} />}
      </div>

      <motion.button
        type="button"
        onClick={onExplore}
        className="liquid-glass-soft order-3 inline-flex items-center gap-2 border-2 border-primary/60 px-6 py-2.5 text-sm font-bold text-foreground shadow-[0_0_24px_-6px_hsl(var(--primary)/0.7)] transition-all hover:border-primary hover:text-primary"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.5, ease: "easeOut" }}
      >
        {t("intro.explore", "Ver todas as ferramentas")}
      </motion.button>
    </section>
  );
};
