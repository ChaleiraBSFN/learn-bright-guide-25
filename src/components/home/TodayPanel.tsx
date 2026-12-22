import { ExamStrip } from "@/components/exams/ExamStrip";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarCheck, Check, Flame, Gift, Play, Settings2, Shield, Star, Target, Zap } from "lucide-react";
import { MISSIONS_EVENT, claimMission, todaysMissions, type MissionState } from "@/lib/missions";
import { useStudyRoutine } from "@/hooks/useStudyRoutine";
import { useStudyStats } from "@/hooks/useStudyStats";
import { RoutineSetupDialog } from "@/components/routine/RoutineSetupDialog";
import { weekdayShort, dayKey, nextStudyDay } from "@/lib/studyRoutine";
import { tx } from "@/i18n/tx";
import { useBuddys } from "@/hooks/useBuddys";
import { BuddyArt, EggArt } from "@/components/buddys/BuddyArt";
import { SPECIES, activePerks, perkLines, speciesById, stageOf } from "@/lib/buddys";

/** Nível a partir do XP total: cada nível pede um pouco mais que o anterior. */
export function levelFromXp(xp: number) {
  let level = 1;
  let need = 60;
  let rest = xp;
  while (rest >= need) {
    rest -= need;
    level++;
    need = Math.round(need * 1.25);
  }
  return { level, current: rest, need };
}

/**
 * Painel "Hoje": sequência, meta do dia, nível e a sessão da rotina.
 * É o primeiro gancho da página — mostra progresso e convida a continuar.
 */
