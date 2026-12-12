import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowUpRight, BadgeCheck, CalendarDays, Check, Crown, Download, Gauge, Gift, Layers,
  Library, ListChecks, Minus, Network, Palette, ShieldOff, Sparkles, Timer, Trophy, Zap, Swords, Brain, FileDown, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { useSubscription } from "@/hooks/useSubscription";
import { formatPlanPrice } from "@/lib/currency";
import { tx } from "@/i18n/tx";

interface Feature {
  icon: LucideIcon;
  title: string;
  desc: string;
  tool?: string;
  span?: string;
  tint: string;
}

const FEATURES: Feature[] = [
  { icon: Gauge, title: "Geração prioritária", desc: "Seus estudos e exercícios ficam prontos bem mais rápido, mesmo em horário de pico.", span: "sm:col-span-2", tint: "from-primary/30 to-primary/5" },
  { icon: ShieldOff, title: "Zero anúncios", desc: "Só você e o conteúdo. Nada interrompendo o foco.", tint: "from-secondary/30 to-secondary/5" },
  { icon: Layers, title: "Flashcards", desc: "Cartões que você marca como aprendidos e revisa no seu ritmo.", tool: "flashcards", tint: "from-accent/30 to-accent/5" },
  { icon: ListChecks, title: "Quiz com nota", desc: "Teste rápido com nova rodada só dos erros.", tool: "quiz", tint: "from-[hsl(262_83%_58%/0.32)] to-transparent" },
  { icon: Network, title: "Mapas visuais", desc: "O tema inteiro conectado num mapa, com exemplos por conceito.", tool: "map", span: "sm:col-span-2", tint: "from-[hsl(199_89%_48%/0.3)] to-transparent" },
  { icon: CalendarDays, title: "Revisão de 7 dias", desc: "Tarefas e checklist para não esquecer o que estudou.", tool: "review", tint: "from-secondary/30 to-transparent" },
  { icon: Timer, title: "Temporizador de foco", desc: "Blocos de 15, 25 ou 50 minutos para estudar sem distração.", tint: "from-primary/30 to-transparent" },
  { icon: Library, title: "Biblioteca de materiais", desc: "Tudo o que você gerou, salvo e fácil de achar.", tint: "from-buddy/30 to-transparent" },
  { icon: Download, title: "Download dos materiais", desc: "Baixe com as respostas para estudar offline.", tint: "from-accent/30 to-transparent" },
  { icon: Gift, title: "30 créditos extras por mês", desc: "Mais gerações todo mês, além dos créditos diários.", tint: "from-accent/30 to-transparent" },
  { icon: Trophy, title: "Desafios exclusivos", desc: "Etapas extras na trilha de progresso só para Pro.", span: "lg:col-span-2", tint: "from-[hsl(262_83%_58%/0.32)] to-transparent" },
  { icon: Sparkles, title: "Correção detalhada", desc: "Na rotina, cada resposta vem com o passo a passo para chegar no 10 e os conceitos-chave.", span: "sm:col-span-2", tint: "from-accent/30 to-transparent" },
  { icon: Timer, title: "Rotina sem limite", desc: "Sessões de 60 e 90 minutos e perguntas a cada 1 ou 2 minutos.", tint: "from-primary/30 to-transparent" },
  { icon: Swords, title: "Seu desafio", desc: "Desafio relâmpago extra com o tema que você escolher.", tint: "from-[hsl(347_77%_55%/0.3)] to-transparent" },
  { icon: Brain, title: "Revisão inteligente", desc: "Todos os temas que estão na hora de revisar, e revisão de todos de uma vez.", tint: "from-[hsl(262_83%_58%/0.32)] to-transparent" },
  { icon: FileDown, title: "Estudo em PDF", desc: "Salve qualquer estudo gerado como PDF bonito para imprimir.", tint: "from-secondary/30 to-transparent" },
  { icon: Palette, title: "Personalização", desc: "Tema e layout do seu jeito.", span: "lg:col-span-2", tint: "from-secondary/30 to-transparent" },
];

const COMPARE: Array<{ label: string; free: boolean | string; pro: boolean | string }> = [
  { label: "Estudos, exercícios e roteiros com IA", free: true, pro: true },
  { label: "Rotina de estudo com cronômetro", free: true, pro: true },
  { label: "Velocidade de geração", free: "Padrão", pro: "Prioritária" },
  { label: "Créditos", free: "Diários", pro: "Diários + 30/mês" },
  { label: "Anúncios", free: "Com anúncios", pro: "Sem anúncios" },
  { label: "Flashcards, quiz e mapas visuais", free: false, pro: true },
  { label: "Revisão de 7 dias e biblioteca", free: false, pro: true },
  { label: "Download dos materiais", free: false, pro: true },
  { label: "Desafios exclusivos na trilha", free: false, pro: true },
  { label: "Correção detalhada na rotina", free: false, pro: true },
  { label: "Sessões de 60/90 min e pergunta a cada 1–2 min", free: false, pro: true },
  { label: "Desafio relâmpago com tema livre", free: false, pro: true },
  { label: "Temas na revisão inteligente", free: "Até 2", pro: "Todos" },
  { label: "Estudo em PDF", free: false, pro: true },
  { label: "Missões diárias, modo prova e escudo de sequência", free: true, pro: true },
];

