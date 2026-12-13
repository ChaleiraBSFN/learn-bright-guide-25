import { useCallback, useEffect, useMemo, useState } from "react";
import { Gift, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BuddyArt, EggArt } from "@/components/buddys/BuddyArt";
import { FAMILIES, RARITY, SPECIES, TIERS, speciesById, type Family, type TierKey } from "@/lib/buddys";
import { isServerMissing } from "@/lib/serverMissing";
import { adminCancelGift, adminListGifts, adminSaveGift, type GiftAdminList, type GiftCampaign, type GiftKind } from "@/lib/buddysServer";

const ERRORS: Record<string, string> = {
  forbidden: "Só administradores podem fazer isso.",
  past_day: "Escolha hoje ou uma data futura.",
  bad_kind: "Escolha Surpresa ou Escolhido.",
  bad_tier: "Escolha um ovo válido.",
  bad_species: "Escolha um Buddy que não seja do Pro.",
  message_too_long: "A mensagem pode ter no máximo 200 caracteres.",
};
const explain = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  const key = Object.keys(ERRORS).find((k) => m.includes(k));
  return key ? ERRORS[key] : "Não deu para falar com o servidor agora. Tente de novo em instantes.";
};

const fmtDay = (day: string) => {
  const [y, m, d] = day.split("-");
  return d && m && y ? `${d}/${m}/${y}` : day;
};

function status(c: GiftCampaign, today: string) {
  if (c.canceled) return { label: "Cancelado", tone: "bg-muted text-muted-foreground" };
  if (!today || c.day > today) return { label: "Agendado", tone: "bg-primary/15 text-primary" };
  if (c.day === today) return { label: "Acontecendo hoje", tone: "bg-secondary/20 text-secondary" };
  return { label: "Encerrado", tone: "bg-muted text-muted-foreground" };
}

const FREE_SPECIES = SPECIES.filter((s) => !s.pro);
// Agrupa por família (lê de FAMILIES/SPECIES, então famílias novas aparecem sozinhas).
const FREE_BY_FAMILY = (Object.keys(FAMILIES) as Family[])
  .map((f) => ({ family: f, list: FREE_SPECIES.filter((s) => s.family === f) }))
  .filter((g) => g.list.length > 0);

/**
 * Presente de Buddy para todas as contas: o admin escolhe o dia, e nesse dia cada conta resgata um Buddy.
 * O servidor confere o papel de admin, a data e as regras (sem ranking, sem espécies Pro, 3 cópias).
 */
