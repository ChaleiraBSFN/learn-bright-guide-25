import { useNavigate } from "react-router-dom";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Crown, Dumbbell, MessagesSquare, Timer, Zap, type LucideIcon } from "lucide-react";
import { tx } from "@/i18n/tx";

const CHALLENGES = [
  "Fotossíntese", "Revolução Francesa", "Equação do 2º grau", "Tabela periódica",
  "Present Perfect", "Leis de Newton", "Segunda Guerra Mundial", "Funções do 1º grau",
  "Sistema solar", "Ciclo da água", "Brasil Colônia", "Figuras de linguagem",
];

/** Tema do desafio relâmpago: muda todo dia, igual para todos. */
export function dailyChallengeTopic(custom?: string[]) {
  const list = custom && custom.length ? custom : CHALLENGES;
  const d = new Date();
  const seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
  return list[seed % list.length];
}

interface Tile {
  key: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  gradient: string;
  onClick: () => void;
  featured?: boolean;
  badge?: string;
}

interface Props {
  onPractice: () => void;
}

export function StartGrid({ onPractice }: Props) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { settings } = useSiteSettings();
  const challenge = dailyChallengeTopic(settings.home.challengeTopics);

  const tiles: Tile[] = [
    {
      key: "routine",
      title: "Rotina com cronômetro",
      desc: "Foque no tempo que escolher. O Buddy pergunta, corrige e te dá XP.",
      icon: Timer,
      gradient: "from-primary/35 via-primary/10 to-secondary/25",
      onClick: () => navigate("/rotina"),
      featured: true,
      badge: "Novo",
    },
    {
      key: "challenge",
      title: "Desafio relâmpago",
      desc: tx("5 minutos sobre {tema}. Muda todo dia!").replace("{tema}", challenge),
      icon: Zap,
      gradient: "from-accent/35 to-accent/5",
      onClick: () => navigate(`/rotina?tema=${encodeURIComponent(challenge)}&min=5&start=1`),
      badge: "Hoje",
    },
    {
      key: "chat",
      title: "Conversar com o Buddy",
      desc: "Tire dúvidas, mande foto do exercício.",
      icon: MessagesSquare,
      gradient: "from-secondary/35 to-secondary/5",
      onClick: () => navigate("/chat-buddy"),
    },
    {
      key: "practice",
      title: "Treinar com exercícios",
      desc: "Questões corrigidas pela IA na hora.",
      icon: Dumbbell,
      gradient: "from-[hsl(262_83%_58%/0.35)] to-[hsl(262_83%_58%/0.05)]",
      onClick: onPractice,
    },
    {
      key: "pro",
      title: "Buddy Pro",
      desc: "Ferramentas extras, sem anúncios.",
      icon: Crown,
      gradient: "from-buddy/30 to-buddy/5",
      onClick: () => navigate("/pro"),
    },
  ];

  return (
    <section aria-label={tx("Comece por aqui")} className="grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
      {tiles.filter((tile) => {
          const f = settings.features;
          if (tile.key === "routine" || tile.key === "challenge") return f.routineEnabled;
          if (tile.key === "chat") return f.chatEnabled;
          if (tile.key === "practice") return f.exercisesEnabled;
          return true;
        }).map((tile, i) => {
        const Icon = tile.icon;
        return (
          <motion.button
            key={tile.key}
            type="button"
            onClick={tile.onClick}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.5 + i * 0.06, ease: [0.16, 1, 0.3, 1] }}
            className={`depth-card group relative isolate flex min-h-[132px] flex-col items-start overflow-hidden p-4 text-left ${
              tile.featured ? "col-span-2 sm:row-span-2 sm:min-h-[276px] sm:p-6" : ""
            }`}
          >
            <span aria-hidden="true" className={`absolute inset-0 -z-10 bg-gradient-to-br ${tile.gradient} opacity-80 transition-opacity duration-300 group-hover:opacity-100`} />
            {tile.badge && (
              <span className="absolute right-3 top-3 rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-foreground backdrop-blur">
                {tx(tile.badge)}
              </span>
            )}
            <span className={`mb-auto grid place-items-center rounded-2xl bg-background/50 text-foreground shadow-inner backdrop-blur ${tile.featured ? "h-14 w-14" : "h-10 w-10"}`}>
              <Icon className={tile.featured ? "h-7 w-7" : "h-5 w-5"} />
            </span>
            <span className={`mt-3 block font-display font-bold leading-tight text-foreground ${tile.featured ? "text-2xl sm:text-3xl" : "text-sm sm:text-base"}`}>
              {tx(tile.title)}
            </span>
            <span className={`mt-1 block text-muted-foreground ${tile.featured ? "text-sm sm:text-base" : "text-xs"}`}>{tx(tile.desc)}</span>
            {tile.featured && (
              <span className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-transform group-hover:translate-x-0.5">
                {tx("Começar agora")} <ArrowUpRight className="h-4 w-4" />
              </span>
            )}
          </motion.button>
        );
      })}
    </section>
  );
}
