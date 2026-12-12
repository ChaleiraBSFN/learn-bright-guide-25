import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Crown, Egg, Flame, Lock, Play, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SEO } from "@/components/SEO";
import { BuddyArt, EggArt } from "@/components/buddys/BuddyArt";
import { useBuddys } from "@/hooks/useBuddys";
import { useSubscription } from "@/hooks/useSubscription";
import { EGG_GOAL, FAMILIES, MIN_SESSION, RARITY, SPECIES, STAGES, eggFamily, setActiveBuddy, speciesById, stageOf, type Family, type Species } from "@/lib/buddys";
import { tx } from "@/i18n/tx";

const FAMILY_ORDER: Family[] = ["cristal", "folha", "pergaminho", "tinta", "constelacao"];

export default function Buddys() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { isBuddy } = useSubscription();
  const { uid, state } = useBuddys();
  const [open, setOpen] = useState<Species | null>(null);

  const active = speciesById(state.active);
  const activeXp = active ? state.owned[active.id]?.xp ?? 0 : 0;
  const stage = stageOf(activeXp);
  const eggProgress = state.egg.minutes / EGG_GOAL;
  const fam = eggFamily(state);
  const ownedCount = Object.keys(state.owned).length;
  const fade = (d = 0) => (reduce ? {} : { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: d } });

  return (
    <div className="relative min-h-svh overflow-x-hidden bg-background pb-28">
      <SEO title={tx("Meus Buddys — Learn Buddy")} description="Choque ovos estudando e colecione Buddys que evoluem com você." path="/buddys" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(60%_40%_at_50%_0%,hsl(var(--primary)/0.18),transparent)]" />

      <header className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label={tx("Voltar")}><ArrowLeft className="h-5 w-5" /></Button>
        <h1 className="font-display text-2xl font-black">{tx("Meus Buddys")}</h1>
        <span className="ml-auto rounded-full bg-foreground/10 px-3 py-1 text-sm font-bold tabular-nums">{ownedCount}/{SPECIES.length}</span>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4">
        <div className="grid gap-4 md:grid-cols-2">
          {/* Companheiro */}
          <motion.section {...fade(0)} className="tint-card relative flex items-center gap-4 p-5" style={{ ["--tint" as string]: active ? hexToHsl(FAMILIES[active.family].color) : "var(--primary)" }}>
            {active ? (
              <>
                <BuddyArt species={active} stage={stage.key} size={130} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{tx("Seu companheiro")}</p>
                  <p className="font-display text-2xl font-black leading-tight">{active.name}</p>
                  <p className="text-sm font-semibold"><Star className="mr-1 inline h-4 w-4 text-accent" />{tx(stage.label)}</p>
                  {stage.next ? (
                    <>
                      <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                        <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary" style={{ width: `${((activeXp - stage.from) / (stage.next - stage.from)) * 100}%` }} />
                      </div>
                      <p className="text-xs text-muted-foreground">{tx("Faltam {n} min de estudo para evoluir").replace("{n}", String(stage.next - activeXp))}</p>
                    </>
                  ) : <p className="text-xs font-semibold text-accent">{tx("Fase máxima! Um verdadeiro mestre.")}</p>}
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <p className="font-display text-xl font-black">{tx("Seu primeiro Buddy está no ovo")}</p>
                <p className="text-sm text-muted-foreground">{tx("Estude com o cronômetro da rotina para chocar e ganhar um companheiro.")}</p>
              </div>
            )}
          </motion.section>

          {/* Ninho */}
          <motion.section {...fade(0.06)} className="tint-card flex items-center gap-4 p-5" style={{ ["--tint" as string]: fam ? hexToHsl(FAMILIES[fam].color) : "var(--secondary)" }}>
            <EggArt family={fam} progress={eggProgress} size={120} />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground"><Egg className="mr-1 inline h-3.5 w-3.5" />{tx("Ninho")}</p>
              <p className="font-display text-xl font-black leading-tight">{fam ? tx("Ovo de {familia}").replace("{familia}", tx(FAMILIES[fam].label)) : tx("Ovo misterioso")}</p>
              <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-secondary transition-[width] duration-700" style={{ width: `${Math.min(100, eggProgress * 100)}%` }} />
              </div>
              <p className="text-xs text-muted-foreground">{tx("{m}/{g} min · choca estudando com o cronômetro").replace("{m}", String(state.egg.minutes)).replace("{g}", String(EGG_GOAL))}</p>
              <Button size="sm" variant="hero" className="mt-1 gap-1.5 rounded-full" onClick={() => navigate("/rotina")}><Play className="h-4 w-4" />{tx("Estudar agora")}</Button>
            </div>
          </motion.section>
        </div>

        {/* Como funciona */}
        <motion.section {...fade(0.1)} className="grid gap-3 text-sm sm:grid-cols-3">
          {[
            { icon: Egg, t: tx("Choque ovos"), d: tx("Cada {g} min de estudo com cronômetro chocam um ovo. Sessões com menos de {m} min não contam.").replace("{g}", String(EGG_GOAL)).replace("{m}", String(MIN_SESSION)) },
            { icon: Sparkles, t: tx("A matéria decide"), d: tx("Estude exatas e nasce um Buddy de Cristal; biologia, de Folha; história, de Pergaminho; línguas, de Tinta.") },
            { icon: Flame, t: tx("Evolua juntos"), d: tx("Seu companheiro ganha 1 XP por minuto: vira Jovem com 90 e Mestre com 300. Repetidos também dão XP.") },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-2xl bg-card/60 p-4 ring-1 ring-foreground/10">
              <p className="mb-1 inline-flex items-center gap-1.5 font-bold"><Icon className="h-4 w-4 text-primary" />{t}</p>
              <p className="text-muted-foreground">{d}</p>
            </div>
          ))}
        </motion.section>

        {/* Coleção */}
        {FAMILY_ORDER.map((f, fi) => {
          const list = SPECIES.filter((s) => s.family === f);
          const got = list.filter((s) => state.owned[s.id]).length;
          const proLocked = f === "constelacao" && !isBuddy;
          return (
            <motion.section key={f} {...fade(0.12 + fi * 0.04)} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-black" style={{ color: FAMILIES[f].color }}>
                    {f === "constelacao" && <Crown className="mr-1.5 inline h-5 w-5" />}{tx(FAMILIES[f].label)}
                  </h2>
                  <p className="text-xs text-muted-foreground">{tx(FAMILIES[f].hint)}</p>
                </div>
                <span className="text-sm font-bold tabular-nums text-muted-foreground">{got}/{list.length}</span>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {list.map((s) => {
                  const own = state.owned[s.id];
                  const r = RARITY[s.rarity];
                  return (
                    <button key={s.id} type="button" onClick={() => (own ? setOpen(s) : proLocked ? navigate("/pro") : setOpen(s))}
                      className={`group relative flex flex-col items-center rounded-2xl p-2 pb-3 text-center ring-1 transition active:scale-95 ${own ? "bg-card ring-foreground/10 hover:-translate-y-0.5" : "bg-card/40 ring-foreground/5"} ${s.id === state.active ? "ring-2 ring-primary" : ""}`}>
                      <span className="absolute left-2 top-2 h-2 w-2 rounded-full" style={{ background: r.color }} title={tx(r.label)} />
                      {s.pro && !own && <Lock className="absolute right-2 top-2 h-3.5 w-3.5 text-accent" />}
                      <BuddyArt species={s} stage={own ? stageOf(own.xp).key : "jovem"} locked={!own} size={84} still={!own} />
                      <span className={`mt-1 line-clamp-1 text-xs font-bold ${own ? "" : "text-muted-foreground"}`}>{own ? s.name : "???"}</span>
                      {own && own.count > 1 && <span className="absolute bottom-8 right-2 rounded-full bg-foreground/10 px-1.5 text-[10px] font-bold">×{own.count}</span>}
                    </button>
                  );
                })}
              </div>
              {proLocked && (
                <button type="button" onClick={() => navigate("/pro")} className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-accent/20 to-[hsl(262_83%_58%/0.2)] p-4 text-left ring-1 ring-accent/30">
                  <Crown className="h-6 w-6 shrink-0 text-accent" />
                  <span className="flex-1 text-sm"><strong>{tx("Família exclusiva do Pro.")}</strong> {tx("Com o Buddy Pro seus ovos podem chocar Buddys da Constelação, e raros e lendários aparecem mais.")}</span>
                </button>
              )}
            </motion.section>
          );
        })}

        <p className="pb-4 text-center text-xs text-muted-foreground">{tx("Sua coleção fica salva neste aparelho, nesta conta.")} · {tx("{n} ovos chocados · {m} min estudados com Buddys").replace("{n}", String(state.hatched)).replace("{m}", String(state.totalMinutes))}</p>
      </main>

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="rounded-3xl text-center sm:max-w-sm">
          {open && (() => {
            const own = state.owned[open.id];
            const st = own ? stageOf(own.xp) : null;
            const r = RARITY[open.rarity];
            return (
              <div className="space-y-3">
                <div className="mx-auto w-fit"><BuddyArt species={open} stage={st?.key ?? "jovem"} locked={!own} size={170} /></div>
                <span className="inline-block rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider" style={{ background: `${r.color}26`, color: r.color }}>
                  {tx(r.label)} · {tx(FAMILIES[open.family].label)}{open.pro ? " · Pro" : ""}
                </span>
                <DialogTitle className="font-display text-2xl font-black">{own ? open.name : "???"}</DialogTitle>
                <DialogDescription>{own ? tx(open.desc) : tx("Ainda não chocado. Estude {familia} para ter a chance de encontrá-lo.").replace("{familia}", tx(FAMILIES[open.family].hint))}</DialogDescription>
                {own && st && (
                  <>
                    <div className="flex justify-center gap-1.5">
                      {STAGES.map((s, i) => (
                        <span key={s.key} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${i <= st.index ? "bg-primary text-primary-foreground" : "bg-foreground/10 text-muted-foreground"}`}>{tx(s.label)}</span>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{own.xp} XP{own.count > 1 ? ` · ${tx("chocado {n} vezes").replace("{n}", String(own.count))}` : ""}</p>
                    {state.active === open.id ? (
                      <p className="text-sm font-bold text-primary">{tx("É o seu companheiro agora")}</p>
                    ) : (
                      <Button variant="hero" className="w-full rounded-full" onClick={() => { setActiveBuddy(uid, open.id); setOpen(null); }}>{tx("Escolher como companheiro")}</Button>
                    )}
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

/** "#60A5FA" → "217 91% 68%" para usar no --tint dos cartões. */
function hexToHsl(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}
