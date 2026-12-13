import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSubscription } from "@/hooks/useSubscription";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useFeature } from "@/hooks/useFeature";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ClipboardCheck, Crown, Dumbbell, Egg, MessagesSquare, Share2, Swords, Timer, Zap, type LucideIcon } from "lucide-react";
import { shareSite } from "@/lib/share";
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
  wide?: boolean;
}

interface Props {
  onPractice: () => void;
}

export function StartGrid({ onPractice }: Props) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { settings } = useSiteSettings();
  const chatFeature = useFeature("chat");
  const challenge = dailyChallengeTopic(settings.home.challengeTopics);
  const { isBuddy } = useSubscription();
  const [ask, setAsk] = useState<null | "exam" | "custom">(null);
  const [topic, setTopic] = useState("");
  const startAsked = () => {
    const t = topic.trim();
    if (t.length < 2) return;
    const q = encodeURIComponent(t);
    setAsk(null);
    navigate(ask === "exam" ? `/rotina?tema=${q}&prova=1&start=1` : `/rotina?tema=${q}&min=5&start=1`);
  };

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
      onClick: chatFeature.guard(() => navigate("/chat-buddy")),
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
    {
      key: "buddys",
      title: "Meus Buddys",
      desc: "Choque ovos estudando e colecione Buddys que evoluem com você.",
      icon: Egg,
      gradient: "from-[hsl(262_83%_58%/0.35)] via-[hsl(199_89%_48%/0.12)] to-transparent",
      onClick: () => navigate("/buddys"),
      badge: "Novo",
      wide: true,
    },
    {
      key: "exam",
      title: "Modo prova",
      desc: "10 perguntas seguidas, sem espera, e nota no fim.",
      icon: ClipboardCheck,
      gradient: "from-[hsl(199_89%_48%/0.35)] to-[hsl(199_89%_48%/0.05)]",
      onClick: () => { setTopic(""); setAsk("exam"); },
      badge: "Novo",
      wide: true,
    },
    {
      key: "custom",
      title: "Seu desafio",
      desc: isBuddy ? "Escolha o tema de um desafio extra de 5 minutos." : "Desafio extra com o tema que você quiser. Exclusivo Pro.",
      icon: Swords,
      gradient: "from-accent/35 via-buddy/15 to-transparent",
      onClick: () => (isBuddy ? (setTopic(""), setAsk("custom")) : navigate("/pro")),
      badge: "Pro",
      wide: true,
    },
    {
      key: "invite",
      title: "Convide seus amigos",
      desc: "Estudar junto rende mais. Mande o Learn Buddy no WhatsApp.",
      icon: Share2,
      gradient: "from-[hsl(142_71%_45%/0.32)] to-[hsl(142_71%_45%/0.04)]",
      onClick: () => { void shareSite(); },
      wide: true,
    },
  ];

  return (
    <section aria-label={tx("Comece por aqui")} className="grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
      {tiles.filter((tile) => {
          const f = settings.features;
          if (tile.key === "routine" || tile.key === "challenge" || tile.key === "exam" || tile.key === "custom" || tile.key === "buddys") return f.routineEnabled;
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
              tile.featured ? "col-span-2 sm:row-span-2 sm:min-h-[276px] sm:p-6" : tile.wide ? "col-span-2" : ""
            }`}
          >
            <span aria-hidden="true" className={`absolute inset-0 -z-10 bg-gradient-to-br ${tile.gradient} opacity-40 transition-opacity duration-300 group-hover:opacity-60 dark:opacity-80 dark:group-hover:opacity-100`} />
            {tile.badge && (
              <span className="absolute right-3 top-3 rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-foreground backdrop-blur">
                {tx(tile.badge)}
              </span>
            )}
            <span className={`mb-auto grid place-items-center rounded-2xl bg-card text-foreground shadow-sm ring-1 ring-foreground/5 backdrop-blur dark:bg-background/50 dark:shadow-inner dark:ring-0 ${tile.featured ? "h-14 w-14" : "h-10 w-10"}`}>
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
      <Dialog open={ask !== null} onOpenChange={(o) => !o && setAsk(null)}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-black">{tx(ask === "exam" ? "Modo prova" : "Seu desafio")}</DialogTitle>
            <DialogDescription>{tx(ask === "exam" ? "Sobre qual tema vai ser a prova?" : "Sobre qual tema vai ser o seu desafio?")}</DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); startAsked(); }} className="space-y-3">
            <Input autoFocus value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120}
              placeholder={tx("Ex.: Revolução Francesa, funções do 1º grau…")} className="h-12 rounded-xl text-base" />
            <Button type="submit" variant="hero" disabled={topic.trim().length < 2} className="h-12 w-full rounded-full text-base">
              {tx(ask === "exam" ? "Começar prova" : "Começar desafio")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {chatFeature.dialog}
    </section>
  );
}
