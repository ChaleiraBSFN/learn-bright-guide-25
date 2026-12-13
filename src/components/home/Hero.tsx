import { useTranslation } from "react-i18next";
import { Egg, Flame, Network, PenTool, Presentation, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useStudyRoutine } from "@/hooks/useStudyRoutine";
import { tx } from "@/i18n/tx";

interface HeroProps {
  onPickTopic: (topic: string) => void;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return "Estudando de madrugada";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
};

const CHIP_EMOJI = ["🌱", "⚔️", "📐", "⚗️", "🇬🇧"];

export const Hero = ({ onPickTopic }: HeroProps) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { profile } = useProfile();
  const { streak } = useStudyRoutine();
  const firstName = (profile?.display_name || user?.email?.split("@")[0] || "").split(" ")[0];

  const chips = [
    t("home.chip1", "Fotossíntese"),
    t("home.chip2", "Revolução Francesa"),
    t("home.chip3", "Equação do 2º grau"),
    t("home.chip4", "Tabela periódica"),
    t("home.chip5", "Present Perfect"),
  ];
  const perks = [
    { icon: Presentation, label: tx("Explicação na lousa") },
    { icon: PenTool, label: tx("Exercícios com correção") },
    { icon: Network, label: tx("Mapa visual") },
    { icon: Egg, label: tx("Buddys para chocar") },
  ];

  return (
    <section className="relative isolate space-y-5 px-2 py-6 text-center md:py-10">
      <div className="hero-aurora" aria-hidden="true" />

      <div className="flex items-center justify-center gap-2">
        <span className="liquid-glass-soft inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-3 py-1.5 text-xs font-medium text-primary md:px-4 md:text-sm">
          <Sparkles className="h-3 w-3 md:h-4 md:w-4" />
          {user ? `${tx(greeting())}${firstName ? `, ${firstName}` : ""}! 👋` : tx("Grátis para começar · feito para estudantes")}
          {user && streak > 0 && (
            <span className="inline-flex items-center gap-1 font-bold text-orange-400">
              <Flame className="h-3.5 w-3.5" />{tx(streak === 1 ? "{n} dia seguido" : "{n} dias seguidos").replace("{n}", String(streak))}
            </span>
          )}
        </span>
      </div>

      <h1 className="text-balance font-display text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl md:text-5xl">
        {t("hero.title")} <span className="gradient-text inline-block">{t("hero.titleHighlight")}</span>
      </h1>
      <p className="mx-auto max-w-xl text-balance text-sm text-muted-foreground md:text-lg">{t("hero.description")}</p>
      {!user && (
        <ul className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-semibold text-foreground/85 md:text-sm">
          {perks.map(({ icon: Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5"><Icon className="h-4 w-4 text-primary" />{label}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
        <span className="w-full text-xs font-semibold text-muted-foreground sm:w-auto">{tx("Experimente:")}</span>
        {chips.map((chip, i) => (
          <button
            key={chip}
            type="button"
            onClick={() => onPickTopic(chip)}
            className="liquid-glass-soft px-3.5 py-1.5 text-xs font-semibold text-foreground hover:text-primary"
          >
            <span aria-hidden="true" className="mr-1">{CHIP_EMOJI[i]}</span>{chip}
          </button>
        ))}
      </div>
    </section>
  );
};