export function AdminBuddyGift() {
  const [list, setList] = useState<GiftAdminList | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [missing, setMissing] = useState(false);

  const [day, setDay] = useState("");
  const [kind, setKind] = useState<GiftKind>("surpresa");
  const [tier, setTier] = useState<TierKey>("estrela");
  const [speciesId, setSpeciesId] = useState(FREE_SPECIES[0]?.id ?? "");
  const [reveal, setReveal] = useState(true);
  const [shiny, setShiny] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try { setList(await adminListGifts()); setError(""); setMissing(false); }
    catch (e) { if (isServerMissing(e)) setMissing(true); else setError(explain(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const today = list?.today ?? "";
  const pending = useMemo(() => list?.items.find((c) => !c.canceled && today && c.day >= today) ?? null, [list, today]);

  const save = async () => {
    if (!day) { setError("Escolha o dia do presente."); return; }
    setBusy(true);
    try {
      setList(await adminSaveGift({ day, kind, tier, speciesId: kind === "escolhido" ? speciesId : null, reveal, shiny, message }));
      setError("");
      setNotice(`Presente agendado para ${fmtDay(day)}. O anúncio já aparece na página inicial.`);
      setMessage("");
    } catch (e) { setError(explain(e)); setNotice(""); }
    finally { setBusy(false); }
  };

  const cancel = async (id: string) => {
    setBusy(true);
    try { setList(await adminCancelGift(id)); setError(""); setNotice("Presente cancelado. O anúncio some da página inicial."); }
    catch (e) { setError(explain(e)); }
    finally { setBusy(false); }
  };

  return (
    <section data-testid="admin-buddy-gift" className="space-y-4 rounded-3xl bg-card/50 p-4 ring-1 ring-primary/25 sm:p-5">
      <div className="space-y-1">
        <h3 className="flex items-center gap-2 font-display text-lg font-black"><Gift className="h-5 w-5 text-primary" />Presente para todos</h3>
        <p className="text-sm text-muted-foreground">
          No dia escolhido (horário de Brasília), quem tiver conta, inclusive quem criar a conta nesse dia, resgata um Buddy uma vez.
          No dia seguinte acaba. Até lá, um anúncio aparece na página inicial. O presente não conta no ranking e não inclui Buddys do Pro.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gift-day">Dia do presente</Label>
          <Input id="gift-day" type="date" value={day} min={today || undefined} onChange={(e) => setDay(e.target.value)} className="rounded-xl" />
        </div>
        <div className="space-y-1.5">
          <Label>Tipo</Label>
          <div className="grid grid-cols-2 gap-2">
            {(["surpresa", "escolhido"] as GiftKind[]).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}
                className={`rounded-xl px-3 py-2 text-sm font-bold ring-1 transition active:scale-95 ${kind === k ? "bg-primary/15 ring-2 ring-primary" : "bg-card/50 ring-border/70"}`}>
                {k === "surpresa" ? "Surpresa (sorteio)" : "Escolhido por mim"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Ovo {kind === "surpresa" ? "(define as chances do sorteio)" : "(aparece na animação)"}</Label>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {TIERS.map((t) => (
            <button key={t.key} type="button" aria-pressed={tier === t.key} onClick={() => setTier(t.key)}
              className={`flex flex-col items-center rounded-2xl p-2 ring-1 transition active:scale-95 ${tier === t.key ? "bg-primary/15 ring-2 ring-primary" : "bg-card/50 ring-border/70"}`}>
              <EggArt tier={t.key} size={40} still />
              <span className="text-[11px] font-bold">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {kind === "escolhido" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label>Buddy do presente{speciesById(speciesId) ? `: ${speciesById(speciesId)?.name}` : ""}</Label>
            <label className="flex items-center gap-3 rounded-xl bg-card/50 px-3 py-2 ring-1 ring-border/70">
              <span className="text-sm font-medium">Mostrar o Buddy no anúncio</span>
              <Switch checked={reveal} onCheckedChange={setReveal} />
            </label>
          </div>
          <div className="max-h-[440px] space-y-3 overflow-y-auto rounded-2xl bg-background/30 p-2 ring-1 ring-border/60" data-testid="gift-species-picker">
            {FREE_BY_FAMILY.map(({ family, list }) => (
              <div key={family} className="space-y-1.5">
                <p className="lb-ink px-1 text-xs font-black uppercase tracking-wider" style={{ color: FAMILIES[family].color }}>{FAMILIES[family].label}</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                  {list.map((sp) => (
                    <button key={sp.id} type="button" aria-pressed={speciesId === sp.id} title={sp.desc} onClick={() => setSpeciesId(sp.id)}
                      className={`flex flex-col items-center rounded-2xl p-1.5 text-center ring-1 transition active:scale-95 ${speciesId === sp.id ? "bg-primary/15 ring-2 ring-primary" : "bg-card/50 ring-border/70 hover:bg-card"}`}>
                      <BuddyArt species={sp} shiny={shiny} stage="filhote" size={56} still />
                      <span className="w-full truncate text-[11px] font-bold">{sp.name}</span>
                      <span className="lb-ink text-[10px] font-semibold" style={{ color: RARITY[sp.rarity].color }}>{RARITY[sp.rarity].label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <label className="flex items-center justify-between gap-3 rounded-xl bg-card/50 p-3 ring-1 ring-border/70">
        <span className="inline-flex items-center gap-1.5 text-sm font-medium"><Sparkles className="h-4 w-4 text-[#FDE047]" />Brilhante garantido</span>
        <Switch checked={shiny} onCheckedChange={setShiny} />
      </label>

      <div className="space-y-1.5">
        <Label htmlFor="gift-msg">Mensagem no anúncio (opcional)</Label>
        <Textarea id="gift-msg" value={message} maxLength={200} rows={2} onChange={(e) => setMessage(e.target.value)} className="rounded-xl" placeholder="Ex.: Boas festas e bons estudos!" />
        <p className="text-right text-xs text-muted-foreground">{message.length}/200</p>
      </div>

      {pending && <p className="text-xs font-semibold text-muted-foreground">Ao agendar, o presente marcado para {fmtDay(pending.day)} é substituído (um presente que já está acontecendo hoje continua, a menos que o novo seja para hoje).</p>}
      <Button variant="hero" className="gap-2 rounded-full" onClick={() => void save()} disabled={busy || missing}><Gift className="h-4 w-4" />{busy ? "Salvando…" : "Agendar presente"}</Button>
      {missing && (
        <div data-testid="gift-needs-db" className="space-y-1.5 rounded-2xl bg-amber-500/10 p-3 text-sm ring-1 ring-amber-500/40">
          <p className="font-bold">Falta ativar o presente no banco do site</p>
          <p className="text-muted-foreground">
            No Lovable, abra Cloud → Database → Manage → SQL editor e rode, nesta ordem, o conteúdo de
            {" "}<code className="font-mono text-xs">supabase/migrations/20261212150000_buddy_server_mastery.sql</code> e de
            {" "}<code className="font-mono text-xs">supabase/migrations/20261213120000_buddy_gift.sql</code>. Depois recarregue esta página.
          </p>
        </div>
      )}
      {notice && <p className="text-sm font-semibold text-secondary">{notice}</p>}
      {error && <p className="text-sm font-semibold text-destructive">{error}</p>}

      {list && list.items.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold">Presentes recentes</p>
          <ul className="space-y-2">
            {list.items.map((c) => {
              const st = status(c, today);
              const sp = speciesById(c.species);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-background/40 p-3 text-sm ring-1 ring-border/60">
                  <span className="font-bold">{fmtDay(c.day)}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${st.tone}`}>{st.label}</span>
                  <span className="text-muted-foreground">
                    {c.kind === "escolhido" ? `${sp?.name ?? c.species}${c.reveal ? "" : " (escondido)"}` : `Surpresa · ovo ${TIERS.find((t) => t.key === c.tier)?.label ?? c.tier}`}
                    {c.shiny ? " · ✨ Brilhante" : ""}
                  </span>
                  <span className="ml-auto text-xs font-semibold">{c.claims} {c.claims === 1 ? "resgate" : "resgates"}</span>
                  {!c.canceled && today && c.day >= today && (
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => void cancel(c.id)} disabled={busy}>Cancelar</Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
