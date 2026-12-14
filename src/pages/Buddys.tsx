import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, BookOpen, ChevronRight, Crown, Egg, Flame, Gift, Info, Lock, Medal, Play, Sparkles, Star, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SEO } from "@/components/SEO";
import { BuddyArt, EggArt } from "@/components/buddys/BuddyArt";
import { useBuddys } from "@/hooks/useBuddys";
import { useSubscription } from "@/hooks/useSubscription";
import { FAMILIES, MAX_COPIES, MIN_SESSION, RARITY, RARITY_PERKS, SPECIES, STAGES, TIERS, VERY_RARE_WEIGHT, activePerks, collectionBonus, perkLines, perksOf, setActiveBuddy, setShinyLook, speciesById, stageOf, type Family, type Perks, type Rarity, type Species } from "@/lib/buddys";
import { tx } from "@/i18n/tx";
import { setActiveServer, setShinyServer } from "@/lib/buddysServer";
import { MASTERY_LEVELS, METAL_COLOR, masteryFrame, masteryOf } from "@/lib/buddyMastery";
import { MasteryBadge, MasteryRing, MasteryTrack } from "@/components/buddys/MasteryTrack";
import { toast } from "@/hooks/use-toast";
import { BUDDY_EVENTS, brasiliaToday, eventBySpecies, nextWindow, shortDay } from "@/lib/buddyEvents";

const FAMILY_ORDER: Family[] = ["cristal", "folha", "pergaminho", "tinta", "constelacao"];
const FREE_MAX = 45;
const timeLabel = (min: number) => (min >= 120 ? tx("2 h ou mais") : `${min} min`);

