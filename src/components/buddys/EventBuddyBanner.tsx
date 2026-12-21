import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gift, PartyPopper, Play, X } from "lucide-react";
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
  /** Esconde o aviso até amanhã (sem isso, não aparece o "×"). */
  onDismiss?: () => void;
}

/** Só o visual do anúncio do evento (também usado na prévia do painel admin). */
export function EventBuddyBannerView({ ev, sp, end, copies, cta, title, message, busy, onAction, onDismiss }: EventBuddyBannerViewProps) {
  const evento = tx(ev.label);
  const data = shortDay(end);
  const claimMode = cta === "claim" || cta === "claimed" || cta === "signup";
  const defaultTitle = claimMode
    ? tx("{evento}: resgate o {nome} de presente!").replace("{evento}", evento).replace("{nome}", sp.name)
    : tx("Evento de {evento}: Buddy especial até {data}").replace("{evento}", evento).replace("{data}", data);
  // No celular cabe pouco: título curto, a não ser que o admin tenha escrito um.
  const shortTitle = claimMode
    ? tx("{nome} de presente!").replace("{nome}", sp.name)
    : tx("{nome}: Buddy de {evento}").replace("{nome}", sp.name).replace("{evento}", evento);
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
      className="relative flex items-center gap-3 rounded-2xl p-2.5 pr-2 ring-1 sm:gap-4 sm:rounded-3xl sm:p-5"
      style={{ backgroundImage: `linear-gradient(to right, ${ev.color}26, hsl(var(--card) / 0.7), #FBBF2422)`, boxShadow: `inset 0 0 0 1px ${ev.color}55` }}
    >
      {/* No celular: faixa de uma linha (arte pequena, título e botão); o resto só no PC. */}
      <div className="flex w-11 shrink-0 items-center justify-center sm:w-24">
        <span className="sm:hidden"><BuddyArt species={sp} stage="jovem" size={44} still /></span>
        <span className="hidden sm:block"><BuddyArt species={sp} stage="jovem" size={88} /></span>
      </div>
      <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
        <p className="flex items-start gap-2 font-display text-sm font-black leading-tight sm:text-lg sm:leading-snug">
          <Icon className="mt-0.5 hidden h-5 w-5 shrink-0 sm:block" style={{ color: ev.color }} aria-hidden="true" />
          <span className="line-clamp-2 sm:hidden">{title?.trim() || shortTitle}</span>
          <span className="hidden sm:inline">{title?.trim() || defaultTitle}</span>
        </p>
        <p className="text-xs font-semibold text-muted-foreground sm:hidden">{tx("Só até {data}").replace("{data}", data)}</p>
        <p className="hidden text-sm font-semibold text-muted-foreground sm:block">{sub}</p>
        <div className="hidden flex-wrap gap-1.5 pt-1 sm:flex">
          <span className="rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: `${ev.color}26`, color: ev.color }}>{sp.name}</span>
          <span className="rounded-full bg-[#FBBF24]/20 px-2.5 py-0.5 text-xs font-bold text-amber-600 dark:text-[#FDE047]">{tx("Lendário de evento")}</span>
          {cta === "claimed" && <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">{tx("Resgatado ✓")}</span>}
          {copies > 0 && <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-xs font-bold">×{copies}</span>}
        </div>
        {message?.trim() && cta !== "claimed" && <p className="hidden pt-1 text-sm italic text-muted-foreground sm:block">“{message.trim()}”</p>}
      </div>
      <div className="shrink-0">
        {cta === "claim" && (
          <Button variant="hero" className="h-9 gap-2 rounded-full px-4 sm:h-10" onClick={act} disabled={busy}>
            <Gift className="h-4 w-4" />
            {busy ? tx("Abrindo o presente…") : (
              <>
                <span className="sm:hidden">{tx("Resgatar")}</span>
                <span className="hidden sm:inline">{tx("Resgatar o {nome}").replace("{nome}", sp.name)}</span>
              </>
            )}
          </Button>
        )}
        {cta === "signup" && <Button variant="hero" className="h-9 rounded-full px-3 sm:h-10 sm:px-4" onClick={act}>{tx("Criar conta")}</Button>}
        {cta === "study" && (
          <Button variant="hero" className="h-9 gap-2 rounded-full px-4 sm:h-10" onClick={act}>
            <Play className="h-4 w-4" /><span className="sm:hidden">{tx("Estudar")}</span><span className="hidden sm:inline">{tx("Estudar agora")}</span>
          </Button>
        )}
        {(cta === "claimed" || cta === "collection") && (
          <Button variant="outline" className="h-9 rounded-full px-4 sm:h-10" onClick={act}>
            <span className="sm:hidden">{tx("Ver")}</span><span className="hidden sm:inline">{tx("Ver meus Buddys")}</span>
          </Button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={tx("Esconder este aviso até amanhã")}
          title={tx("Esconder este aviso até amanhã")}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-transform hover:bg-foreground/10 hover:text-foreground active:scale-[0.96] sm:absolute sm:right-2 sm:top-2 sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </section>
  );
}

// "×" esconde o aviso só neste navegador e só até o dia seguinte (data de Brasília).
const hiddenKey = (key: string) => `lb_event_banner_hidden:${key}`;
function hiddenToday(key: string, today: string) {
  try { return localStorage.getItem(hiddenKey(key)) === today; } catch { return false; }
}
function hideToday(key: string, today: string) {
  try { localStorage.setItem(hiddenKey(key), today); } catch { /* modo privado */ }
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
  const [, setHiddenTick] = useState(0);

  const refresh = useCallback(async () => setSettings(await loadEventSettings()), []);
  useEffect(() => { void refresh(); }, [refresh, uid]);

  const today = brasiliaToday();
  const items = activeEvents(today)
    .map((ev) => ({ ev, sp: speciesById(ev.speciesId), end: nextWindow(ev.key, today).end, set: settings?.find((s) => s.key === ev.key) }))
    .filter((x) => x.sp && x.set?.enabled !== false && !hiddenToday(x.ev.key, today));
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
            onDismiss={() => { hideToday(ev.key, today); setHiddenTick((n) => n + 1); }}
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
