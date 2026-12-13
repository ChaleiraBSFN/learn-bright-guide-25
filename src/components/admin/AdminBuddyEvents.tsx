import { useCallback, useEffect, useState } from "react";
import { PartyPopper, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { EventBuddyBannerView } from "@/components/buddys/EventBuddyBanner";
import { speciesById } from "@/lib/buddys";
import { BUDDY_EVENTS, brasiliaToday, nextWindow, shortDay, type EventKey } from "@/lib/buddyEvents";
import { isServerMissing } from "@/lib/serverMissing";
import { adminListEvents, adminSaveEvent, type EventAdminList, type EventSetting } from "@/lib/buddysServer";

const explain = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  if (m.includes("forbidden")) return "Só administradores podem fazer isso.";
  return "Não deu para falar com o servidor agora. Tente de novo em instantes.";
};

const window_ = (key: EventKey, today: string) => {
  const w = nextWindow(key, today);
  const dates = w.start === w.end ? shortDay(w.start) : `${shortDay(w.start)} a ${shortDay(w.end)}`;
  return { ...w, dates };
};

/**
 * Buddys de evento no painel admin: liga/desliga cada evento, escolhe entre resgate sem estudar
 * (um por conta por ano) ou só pelos ovos e edita o texto do anúncio. O servidor confere o papel e a época.
 */