/** side: dentro da coluna lateral do PC (empilha os blocos). */
export function TodayPanel({ compact = false, side = false }: { compact?: boolean; side?: boolean }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { routine, log, streak, doneToday, todayIsStudyDay, totalXp, shieldUsedThisWeek, shieldsLeft, shieldsPerWeek } = useStudyRoutine();
  const { stats, isSignedIn } = useStudyStats();
  const [setupOpen, setSetupOpen] = useState(false);

  const today = dayKey();
  const minutesToday = log.filter((l) => l.date === today).reduce((s, l) => s + l.minutes, 0);
  const { settings } = useSiteSettings();
  const routineOn = settings.features.routineEnabled;
  const goal = routine?.minutes ?? settings.home.defaultDailyMinutes;
  const goalPct = Math.min(1, minutesToday / goal);
  const bestStreak = Math.max(streak, isSignedIn ? stats.streak : 0);
  const { level, current, need } = levelFromXp(totalXp);

  const week = useMemo(() => {
    const done = new Set(log.map((l) => l.date));
    const days: Array<{ key: string; label: string; done: boolean; planned: boolean; isToday: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = dayKey(d);
      days.push({
        key,
        label: weekdayShort(d.getDay()).slice(0, 1),
        done: done.has(key),
        planned: !!routine?.days.includes(d.getDay()),
        isToday: i === 0,
      });
    }
    return days;
  }, [log, routine]);

  const next = nextStudyDay(routine);
  const r = 26;
  const c = 2 * Math.PI * r;

  const status = !routine
    ? { title: "Crie sua rotina", text: "Escolha dias e tempo. O Buddy te faz perguntas enquanto você estuda." }
    : doneToday
      ? { title: "Rotina de hoje cumprida ✅", text: "Quer bater um recorde? Faça uma sessão extra." }
      : todayIsStudyDay
        ? { title: tx("Hoje: {min} min de {tema}").replace("{min}", String(routine.minutes)).replace("{tema}", routine.topic), text: "Sua sessão está esperando. Bora manter a sequência!" }
        : {
            title: "Hoje é dia livre",
            text: next ? tx("Próxima sessão: {dia}. Uma sessão extra conta pontos!").replace("{dia}", weekdayShort(next.getDay())) : "Aproveite para revisar.",
          };

  return (
    <section
      aria-label={tx("Seu progresso de hoje")}
      className="tint-card relative p-4 text-left sm:p-5"
    >

      <div className={`relative grid gap-4 ${compact ? "" : side ? "md:grid-cols-[auto_1fr] lg:grid-cols-1" : "md:grid-cols-[auto_1fr]"}`}>
        {/* Meta do dia */}
        <div className="flex items-center gap-4">
          <div className="relative grid h-16 w-16 shrink-0 place-items-center">
            <svg width="64" height="64" className="-rotate-90" aria-hidden="true">
              <circle cx="32" cy="32" r={r} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="7" />
              <motion.circle
                cx="32" cy="32" r={r} fill="none" stroke="hsl(var(--secondary))" strokeWidth="7" strokeLinecap="round"
                strokeDasharray={c}
                initial={reduce ? false : { strokeDashoffset: c }}
                animate={{ strokeDashoffset: c - c * goalPct }}
                transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums">{Math.round(goalPct * 100)}%</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{tx("Meta de hoje")}</p>
            <p className="font-display text-lg font-bold tabular-nums">{minutesToday}/{goal} min</p>
            <div className="mt-1 flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-bold text-accent" title={tx("Dias seguidos")}>
                <Flame className={`h-4 w-4 ${bestStreak > 0 ? "animate-[pulse-glow_2.4s_ease-in-out_infinite]" : "opacity-50"}`} />
                {tx(bestStreak === 1 ? "{n} dia" : "{n} dias").replace("{n}", String(bestStreak))}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${shieldUsedThisWeek ? "bg-foreground/10 text-muted-foreground" : "bg-secondary/15 text-secondary"}`}
                title={tx("Escudo de sequência: uma vez por semana, um dia perdido não quebra sua sequência.")}
              >
                <Shield className="h-3.5 w-3.5" />{shieldsPerWeek > 1 ? tx("Escudos: {n}/{t}").replace("{n}", String(shieldsLeft)).replace("{t}", String(shieldsPerWeek)) : tx(shieldUsedThisWeek ? "Escudo usado" : "Escudo pronto")}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-primary" title={tx("Nível")}>
                <Star className="h-4 w-4" /> Nv {level}
              </span>
            </div>
          </div>
        </div>

        {/* Rotina + semana */}
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className={`min-w-0 flex-1 ${side ? "lg:basis-full" : ""}`}>
              <p className="truncate font-semibold">{tx(status.title)}</p>
              <p className="text-sm text-muted-foreground">{tx(status.text)}</p>
            </div>
            <div className={`flex gap-2 ${side ? "lg:w-full" : ""}`}>
              {routine && routineOn && (
                <button
                  type="button"
                  onClick={() => setSetupOpen(true)}
                  className="grid h-10 w-10 place-items-center rounded-full border border-border/60 bg-card/50 text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={tx("Editar rotina")}
                >
                  <Settings2 className="h-4 w-4" />
                </button>
              )}
              {routineOn && <button
                type="button"
                onClick={() => (routine ? navigate("/rotina") : setSetupOpen(true))}
                className={`liquid-btn inline-flex h-10 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-5 text-sm font-bold text-primary-foreground ${side ? "lg:flex-1" : ""}`}
              >
                {routine ? <Play className="h-4 w-4" /> : <CalendarCheck className="h-4 w-4" />}
                {tx(routine ? (doneToday ? "Sessão extra" : "Começar sessão") : "Criar rotina")}
              </button>}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex gap-1.5" aria-label={tx("Últimos 7 dias")}>
              {week.map((d) => (
                <div key={d.key} className="flex flex-col items-center gap-1">
                  <span
                    title={d.key}
                    className={`grid h-7 w-7 place-items-center rounded-lg text-[10px] font-bold transition-colors ${
                      d.done
                        ? "bg-gradient-to-br from-accent to-accent/70 text-accent-foreground shadow-[0_0_14px_-4px_hsl(var(--accent))]"
                        : d.planned
                          ? "border border-dashed border-primary/50 text-primary"
                          : "bg-foreground/5 text-muted-foreground"
                    } ${d.isToday ? "ring-2 ring-primary/60 ring-offset-2 ring-offset-background" : ""}`}
                  >
                    {d.done ? <Flame className="h-3.5 w-3.5" /> : d.label}
                  </span>
                </div>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Zap className="h-3 w-3 text-accent" /> {current}/{need} XP</span>
                <span>Nv {level + 1}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-foreground/10">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-primary via-secondary to-accent"
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${(current / need) * 100}%` }}
                  transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {!compact && <MissionsStrip side={side} />}
      {!compact && <CompanionStrip />}
      {!compact && <ExamStrip />}

      <RoutineSetupDialog open={setupOpen} onOpenChange={setSetupOpen} />
    </section>
  );
}