const FAQ = [
  { q: "Posso cancelar quando quiser?", a: "Sim. Você gerencia a assinatura pela página do plano e cancela a qualquer momento." },
  { q: "O que continua grátis?", a: "Gerar estudos, exercícios, roteiros, conversar com o Buddy e usar a rotina com cronômetro continuam no plano Free." },
  { q: "Os créditos extras acumulam?", a: "Você recebe 30 créditos extras por mês, além dos créditos diários e semanais do plano Free." },
];

const ProPage = () => {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const reduce = useReducedMotion();
  const { isBuddy, loading, subscriptionEnd } = useSubscription();
  const price = formatPlanPrice(i18n.language);
  const { settings: site } = useSiteSettings();
  const renew = subscriptionEnd ? new Date(subscriptionEnd).toLocaleDateString(i18n.language) : null;

  const openTool = (tool?: string) => {
    if (!isBuddy) return navigate("/buddy");
    navigate(tool ? `/buddy?tool=${tool}#tools` : "/buddy#tools");
  };

  const fadeUp = (delay = 0) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: "-60px" },
          transition: { duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] as const },
        };

  const Cta = ({ big = false }: { big?: boolean }) => (
    <Button
      onClick={() => navigate("/buddy")}
      disabled={loading}
      className={`pro-cta liquid-btn group gap-2 rounded-full font-bold ${big ? "h-14 px-9 text-lg" : "h-12 px-7"}`}
    >
      <Crown className="h-5 w-5" />
      {isBuddy ? tx("Gerenciar meu plano") : tx(site.pro.ctaLabel.trim()) || tx("Assinar por {preco}/mês").replace("{preco}", price)}
      <ArrowUpRight className="h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Button>
  );

  return (
    <div className="relative min-h-svh overflow-x-hidden bg-background">
      <SEO title={tx("Buddy Pro — Learn Buddy")} description="Estude mais rápido, sem anúncios e com flashcards, quizzes, mapas visuais e muito mais." path="/pro" />

      {/* Fundo: orbes dourados/turquesa */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
        <div className="pro-orb pro-orb--gold" />
        <div className="pro-orb pro-orb--teal" />
        <div className="pro-orb pro-orb--blue" />
        <div className="absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.06)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(70%_60%_at_50%_30%,#000,transparent)]" />
      </div>

      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={tx("Voltar")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        {isBuddy && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-bold text-accent">
            <BadgeCheck className="h-4 w-4" /> Você é Pro{renew ? ` · renova em ${renew}` : ""}
          </span>
        )}
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-4 pb-24">
        {/* HERO */}
        <section className="grid items-center gap-10 pt-4 md:grid-cols-[1.1fr_0.9fr] md:pt-10">
          <motion.div {...fadeUp(0)} className="space-y-6 text-center md:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-4 py-1.5 text-sm font-bold text-accent">
              <Sparkles className="h-4 w-4" /> {tx("Buddy Pro")}
            </span>
            <h1 className="font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
              {tx(site.pro.headline)}{" "}<span className="pro-gradient-text">{tx(site.pro.highlight)}</span>
            </h1>
            <p className="mx-auto max-w-xl text-base text-muted-foreground sm:text-lg md:mx-0">
              {tx(site.pro.subheadline.trim()) || tx("Tudo do Learn Buddy, mais rápido e sem anúncios — com flashcards, quizzes, mapas visuais, revisão guiada e 30 créditos extras todo mês.")}
            </p>
            <div className="flex flex-col items-center gap-3 sm:flex-row md:justify-start">
              <Cta big />
              {isBuddy && (
                <Button variant="ghost" onClick={() => openTool()} className="rounded-full">
                  {tx("Abrir ferramentas Pro")}
                </Button>
              )}
            </div>
            {!isBuddy && <p className="text-sm text-muted-foreground">{tx("Cancele quando quiser.")}</p>}
          </motion.div>

          {/* Cartão 3D com coroa */}
          <motion.div {...fadeUp(0.15)} className="relative mx-auto w-full max-w-sm">
            <div className="pro-card relative aspect-[4/5] overflow-hidden rounded-[32px] p-7">
              <div className="pro-card__shine" aria-hidden="true" />
              <div className="relative flex h-full flex-col">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/70">Learn Buddy</span>
                  <Crown className="h-6 w-6 text-accent" />
                </div>
                <div className="my-auto grid place-items-center">
                  <motion.div
                    animate={reduce ? undefined : { y: [0, -10, 0], rotate: [0, -4, 0] }}
                    transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                    className="grid h-32 w-32 place-items-center rounded-[36px] bg-gradient-to-br from-accent via-[hsl(38_92%_65%)] to-[hsl(25_95%_55%)] shadow-[0_30px_60px_-20px_hsl(var(--accent)/0.8)]"
                  >
                    <Crown className="h-16 w-16 text-accent-foreground drop-shadow" />
                  </motion.div>
                </div>
                <div className="space-y-1">
                  <p className="font-display text-3xl font-black">{price}<span className="text-base font-semibold text-muted-foreground">{tx("/mês")}</span></p>
                  <p className="text-sm text-foreground/70">{tx("Plano Buddy · acesso a tudo")}</p>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Destaques rápidos */}
        <motion.section {...fadeUp(0)} className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: Zap, title: "Mais rápido", text: "Prioridade na fila da IA" },
            { icon: ShieldOff, title: "Sem anúncios", text: "Foco total no estudo" },
            { icon: Gift, title: "+30 créditos", text: "Todo mês, além dos diários" },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="liquid-glass flex items-center gap-4 p-5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent/15 text-accent"><Icon className="h-6 w-6" /></span>
              <div>
                <p className="font-display text-lg font-bold">{tx(title)}</p>
                <p className="text-sm text-muted-foreground">{tx(text)}</p>
              </div>
            </div>
          ))}
        </motion.section>

        {/* Bento de recursos */}
        <section className="space-y-8">
          <motion.div {...fadeUp(0)} className="text-center">
            <h2 className="font-display text-3xl font-black sm:text-4xl">{tx("Tudo o que vem no Pro")}</h2>
            <p className="mt-2 text-muted-foreground">{tx("Ferramentas para entender, memorizar e revisar — num só lugar.")}</p>
          </motion.div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.button
                  key={f.title}
                  type="button"
                  {...fadeUp(Math.min(i * 0.04, 0.3))}
                  onClick={() => openTool(f.tool)}
                  className={`depth-card group relative isolate flex min-h-[170px] flex-col items-start overflow-hidden p-5 text-left ${f.span ?? ""}`}
                >
                  <span aria-hidden="true" className={`absolute inset-0 -z-10 bg-gradient-to-br ${f.tint} opacity-70 transition-opacity group-hover:opacity-100`} />
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-background/50 backdrop-blur"><Icon className="h-5 w-5" /></span>
                  <span className="mt-auto pt-4 font-display text-lg font-bold">{tx(f.title)}</span>
                  <span className="mt-1 text-sm text-muted-foreground">{tx(f.desc)}</span>
                  {f.tool && (
                    <span className="absolute right-4 top-4 text-xs font-semibold text-foreground/60 opacity-0 transition-opacity group-hover:opacity-100">
                      {isBuddy ? "Abrir" : "Desbloquear"} →
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Comparação */}
        <motion.section {...fadeUp(0)} className="space-y-6">
          <h2 className="text-center font-display text-3xl font-black sm:text-4xl">{tx("Free ou Pro?")}</h2>
          <div className="liquid-glass overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-b border-foreground/10 px-4 py-4 text-sm font-bold sm:gap-x-8 sm:px-6">
              <span />
              <span className="w-20 text-center text-muted-foreground sm:w-28">{tx("Free")}</span>
              <span className="w-24 text-center text-accent sm:w-32"><Crown className="mr-1 inline h-4 w-4" />Pro</span>
            </div>
            {COMPARE.map((row) => (
              <div key={row.label} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 border-b border-foreground/5 px-4 py-3 text-sm last:border-0 sm:gap-x-8 sm:px-6">
                <span>{tx(row.label)}</span>
                <Cell value={tx(row.free)} className="w-20 sm:w-28" />
                <Cell value={tx(row.pro)} pro className="w-24 sm:w-32" />
              </div>
            ))}
          </div>
        </motion.section>

        {/* FAQ */}
        <motion.section {...fadeUp(0)} className="mx-auto max-w-2xl space-y-3">
          <h2 className="mb-4 text-center font-display text-3xl font-black">{tx("Perguntas frequentes")}</h2>
          {FAQ.map((f) => (
            <details key={f.q} className="liquid-glass group p-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                {tx(f.q)}
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-foreground/5 transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{tx(f.a)}</p>
            </details>
          ))}
        </motion.section>

        {/* CTA final */}
        <motion.section {...fadeUp(0)} className="pro-final relative overflow-hidden rounded-[36px] px-6 py-14 text-center">
          <div className="relative space-y-5">
            <Crown className="mx-auto h-12 w-12 text-accent" />
            <h2 className="font-display text-3xl font-black sm:text-4xl">{tx("Pronto para subir de nível?")}</h2>
            <p className="mx-auto max-w-lg text-muted-foreground">{tx("Menos espera, nenhum anúncio e as melhores ferramentas para memorizar de verdade.")}</p>
            <Cta big />
          </div>
        </motion.section>
      </main>
    </div>
  );
};

const Cell = ({ value, pro = false, className = "" }: { value: boolean | string; pro?: boolean; className?: string }) => (
  <span className={`flex justify-center text-center text-xs font-semibold sm:text-sm ${className}`}>
    {value === true ? (
      <Check className={`h-5 w-5 ${pro ? "text-accent" : "text-secondary"}`} aria-label={tx("Incluído")} />
    ) : value === false ? (
      <Minus className="h-5 w-5 text-muted-foreground/50" aria-label={tx("Não incluído")} />
    ) : (
      <span className={pro ? "text-accent" : "text-muted-foreground"}>{value}</span>
    )}
  </span>
);

export default ProPage;
