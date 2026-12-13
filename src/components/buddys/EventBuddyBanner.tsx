import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gift, PartyPopper, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuddyArt } from "./BuddyArt";
import { HatchDialog } from "./HatchDialog";
import { useAuth } from "@/hooks/useAuth";
import { useBuddys } from "@/hooks/useBuddys";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useToast } from "@/hooks/use-toast";
import { MAX_COPIES, speciesById, type Species, type StudyResult } from "@/lib/buddys";
import { activeEvents, brasiliaToday, eventCta, nextWindow, shortDay, type BuddyEvent, type EventCta } from "@/lib/buddyEvents";
import { claimEvent, loadEventSettings, type EventSetting } from "@/lib/buddysServer";
import { tx } from "@/i18n/tx";

export interface EventBuddyBannerViewProps {
  ev: BuddyEvent;
  sp: Species;
  end: string;
  copies: number;
  cta: EventCta;
  title?: string | null;
  message?: string | null;
  busy?: boolean;
  onAction?: (cta: EventCta) => void;
}

/** Só o visual do anúncio do evento (também usado na prévia do painel admin). */
export function EventBuddyBannerView({ ev, sp, end, copies, cta, title, message, busy, onAction }: EventBuddyBannerViewProps) {
  const evento = tx(ev.label);
  const data = shortDay(end);
  const claimMode = cta === "claim" || cta === "claimed" || cta === "signup";
  const defaultTitle = claimMode
    ? tx("{evento}: resgate o {nome} de presente!").replace("{evento}", evento).replace("{nome}", sp.name)
    : tx("Evento de {evento}: Buddy especial até {data}").replace("{evento}", evento).replace("{data}", data);
  let sub: string;
  if (cta === "claimed") sub = tx("{nome} já está na sua coleção. Boas festas!").replace("{nome}", sp.name);
  else if (cta === "claim") sub = tx("É só resgatar, sem precisar estudar. Um por conta, só até {data}.").replace("{data}", data);
  else if (cta === "signup") sub = tx("Crie sua conta e resgate sem precisar estudar. Só até {data}.").replace("{data}", data);
  else if (copies >= MAX_COPIES) sub = tx("Você já tem as {n} cópias do {nome}. Os ovos seguem chocando os outros Buddys.").replace("{n}", String(MAX_COPIES)).replace("{nome}", sp.name);
  else sub = tx("Estude e choque ovos: cada ovo tem chance de ser o {nome}. Só até {data}.").replace("{nome}", sp.name).replace("{data}", data);

  const act = () => onAction?.(cta);
  const Icon = claimMode ? Gift : PartyPopper;
  return (
    <section
      data-testid="event-buddy-banner"
      aria-label={tx("Evento de {evento}").replace("{evento}", evento)}
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl p-4 ring-1 sm:flex-nowrap sm:p-5"
      style={{ backgroundImage: `linear-gradient(to right, ${ev.color}26, hsl(var(--card) / 0.7), #FBBF2422)`, boxShadow: `inset 0 0 0 1px ${ev.color}55` }}
    >
      <div className="flex w-16 shrink-0 items-center justify-center sm:w-24">
        <BuddyArt species={sp} stage="jovem" size={88} />
      </div>
      <div className="min-w-0 flex-1 basis-[200px] space-y-1">
        <p className="flex items-start gap-2 font-display text-base font-black leading-snug sm:text-lg">
          <Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: ev.color }} aria-hidden="true" />
          <span>{title?.trim() || defaultTitle}</span>
        </p>
        <p className="text-sm font-semibold text-muted-foreground">{sub}</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: `${ev.color}26`, color: ev.color }}>{sp.name}</span>
          <span className="rounded-full bg-[#FBBF24]/20 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-[#FDE047]">{tx("Lendário de evento")}</span>
          {cta === "claimed" && <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">{tx("Resgatado ✓")}</span>}
          {copies > 0 && <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">×{copies}</span>}
        </div>
        {message?.trim() && cta !== "claimed" && <p className="pt-1 text-sm italic text-muted-foreground">“{message.trim()}”</p>}
      </div>
      <div className="w-full shrink-0 sm:w-auto">
        {cta === "claim" && (
          <Button variant="hero" className="w-full gap-2 rounded-full sm:w-auto" onClick={act} disabled={busy}>
            <Gift className="h-4 w-4" />{busy ? tx("Abrindo o presente…") : tx("Resgatar o {nome}").replace("{nome}", sp.name)}
          </Button>
        )}
        {cta === "signup" && <Button variant="hero" className="w-full rounded-full sm:w-auto" onClick={act}>{tx("Criar conta")}</Button>}
        {cta === "study" && <Button variant="hero" className="w-full gap-2 rounded-full sm:w-auto" onClick={act}><Play className="h-4 w-4" />{tx("Estudar agora")}</Button>}
        {(cta === "claimed" || cta === "collection") && <Button variant="outline" className="w-full rounded-full sm:w-auto" onClick={act}>{tx("Ver meus Buddys")}</Button>}
      </div>
    </section>
  );
}

/**
 * Anúncio do evento na página inicial: aparece só na época de um evento ligado (data de Brasília).
 * No modo resgate a conta pega o Buddy sem estudar; quem confere época, modo e limite é o servidor.
 */
export function EventBuddyBanner() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const uid = user?.id ?? null;
  const { state } = useBuddys();
  const routineOn = useSiteSettings().settings.features.routineEnabled;
  const [settings, setSettings] = useState<EventSetting[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StudyResult | null>(null);

  const refresh = useCallback(async () => setSettings(await loadEventSettings()), []);
  useEffect(() => { void refresh(); }, [refresh, uid]);

  const today = brasiliaToday();
  const items = activeEvents(today)
    .map((ev) => ({ ev, sp: speciesById(ev.speciesId), end: nextWindow(ev.key, today).end, set: settings?.find((s) => s.key === ev.key) }))
    .filter((x) => x.sp && x.set?.enabled !== false);
  if (!items.length) return null;

  const claim = async (key: BuddyEvent["key"]) => {
    if (!uid || busy) return;
    setBusy(true);
    try {
      const r = await claimEvent(uid, key);
      if (r.result?.hatched) setResult(r.result);
      else toast({ title: tx("Você já resgatou o Buddy deste evento.") });
      await refresh();
    } catch (e) {
      const off = e instanceof Error && e.message === "no_event_claim";
      toast({ title: off ? tx("O resgate deste evento não está disponível agora.") : tx("Não deu para abrir o presente agora. Tente de novo."), variant: "destructive" });
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      {items.map(({ ev, sp, end, set }) => {
        if (!sp) return null;
        const copies = state.owned[sp.id]?.count ?? 0;
        const cta = eventCta({ claimFree: !!set?.claimFree, claimed: !!set?.claimed, loggedIn: !!uid, copies, routineOn });
        return (
          <EventBuddyBannerView
            key={ev.key}
            ev={ev}
            sp={sp}
            end={end}
            copies={copies}
            cta={cta}
            title={set?.title}
            message={set?.message}
            busy={busy}
            onAction={(c) => {
              if (c === "claim") void claim(ev.key);
              else if (c === "signup") navigate("/auth");
              else if (c === "study") navigate("/rotina");
              else navigate("/buddys");
            }}
          />
        );
      })}
      <HatchDialog result={result} onClose={() => setResult(null)} />
    </div>
  );
}