/** Companheiro do aluno e atalho para a galeria de Buddys. */
function CompanionStrip() {
  const navigate = useNavigate();
  const { state } = useBuddys();
  const sp = speciesById(state.active);
  const own = sp ? state.owned[sp.id] : undefined;
  const stage = stageOf(own?.xp ?? 0);
  const lines = perkLines(activePerks(state));
  return (
    <button type="button" onClick={() => navigate("/buddys")} className="relative mt-3 flex w-full items-center gap-3 rounded-2xl bg-background/40 p-2.5 text-left ring-1 ring-foreground/10 transition hover:bg-background/60">
      {sp ? <BuddyArt species={sp} stage={stage.key} shiny={!!own?.useShiny} size={52} /> : <EggArt tier="estrela" size={52} />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{sp ? `${sp.name} · ${tx(stage.label)}` : tx("Choque seu primeiro Buddy")}</span>
        <span className="block text-xs text-muted-foreground">
          {sp ? tx("{n} de {t} Buddys na coleção").replace("{n}", String(Object.keys(state.owned).length)).replace("{t}", String(SPECIES.length)) : tx("Estude 10 min ou mais com o cronômetro")}
        </span>
        {lines.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {lines.slice(0, 3).map((l) => (
              <span key={l.key} className="rounded-full bg-secondary/15 px-2 py-0.5 text-[10px] font-bold text-secondary">{tx(l.text).replace("{n}", String(l.value))}</span>
            ))}
          </span>
        )}
      </span>
      <span className="shrink-0 rounded-full bg-primary/15 px-3 py-1.5 text-xs font-bold text-primary">{tx("Meus Buddys")}</span>
    </button>
  );
}

/** Missões do dia: progresso de cada uma e resgate de XP. */
function MissionsStrip({ side = false }: { side?: boolean }) {
  const { state: buddys } = useBuddys();
  const bonus = activePerks(buddys).missionPct;
  const [missions, setMissions] = useState<MissionState[]>(() => todaysMissions());
  const [claimedXp, setClaimedXp] = useState(0);
  const [justClaimed, setJustClaimed] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => setMissions(todaysMissions());
    window.addEventListener(MISSIONS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(MISSIONS_EVENT, sync); window.removeEventListener("storage", sync); };
  }, []);
  const doneCount = missions.filter((m) => m.claimed).length;
  return (
    <div className="relative mt-4 border-t border-foreground/10 pt-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-sm font-bold"><Target className="h-4 w-4 text-primary" />{tx("Missões de hoje")}</p>
        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{doneCount}/{missions.length}</span>
      </div>
      {side && (
        <ul className="hidden divide-y divide-foreground/10 lg:block">
          {missions.map((m) => {
            const xpv = Math.round(m.xp * (1 + bonus / 100));
            return (
              <li key={m.id} className="flex items-center gap-3 py-2">
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${m.claimed ? "bg-secondary text-secondary-foreground" : "ring-1 ring-foreground/20"}`}>{m.claimed && <Check className="h-3 w-3" />}</span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm ${m.claimed ? "text-muted-foreground line-through" : "font-medium"}`}>{tx(m.title)}</p>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-foreground/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-[width] duration-500" style={{ width: `${(m.progress / m.goal) * 100}%` }} />
                  </div>
                </div>
                {m.claimed ? (
                  <span className="shrink-0 text-xs font-bold text-secondary">{justClaimed === m.id ? `+${claimedXp} XP!` : "✓"}</span>
                ) : m.done ? (
                  <button type="button" onClick={() => { const got = claimMission(m.id, bonus); if (got) { setClaimedXp(got); setJustClaimed(m.id); } }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground transition active:scale-95">
                    <Gift className="h-3.5 w-3.5" />+{xpv}
                  </button>
                ) : (
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">{m.progress}/{m.goal} · +{xpv} XP</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ul className={`grid gap-2 sm:grid-cols-3 ${side ? "lg:hidden" : ""}`}>
        {missions.map((m) => (
          <li key={m.id} className={`rounded-2xl p-3 ring-1 transition-colors ${m.claimed ? "bg-secondary/10 ring-secondary/30" : "bg-background/50 ring-foreground/10"}`}>
            <p className="text-sm font-semibold leading-snug">{tx(m.title)}</p>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-[width] duration-500" style={{ width: `${(m.progress / m.goal) * 100}%` }} />
              </div>
              <span className="text-[11px] font-bold tabular-nums text-muted-foreground">{m.progress}/{m.goal}</span>
            </div>
            {m.claimed ? (
              <p className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-secondary"><Check className="h-3.5 w-3.5" />{justClaimed === m.id ? `+${claimedXp} XP!` : tx("Concluída")}</p>
            ) : (
              <button type="button" disabled={!m.done}
                onClick={() => { const got = claimMission(m.id, bonus); if (got) { setClaimedXp(got); setJustClaimed(m.id); } }}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground transition active:scale-95 disabled:bg-foreground/10 disabled:text-muted-foreground">
                <Gift className="h-3.5 w-3.5" />{m.done ? tx("Resgatar +{xp} XP").replace("{xp}", String(Math.round(m.xp * (1 + bonus / 100)))) : `+${Math.round(m.xp * (1 + bonus / 100))} XP`}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