export function AdminBuddyEvents() {
  const [list, setList] = useState<EventAdminList | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<EventKey | null>(null);
  const [draft, setDraft] = useState({ enabled: true, claimFree: false, title: "", message: "" });

  const load = useCallback(async () => {
    try { setList(await adminListEvents()); setError(""); setMissing(false); }
    catch (e) { if (isServerMissing(e)) setMissing(true); else setError(explain(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const today = list?.today || brasiliaToday();
  const settingOf = (key: EventKey): EventSetting | undefined => list?.items.find((s) => s.key === key);
  const rows = BUDDY_EVENTS
    .map((ev) => ({ ev, sp: speciesById(ev.speciesId), w: window_(ev.key, today), set: settingOf(ev.key) }))
    .sort((a, b) => Number(b.w.active) - Number(a.w.active) || a.w.start.localeCompare(b.w.start));

  const startEdit = (key: EventKey) => {
    const s = settingOf(key);
    setDraft({ enabled: s?.enabled ?? true, claimFree: s?.claimFree ?? false, title: s?.title ?? "", message: s?.message ?? "" });
    setEditing(key);
    setNotice("");
  };

  const save = async (key: EventKey) => {
    setBusy(true);
    setNotice("");
    try {
      setList(await adminSaveEvent({ key, ...draft }));
      setEditing(null);
      setNotice("Evento salvo. O anúncio da página inicial já usa os novos ajustes.");
      setError("");
    } catch (e) { setError(explain(e)); }
    finally { setBusy(false); }
  };

  return (
    <section data-testid="admin-buddy-events" className="space-y-4 rounded-3xl bg-card/50 p-4 ring-1 ring-amber-500/30 sm:p-5">
      <div className="space-y-1">
        <h3 className="flex items-center gap-2 font-display text-lg font-black"><PartyPopper className="h-5 w-5 text-amber-500" />Eventos</h3>
        <p className="text-sm text-muted-foreground">
          Cada evento tem um Buddy Lendário que só aparece na época dele (horário de Brasília). No modo resgate, quem tiver conta
          pega o Buddy na página inicial sem estudar, uma vez por ano. Fora dele, o Buddy só sai nos ovos. O resgate não conta no ranking.
        </p>
      </div>

      {missing && (
        <div data-testid="events-needs-db" className="space-y-1.5 rounded-2xl bg-amber-500/10 p-3 text-sm ring-1 ring-amber-500/40">
          <p className="font-bold">Falta ativar os eventos no banco do site</p>
          <p className="text-muted-foreground">
            No Lovable, abra Cloud → Database → Manage → SQL editor e rode o conteúdo de
            {" "}<code className="font-mono text-xs">supabase/migrations/20261213200000_buddy_event_claims.sql</code>. Depois recarregue esta página.
          </p>
        </div>
      )}
      {notice && <p className="text-sm font-semibold text-secondary">{notice}</p>}
      {error && <p className="text-sm font-semibold text-destructive">{error}</p>}

      <ul className="space-y-2">
        {rows.map(({ ev, sp, w, set }) => {
          if (!sp) return null;
          const on = set?.enabled ?? true;
          const status = !on
            ? { label: "Desligado", tone: "bg-muted text-muted-foreground" }
            : w.active
              ? { label: "Ativo agora", tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" }
              : { label: `Começa em ${shortDay(w.start)}`, tone: "bg-primary/15 text-primary" };
          const open = editing === ev.key;
          return (
            <li key={ev.key} data-testid={`admin-event-${ev.key}`} className="rounded-2xl bg-background/60 p-3 ring-1 ring-border" style={w.active && on ? { boxShadow: `inset 0 0 0 1px ${ev.color}88` } : undefined}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center"><BuddyArt species={sp} stage="jovem" size={56} /></div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{ev.label} <span className="font-semibold text-muted-foreground">· {sp.name}</span></p>
                  <p className="text-xs text-muted-foreground">{w.dates} · {set?.claimFree ? "Resgate sem estudar" : "Só pelos ovos"}{set && w.active && set.claimFree ? ` · ${set.claims} resgate${set.claims === 1 ? "" : "s"}` : ""}</p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${status.tone}`}>{status.label}</span>
                <Button size="sm" variant="outline" className="gap-1.5 rounded-full" disabled={missing || !list} onClick={() => (open ? setEditing(null) : startEdit(ev.key))}>
                  <Pencil className="h-3.5 w-3.5" />{open ? "Fechar" : "Editar"}
                </Button>
              </div>

              {open && (
                <div className="mt-3 space-y-3 border-t border-border pt-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex items-center justify-between gap-3 rounded-xl bg-card/60 p-3 ring-1 ring-border">
                      <span className="text-sm font-semibold">Evento ligado</span>
                      <Switch checked={draft.enabled} onCheckedChange={(v) => setDraft({ ...draft, enabled: v })} />
                    </label>
                    <label className="flex items-center justify-between gap-3 rounded-xl bg-card/60 p-3 ring-1 ring-border">
                      <span className="text-sm font-semibold">Resgate sem estudar</span>
                      <Switch checked={draft.claimFree} onCheckedChange={(v) => setDraft({ ...draft, claimFree: v })} />
                    </label>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`ev-title-${ev.key}`}>Título do anúncio (opcional)</Label>
                    <Input id={`ev-title-${ev.key}`} value={draft.title} maxLength={120} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="rounded-xl" placeholder="Deixe vazio para usar o título padrão" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`ev-msg-${ev.key}`}>Mensagem no anúncio (opcional)</Label>
                    <Textarea id={`ev-msg-${ev.key}`} value={draft.message} maxLength={200} rows={2} onChange={(e) => setDraft({ ...draft, message: e.target.value })} className="rounded-xl" placeholder="Ex.: Feliz Natal e bons estudos!" />
                    <p className="text-right text-xs text-muted-foreground">{draft.message.length}/200</p>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Prévia na página inicial</p>
                    {draft.enabled ? (
                      <EventBuddyBannerView ev={ev} sp={sp} end={w.end} copies={0} cta={draft.claimFree ? "claim" : "study"} title={draft.title} message={draft.message} />
                    ) : (
                      <p className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">Desligado: o anúncio não aparece e o Buddy não sai nos ovos.</p>
                    )}
                    {!w.active && <p className="text-xs text-muted-foreground">O anúncio só aparece na época do evento ({w.dates}).</p>}
                  </div>
                  <Button variant="hero" className="rounded-full" onClick={() => void save(ev.key)} disabled={busy}>{busy ? "Salvando…" : "Salvar evento"}</Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
