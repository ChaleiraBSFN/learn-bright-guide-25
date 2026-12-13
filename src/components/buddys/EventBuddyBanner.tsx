import { useNavigate } from "react-router-dom";
import { PartyPopper, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuddyArt } from "./BuddyArt";
import { useBuddys } from "@/hooks/useBuddys";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { MAX_COPIES, speciesById } from "@/lib/buddys";
import { activeEvents, brasiliaToday, nextWindow, shortDay } from "@/lib/buddyEvents";
import { tx } from "@/i18n/tx";

/**
 * Anúncio do evento na página inicial: aparece só na época de um evento (data de Brasília).
 * É só um aviso; quem decide o choco das contas é o servidor.
 */
export function EventBuddyBanner() {
  const navigate = useNavigate();
  const { state } = useBuddys();
  const routineOn = useSiteSettings().settings.features.routineEnabled;
  const today = brasiliaToday();
  const items = activeEvents(today)
    .map((ev) => ({ ev, sp: speciesById(ev.speciesId), end: nextWindow(ev.key, today).end }))
    .filter((x) => x.sp);
  if (!items.length) return null;

  return (
    <div className="space-y-3">
      {items.map(({ ev, sp, end }) => {
        if (!sp) return null;
        const copies = state.owned[sp.id]?.count ?? 0;
        const sub = copies >= MAX_COPIES
          ? tx("Você já tem as {n} cópias do {nome}. Os ovos seguem chocando os outros Buddys.").replace("{n}", String(MAX_COPIES)).replace("{nome}", sp.name)
          : tx("Estude e choque ovos: cada ovo tem chance de ser o {nome}. Só até {data}.").replace("{nome}", sp.name).replace("{data}", shortDay(end));
        return (
          <section
            key={ev.key}
            data-testid="event-buddy-banner"
            aria-label={tx("Evento de {evento}").replace("{evento}", tx(ev.label))}
            className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl p-4 ring-1 sm:flex-nowrap sm:p-5"
            style={{ backgroundImage: `linear-gradient(to right, ${ev.color}26, hsl(var(--card) / 0.7), #FBBF2422)`, boxShadow: `inset 0 0 0 1px ${ev.color}55` }}
          >
            <div className="flex w-16 shrink-0 items-center justify-center sm:w-24">
              <BuddyArt species={sp} stage="jovem" size={88} />
            </div>
            <div className="min-w-0 flex-1 basis-[200px] space-y-1">
              <p className="flex items-start gap-2 font-display text-base font-black leading-snug sm:text-lg">
                <PartyPopper className="mt-0.5 h-5 w-5 shrink-0" style={{ color: ev.color }} aria-hidden="true" />
                <span>{tx("Evento de {evento}: Buddy especial até {data}").replace("{evento}", tx(ev.label)).replace("{data}", shortDay(end))}</span>
              </p>
              <p className="text-sm font-semibold text-muted-foreground">{sub}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: `${ev.color}26`, color: ev.color }}>{sp.name}</span>
                <span className="rounded-full bg-[#FBBF24]/20 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-[#FDE047]">{tx("Lendário de evento")}</span>
                {copies > 0 && <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">×{copies}</span>}
              </div>
            </div>
            <div className="w-full shrink-0 sm:w-auto">
              {routineOn && copies < MAX_COPIES ? (
                <Button variant="hero" className="w-full gap-2 rounded-full sm:w-auto" onClick={() => navigate("/rotina")}><Play className="h-4 w-4" />{tx("Estudar agora")}</Button>
              ) : (
                <Button variant="outline" className="w-full rounded-full sm:w-auto" onClick={() => navigate("/buddys")}>{tx("Ver meus Buddys")}</Button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