export default function Buddys() {
  const navigate = useNavigate();
  const routineOn = useSiteSettings().settings.features.routineEnabled;
  const reduce = useReducedMotion();
  const { isBuddy } = useSubscription();
  const { uid, state } = useBuddys();
  const [open, setOpen] = useState<Species | null>(null);
  const [info, setInfo] = useState(false);
  const [infoTab, setInfoTab] = useState("ovos");
  const [track, setTrack] = useState<Species | null>(null);
  const openTrack = (sp: Species) => { setOpen(null); setTrack(sp); };
  const openGuide = (tab = "ovos") => { setInfoTab(tab); setInfo(true); };
  const choose = (sp: Species) => {
    if (uid) void setActiveServer(uid, sp.id); else setActiveBuddy(uid, sp.id);
    setOpen(null);
    setTrack(null);
    toast({ title: tx("{nome} agora é seu companheiro!").replace("{nome}", sp.name), description: tx("Os benefícios dele já estão valendo.") });
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  const active = speciesById(state.active);
  const activeOwn = active ? state.owned[active.id] : undefined;
  const activeXp = activeOwn?.xp ?? 0;
  const stage = stageOf(activeXp);
  const ownedCount = Object.keys(state.owned).length;
  const shinyCount = Object.values(state.owned).filter((b) => (b.shiny || 0) > 0).length;
  const supremos = SPECIES.filter((s) => s.rarity === "supremo");
  const today = brasiliaToday();
  const eventList = BUDDY_EVENTS.map((e) => ({ ev: e, sp: speciesById(e.speciesId), win: nextWindow(e.key, today) }))
    .filter((x): x is typeof x & { sp: Species } => !!x.sp);
  const fade = (d = 0) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: d } });

  const perkChips = (p: Perks, small = false) => (
    <div className={`flex flex-wrap gap-1 ${small ? "justify-center" : ""}`}>
      {perkLines(p).map((l) => (
        <span key={l.key} className="rounded-full bg-secondary/15 px-2 py-0.5 text-[11px] font-bold text-secondary">{tx(l.text).replace("{n}", String(l.value))}</span>
      ))}
    </div>
  );
  const rarityOrder: Rarity[] = ["comum", "raro", "epico", "lendario", "supremo"];

  const guide = (className: string, compact = false) => (
    <section className={className}>
      {[
        { tab: "ovos", icon: Timer, t: tx("Um ovo para cada tempo"), d: tx("Quanto tempo estudar para cada ovo e as chances de cada raridade.") },
        { tab: "beneficios", icon: Gift, t: tx("Benefícios do companheiro"), d: tx("O que cada raridade dá: XP extra, dicas grátis, escudos e mais.") },
        { tab: "maestria", icon: Medal, t: tx("Trilha de maestria"), d: tx("Os 10 níveis de cada Buddy, os prêmios e como chegar ao Top global.") },
        { tab: "regras", icon: BookOpen, t: tx("Regras da coleção"), d: tx("Matéria e família, versão Brilhante, evolução e limite de cópias.") },
      ].map(({ tab, icon: Icon, t, d }) => (
        <button key={tab} type="button" onClick={() => openGuide(tab)} className={`group flex items-start gap-3 rounded-2xl bg-card/60 text-left ring-1 ring-foreground/10 transition hover:ring-primary/40 ${compact ? "items-center p-3" : "p-4"}`}>
          <Icon className={`h-5 w-5 shrink-0 text-primary ${compact ? "" : "mt-0.5"}`} />
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{t}</span>
            {!compact && <span className="block text-sm text-muted-foreground">{d}</span>}
          </span>
          <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 ${compact ? "" : "mt-0.5"}`} />
        </button>
      ))}
    </section>
  );

  const tile = (s: Species) => {
    const own = state.owned[s.id];
    const r = RARITY[s.rarity];
    const proLocked = !!s.pro && !isBuddy && !own;
    const mLevel = own ? masteryOf(s, own.mastery ?? 0).level : 0;
    const frame = masteryFrame(mLevel);
    return (
      <button key={s.id} type="button" onClick={() => (proLocked ? navigate("/pro") : setOpen(s))}
        className={`group relative flex flex-col items-center rounded-2xl p-2 pb-3 text-center ring-1 transition active:scale-95 ${own ? "bg-card ring-foreground/10 hover:-translate-y-0.5" : "bg-card/40 ring-foreground/5"} ${s.id === state.active ? "ring-2 ring-primary" : ""} ${s.rarity === "supremo" && own ? "bg-gradient-to-b from-[#C026D3]/20 to-card" : ""}`}
        style={frame ? { boxShadow: `inset 0 0 0 2px ${METAL_COLOR[frame]}` } : s.event ? { boxShadow: "inset 0 0 0 2px #FBBF24AA", backgroundImage: "linear-gradient(to bottom, rgb(251 191 36 / 0.14), transparent 70%)" } : undefined}>
        <span className="absolute left-2 top-2 h-2 w-2 rounded-full" style={{ background: r.color }} title={tx(r.label)} />
        {s.pro && !own && <Lock className="absolute right-2 top-2 h-3.5 w-3.5 text-accent" />}
        {own && (own.shiny || 0) > 0 && <span className="absolute right-2 top-1.5 text-xs" title={tx("Brilhante")}>✨</span>}
        <BuddyArt species={s} stage={own ? stageOf(own.xp).key : "jovem"} shiny={!!own?.useShiny} locked={!own} size={84} still={!own} />
        <span className={`mt-1 line-clamp-1 text-xs font-bold ${own ? "" : "text-muted-foreground"}`}>{own ? s.name : "???"}</span>
        {own && own.count > 1 && <span className={`absolute bottom-8 right-2 rounded-full px-1.5 text-[10px] font-bold ${own.count >= MAX_COPIES ? "bg-accent/25 text-accent" : "bg-foreground/10"}`}>×{own.count}</span>}
        {(s.weight ?? 1) <= VERY_RARE_WEIGHT && <span className="absolute bottom-8 left-2 text-[10px]" title={tx("Raríssimo")}>💎</span>}
        {mLevel > 0 && <MasteryBadge level={mLevel} className="absolute left-1/2 top-1.5 -translate-x-1/2" />}
      </button>
    );
  };

  return (
    <div className="relative min-h-svh overflow-x-hidden bg-background pb-28">
      <SEO title={tx("Meus Buddys — Learn Buddy")} description="Choque ovos estudando e colecione Buddys que evoluem com você." path="/buddys" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60%_40%_at_50%_0%,hsl(var(--primary)/0.18),transparent)]" />

      <header className="mx-auto flex max-w-5xl xl:max-w-7xl min-[1800px]:max-w-[1600px] min-[2300px]:max-w-[2000px] items-center gap-2 px-4 py-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={tx("Voltar")}><ArrowLeft className="h-5 w-5" /></Button>
        <h1 className="whitespace-nowrap font-display text-xl font-black sm:text-2xl">{tx("Meus Buddys")}</h1>
        <Button variant="outline" size="sm" className="ml-auto gap-1.5 rounded-full" onClick={() => openGuide()}><Info className="h-4 w-4" />{tx("Como funciona")}</Button>
        <span className="rounded-full bg-foreground/10 px-3 py-1 text-sm font-bold tabular-nums">{ownedCount}/{SPECIES.length}</span>
      </header>

      {/* PC largo: companheiro e guia numa coluna fixa à esquerda, coleção à direita */}
      <main className="mx-auto max-w-5xl xl:max-w-7xl min-[1800px]:max-w-[1600px] min-[2300px]:max-w-[2000px] space-y-7 px-4 2xl:grid 2xl:grid-cols-[minmax(340px,380px)_minmax(0,1fr)] 2xl:items-start 2xl:gap-8 2xl:space-y-0 min-[1800px]:grid-cols-[420px_minmax(0,1fr)] min-[1800px]:gap-10">
        <div className="space-y-7 2xl:sticky 2xl:top-4 2xl:space-y-4">
        {/* Companheiro */}
        <motion.section {...fade(0)} className="tint-card relative flex flex-col items-center gap-4 p-5 sm:flex-row 2xl:flex-col 2xl:items-stretch" style={{ ["--tint" as string]: "var(--primary)" }}>
          {active ? (
            <>
              <div className="flex justify-center">
                <MasteryRing level={masteryOf(active, activeOwn?.mastery ?? 0).level} size={140}>
                  <BuddyArt species={active} stage={stage.key} shiny={!!activeOwn?.useShiny} size={140} />
                </MasteryRing>
              </div>
              <div className="w-full min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx("Seu companheiro")}</p>
                <p className="font-display text-2xl font-black leading-tight">{active.name}{activeOwn?.useShiny ? " ✨" : ""}</p>
                <p className="text-sm font-semibold"><Star className="mr-1 inline h-4 w-4 text-accent" />{tx(stage.label)} · <span className="lb-ink" style={{ color: RARITY[active.rarity].color }}>{tx(RARITY[active.rarity].label)}</span></p>
                {stage.next ? (
                  <>
                    <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                      <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary" style={{ width: `${((activeXp - stage.from) / (stage.next - stage.from)) * 100}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground">{tx("Faltam {n} min de estudo para evoluir").replace("{n}", String(stage.next - activeXp))}</p>
                  </>
                ) : <p className="text-xs font-semibold text-accent">{tx("Fase máxima! Um verdadeiro mestre.")}</p>}
                {(() => {
                  const m = masteryOf(active, activeOwn?.mastery ?? 0);
                  return (
                    <button type="button" onClick={() => setTrack(active)} className="flex w-full items-center gap-2 rounded-xl bg-foreground/5 px-3 py-2 text-left ring-1 ring-foreground/10 transition hover:ring-accent/50">
                      <Medal className="h-4 w-4 shrink-0" style={{ color: m.current ? METAL_COLOR[m.current.metal] : undefined }} />
                      <span className="min-w-0 flex-1">
                        <span className="flex justify-between text-xs font-bold">
                          <span>{tx("Maestria")}: {m.current ? tx(m.current.name) : tx("Ainda sem nível")}</span>
                          <span className="tabular-nums text-muted-foreground">{m.points}/{m.total}</span>
                        </span>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-foreground/10"><span className="block h-full rounded-full bg-gradient-to-r from-[#D08A4E] via-[#FBBF24] to-[#E879F9]" style={{ width: `${Math.round((m.points / m.total) * 100)}%` }} /></span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </button>
                  );
                })()}
                <p className="pt-1 text-xs font-bold uppercase tracking-wider text-muted-foreground"><Gift className="mr-1 inline h-3.5 w-3.5" />{tx("Benefícios ativos")}</p>
                {perkChips(activePerks(state))}
                {collectionBonus(state) > 0 && <p className="text-[11px] text-muted-foreground">{tx("Inclui +{n}% de XP pelo tamanho da coleção.").replace("{n}", String(collectionBonus(state)))}</p>}
                <p className="text-[11px] font-semibold text-primary">{tx("Troque quando quiser: toque em qualquer Buddy da coleção e escolha “Escolher como companheiro”.")}</p>
              </div>
              {routineOn && <Button variant="hero" className="shrink-0 gap-1.5 rounded-full 2xl:w-full" onClick={() => navigate("/rotina")}><Play className="h-4 w-4" />{tx("Estudar agora")}</Button>}
            </>
          ) : (
            <>
              <div className="flex justify-center"><EggArt tier="estrela" size={120} /></div>
              <div className="flex-1 space-y-1">
                <p className="font-display text-xl font-black">{tx("Seu primeiro Buddy está no ovo")}</p>
                <p className="text-sm text-muted-foreground">{tx("Estude {n} minutos ou mais com o cronômetro da rotina e choque seu primeiro companheiro.").replace("{n}", String(MIN_SESSION))}</p>
                <button type="button" onClick={() => openGuide()} className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">{tx("Veja como funcionam os ovos")}<ChevronRight className="h-4 w-4" /></button>
              </div>
              {routineOn && <Button variant="hero" className="shrink-0 gap-1.5 rounded-full 2xl:w-full" onClick={() => navigate("/rotina")}><Play className="h-4 w-4" />{tx("Estudar agora")}</Button>}
            </>
          )}
        </motion.section>
        {guide("hidden 2xl:grid 2xl:grid-cols-1 2xl:gap-2", true)}
        </div>

        <div className="min-w-0 space-y-7">

        {/* Supremos */}
        <motion.section {...fade(0.12)} className="space-y-3 rounded-3xl bg-gradient-to-br from-[#C026D3]/15 via-[#8B5CF6]/10 to-transparent p-4 ring-1 ring-[#E879F9]/30">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-black"><span className="bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#8B5CF6] bg-clip-text text-transparent">{tx("Supremos")}</span></h2>
              <p className="text-xs text-muted-foreground">{tx("Só nascem do Ovo Supremo: estude 2 horas ou mais numa sessão.")}</p>
            </div>
            <span className="text-sm font-bold tabular-nums text-muted-foreground">{supremos.filter((s) => state.owned[s.id]).length}/{supremos.length}</span>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">{supremos.map(tile)}</div>
        </motion.section>

        {/* Buddys de evento */}
        <motion.section {...fade(0.13)} data-testid="event-buddys" className="space-y-3 rounded-3xl bg-gradient-to-br from-[#F59E0B]/15 via-[#EF4444]/10 to-transparent p-4 ring-1 ring-[#FBBF24]/35">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-black"><span className="bg-gradient-to-r from-[#FACC15] via-[#FB923C] to-[#EF4444] bg-clip-text text-transparent">{tx("Buddys de evento")}</span></h2>
              <p className="text-xs text-muted-foreground">{tx("Só saem chocando na época de cada evento. Estude nessas datas para ter a chance!")}</p>
            </div>
            <span className="text-sm font-bold tabular-nums text-muted-foreground">{eventList.filter((x) => state.owned[x.sp.id]).length}/{eventList.length}</span>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-8 lg:gap-2">
            {eventList.map(({ ev, sp, win }) => (
              <div key={sp.id} className="flex flex-col gap-1">
                {tile(sp)}
                <span className={`text-center text-[10px] font-bold leading-tight ${win.active ? "text-[#FBBF24]" : "text-muted-foreground"}`}>
                  {tx(ev.label)} · {win.active ? tx("até {data}").replace("{data}", shortDay(win.end)) : shortDay(win.start)}
                </span>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Coleção por família */}
        {FAMILY_ORDER.map((f, fi) => {
          const list = SPECIES.filter((s) => s.family === f && s.rarity !== "supremo");
          const got = list.filter((s) => state.owned[s.id]).length;
          const proLocked = f === "constelacao" && !isBuddy;
          return (
            <motion.section key={f} {...fade(0.14 + fi * 0.04)} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="lb-ink font-display text-xl font-black" style={{ color: FAMILIES[f].color }}>
                    {f === "constelacao" && <Crown className="mr-1.5 inline h-5 w-5" />}{tx(FAMILIES[f].label)}
                  </h2>
                  <p className="text-xs text-muted-foreground">{tx(FAMILIES[f].hint)}</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-muted-foreground">{got}/{list.length}</span>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-9 lg:gap-2 min-[1800px]:gap-3">{list.map(tile)}</div>
              {proLocked && (
                <button type="button" onClick={() => navigate("/pro")} className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-accent/20 to-[hsl(262_83%_58%/0.2)] p-4 text-left ring-1 ring-accent/30">
                  <Crown className="h-6 w-6 shrink-0 text-accent" />
                  <span className="flex-1 text-sm"><strong>{tx("Família exclusiva do Pro.")}</strong> {tx("Com o Buddy Pro seus ovos podem chocar Buddys da Constelação, e raros e lendários aparecem mais.")}</span>
                </button>
              )}
            </motion.section>
          );
        })}

        {/* Guia no fim da galeria (no PC largo ele fica na coluna da esquerda) */}
        {guide("grid gap-3 sm:grid-cols-2 2xl:hidden")}

        {/* Aviso: novidades em breve */}
        <aside role="note" className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-[#C026D3]/20 via-[#8B5CF6]/15 to-primary/15 p-4 ring-1 ring-[#E879F9]/35">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#E879F9]/20 text-[#F0ABFC]"><Sparkles className="h-6 w-6" /></span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-display text-base font-black">
              {tx("Em breve: mais variantes e raridades")}
              <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-accent">{tx("Em breve")}</span>
            </p>
            <p className="text-sm text-muted-foreground">{tx("Novos Buddys, variantes e raridades ainda mais difíceis podem chegar a qualquer momento. Fique ligado e continue estudando para estar pronto!")}</p>
          </div>
        </aside>

        <p className="pb-4 text-center text-xs text-muted-foreground">
          {uid ? tx("Sua coleção fica salva na sua conta e aparece em qualquer aparelho.") : tx("Sem login, sua coleção fica só neste aparelho.")} · {tx("{n} ovos chocados · {m} min estudados com Buddys").replace("{n}", String(state.hatched)).replace("{m}", String(state.totalMinutes))} · {tx("Maior sessão: {n} min").replace("{n}", String(state.bestSession))} · ✨ {shinyCount}
        </p>
        </div>
      </main>

      <Sheet open={info} onOpenChange={setInfo}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="pr-8 text-left">
            <SheetTitle className="font-display text-2xl font-black">{tx("Como funcionam os Buddys")}</SheetTitle>
            <SheetDescription>{tx("Estude com o cronômetro da rotina, choque ovos e monte sua coleção.")}</SheetDescription>
          </SheetHeader>
          <Tabs value={infoTab} onValueChange={setInfoTab} className="mt-4">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="ovos">{tx("Ovos")}</TabsTrigger>
              <TabsTrigger value="beneficios">{tx("Benefícios")}</TabsTrigger>
              <TabsTrigger value="maestria">{tx("Maestria")}</TabsTrigger>
              <TabsTrigger value="regras">{tx("Regras")}</TabsTrigger>
            </TabsList>
            <TabsContent value="maestria" className="mt-4">
                <section className="space-y-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-lg font-black"><Medal className="h-5 w-5 text-accent" />{tx("Trilha de maestria")}</h3>
                    <p className="text-sm text-muted-foreground">{tx("Cada Buddy tem a própria trilha. Estude com ele como companheiro: 1 ponto por minuto no cronômetro e 2 por resposta certa. Buddys mais raros têm trilhas mais longas.")}</p>
                  </div>
                  <ol className="space-y-1.5">
                    {MASTERY_LEVELS.map((lv) => (
                      <li key={lv.level} className="flex items-center gap-3 rounded-xl bg-card/60 px-3 py-2 ring-1 ring-foreground/10">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black" style={{ background: `${METAL_COLOR[lv.metal]}33`, color: METAL_COLOR[lv.metal] }}>{lv.level}</span>
                        <span className="min-w-0 flex-1">
                          <span className="lb-ink block text-sm font-bold" style={{ color: METAL_COLOR[lv.metal] }}>{tx(lv.name)}</span>
                          <span className="block text-xs text-muted-foreground">{tx(lv.reward.text).replace("{nome}", tx("Buddy"))}</span>
                        </span>
                        <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">{Math.round(lv.pct * 100)}%</span>
                      </li>
                    ))}
                  </ol>
                  <p className="text-xs text-muted-foreground">{tx("Pontos para completar: comum 600, raro 900, épico 1.400, lendário 2.000 e supremo 2.400. Completou? Você entra no Top global de Maestria do ranking.")}</p>
                  {!uid && <p className="text-xs font-semibold text-accent">{tx("Entre na sua conta para a maestria contar e aparecer no ranking.")}</p>}
                </section>
            </TabsContent>
            <TabsContent value="ovos" className="mt-4">
                {/* Ovos por tempo */}
                <section className="space-y-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-lg font-black"><Timer className="h-5 w-5 text-primary" />{tx("Um ovo para cada tempo")}</h3>
                    <p className="text-sm text-muted-foreground">{tx("Escolha quanto tempo vai estudar: quanto mais tempo seguido, mais raro o Buddy que nasce.")}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {TIERS.map((t) => {
                      const long = t.min > FREE_MAX && !isBuddy;
                      const sup = t.key === "supremo";
                      return (
                        <div key={t.key} className={`relative flex flex-col items-center rounded-2xl p-3 text-center ring-1 ${sup ? "bg-gradient-to-b from-[#C026D3]/25 via-[#8B5CF6]/10 to-card ring-[#E879F9]/40" : "bg-card/70 ring-foreground/10"}`}>
                          {sup && <span className="absolute -top-2 rounded-full bg-gradient-to-r from-[#F43F5E] via-[#F59E0B] to-[#8B5CF6] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">{tx("Máximo")}</span>}
                          <EggArt tier={t.key} size={78} />
                          <p className="font-display text-base font-black leading-tight">{timeLabel(t.min)}</p>
                          <p className="lb-ink text-xs font-bold" style={{ color: t.colors[1] }}>{tx(t.label)}</p>
                          <div className="mt-1.5 flex flex-wrap justify-center gap-1">
                            {(Object.entries(t.odds) as Array<[Rarity, number]>).map(([r, p]) => (
                              <span key={r} className="rounded-full px-1.5 py-0.5 text-[10px] font-bold" style={{ background: `${RARITY[r].color}22`, color: RARITY[r].color }}>{tx(RARITY[r].label)} {p}%</span>
                            ))}
                          </div>
                          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{tx(t.desc)}</p>
                          <p className="mt-auto pt-1.5 text-[11px] font-semibold tabular-nums text-muted-foreground">{tx("Chocados: {n}").replace("{n}", String(state.byTier[t.key] || 0))}</p>
                          {long && (
                            <button type="button" onClick={() => navigate("/pro")} className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-accent">
                              <Crown className="h-3 w-3" />{tx("Sessão longa no Pro")}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">{tx("Os Buddys 💎 raríssimos às vezes escapam: aí o ovo choca um Buddy da raridade de baixo.")}</p>
                  {!isBuddy && <p className="text-xs text-muted-foreground">{tx("No Free a rotina vai até 45 min — no fim da sessão, o botão “Mais 10 minutos” também conta para o ovo.")}</p>}
                </section>
            </TabsContent>
            <TabsContent value="beneficios" className="mt-4">
                {/* Benefícios por raridade */}
                <section className="space-y-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-display text-lg font-black"><Gift className="h-5 w-5 text-secondary" />{tx("Benefícios do companheiro")}</h3>
                    <p className="text-sm text-muted-foreground">{tx("O Buddy escolhido como companheiro ajuda nos estudos. Quanto mais raro, mais benefícios e maiores.")}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {rarityOrder.map((r) => (
                      <div key={r} className="rounded-2xl bg-card/60 p-3 ring-1" style={{ borderColor: RARITY[r].color, boxShadow: `inset 0 0 0 1px ${RARITY[r].color}40` }}>
                        <p className="lb-ink mb-1.5 text-sm font-black" style={{ color: RARITY[r].color }}>{tx(RARITY[r].label)}</p>
                        <ul className="space-y-1 text-xs text-foreground/85">
                          {perkLines(RARITY_PERKS[r]).map((l) => <li key={l.key}>• {tx(l.text).replace("{n}", String(l.value))}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">{tx("Extras: Jovem +5% e Mestre +10% de XP (e +1 dica e combo +1); cada cópia repetida +5% (até {t} cópias); versão Brilhante +8%; a cada 5 Buddys diferentes, +1% para todos.").replace("{t}", String(MAX_COPIES))}</p>
                </section>
            </TabsContent>
            <TabsContent value="regras" className="mt-4">
                {/* Como funciona */}
                <section className="grid gap-3 text-sm">
                  {[
                    { icon: Egg, t: tx("A matéria decide"), d: tx("Estude exatas e nasce um Buddy de Cristal; biologia, de Folha; história, de Pergaminho; línguas, de Tinta.") },
                    { icon: Sparkles, t: tx("Variante Brilhante"), d: tx("Todo Buddy pode nascer Brilhante, com cores raras e faíscas douradas. No Pro a chance é quase o dobro.") },
                    { icon: Flame, t: tx("Evolua juntos"), d: tx("Seu companheiro ganha 1 XP por minuto: vira Jovem com 90 e Mestre com 300. Cada Buddy vem no máximo 3 vezes; os marcados com 💎 são raríssimos.") },
                  ].map(({ icon: Icon, t, d }) => (
                    <div key={t} className="rounded-2xl bg-card/60 p-4 ring-1 ring-foreground/10">
                      <p className="mb-1 inline-flex items-center gap-1.5 font-bold"><Icon className="h-4 w-4 text-primary" />{t}</p>
                      <p className="text-muted-foreground">{d}</p>
                    </div>
                  ))}
                </section>
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      <MasteryTrack species={track} own={track ? state.owned[track.id] : undefined} isActive={!!track && state.active === track.id}
        signedIn={!!uid} onClose={() => setTrack(null)} onChoose={choose} />

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[calc(100svh-1.5rem)] w-[calc(100vw-1.5rem)] overflow-y-auto rounded-3xl p-5 text-center sm:max-w-sm">
          {open && (() => {
            const own = state.owned[open.id];
            const st = own ? stageOf(own.xp) : null;
            const r = RARITY[open.rarity];
            const evInfo = eventBySpecies(open.id);
            const evWin = evInfo ? nextWindow(evInfo.key, today) : null;
            const hint = evInfo && evWin ? (evWin.active
              ? tx("Época de {evento}: cada ovo chocado até {data} tem chance de ser ele.").replace("{evento}", tx(evInfo.label)).replace("{data}", shortDay(evWin.end))
              : tx("Só aparece na época de {evento}. Volta em {data}.").replace("{evento}", tx(evInfo.label)).replace("{data}", shortDay(evWin.start)))
              : open.rarity === "supremo" ? tx("Só nascem do Ovo Supremo: estude 2 horas ou mais numa sessão.") : tx("Ainda não chocado. Estude {familia} para ter a chance de encontrá-lo.").replace("{familia}", tx(FAMILIES[open.family].hint));
            return (
              <div className="space-y-3">
                <div className="mx-auto w-fit"><BuddyArt species={open} stage={st?.key ?? "jovem"} shiny={!!own?.useShiny} locked={!own} size={140} /></div>
                <span className="inline-block rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider" style={{ background: `${r.color}26`, color: r.color }}>
                  {tx(r.label)} · {tx(FAMILIES[open.family].label)}{open.pro ? " · Pro" : ""}
                </span>
                <DialogTitle className="font-display text-2xl font-black">{own ? open.name : "???"}</DialogTitle>
                {own && (state.active === open.id ? (
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1.5 text-sm font-bold text-primary"><Star className="h-4 w-4" />{tx("É o seu companheiro agora")}</p>
                ) : (
                  <Button variant="hero" className="w-full rounded-full" onClick={() => choose(open)}>{tx("Escolher como companheiro")}</Button>
                ))}
                <DialogDescription>{own ? tx(open.desc) : hint}</DialogDescription>
                {(open.weight ?? 1) <= VERY_RARE_WEIGHT && <p className="text-xs font-bold text-accent">💎 {tx("Raríssimo: um dos mais difíceis de encontrar.")}</p>}
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx("Benefícios como companheiro")}</p>
                  {perkChips(own ? perksOf(open, own) : RARITY_PERKS[open.rarity], true)}
                </div>
                {own && st && (
                  <>
                    <div className="flex justify-center gap-1.5">
                      {STAGES.map((s, i) => (
                        <span key={s.key} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${i <= st.index ? "bg-primary text-primary-foreground" : "bg-foreground/10 text-muted-foreground"}`}>{tx(s.label)}</span>
                      ))}
                    </div>
                    {(() => {
                      const m = masteryOf(open, own.mastery ?? 0);
                      return (
                        <button type="button" onClick={() => openTrack(open)} className="w-full space-y-1.5 rounded-2xl bg-gradient-to-r from-[#D08A4E]/15 via-[#FBBF24]/10 to-[#E879F9]/15 p-3 text-left ring-1 ring-[#FBBF24]/30 transition hover:ring-[#FBBF24]/60">
                          <span className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-black"><Medal className="h-4 w-4" style={{ color: m.current ? METAL_COLOR[m.current.metal] : undefined }} />{tx("Trilha de maestria")}</span>
                            <span className="lb-ink text-xs font-bold" style={{ color: m.current ? METAL_COLOR[m.current.metal] : undefined }}>{m.current ? tx(m.current.name) : tx("Ainda sem nível")}</span>
                          </span>
                          <span className="block h-1.5 overflow-hidden rounded-full bg-foreground/10"><span className="block h-full rounded-full bg-gradient-to-r from-[#D08A4E] via-[#FBBF24] to-[#E879F9]" style={{ width: `${Math.round((m.points / m.total) * 100)}%` }} /></span>
                          <span className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span className="tabular-nums">{tx("{n} de {t} pontos").replace("{n}", String(m.points)).replace("{t}", String(m.total))}</span>
                            <span className="inline-flex items-center font-semibold text-primary">{tx("Ver trilha")}<ChevronRight className="h-3.5 w-3.5" /></span>
                          </span>
                        </button>
                      );
                    })()}
                    <p className="text-xs text-muted-foreground">{own.xp} XP · {tx("{n} de {t} cópias").replace("{n}", String(own.count)).replace("{t}", String(MAX_COPIES))}{own.shiny ? ` · ✨ ${own.shiny}` : ""}</p>
                    <div className="space-y-1.5 rounded-2xl bg-foreground/5 p-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx("Visual")}</p>
                      {(own.shiny || 0) > 0 ? (
                        <>
                          <div className="flex justify-center gap-1.5">
                            <Button size="sm" variant={own.useShiny ? "outline" : "hero"} className="rounded-full" onClick={() => (uid ? void setShinyServer(uid, open.id, false) : setShinyLook(uid, open.id, false))}>{tx("Normal")}</Button>
                            <Button size="sm" variant={own.useShiny ? "hero" : "outline"} className="rounded-full" onClick={() => (uid ? void setShinyServer(uid, open.id, true) : setShinyLook(uid, open.id, true))}>✨ {tx("Brilhante")}</Button>
                          </div>
                          <p className="text-[11px] text-muted-foreground">{tx("Você tem a versão Brilhante: cores raras e faíscas douradas. Usando ela, o Buddy dá +8% de XP.")}</p>
                        </>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">{tx("Ainda sem versão Brilhante. Ela pode nascer de qualquer ovo, com cores raras e faíscas douradas (1 em 15; no Pro, 1 em 8).")}</p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
