import { useState } from "react";
import { Egg, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EggArt, BuddyArt } from "@/components/buddys/BuddyArt";
import { HatchDialog } from "@/components/buddys/HatchDialog";
import { useBuddys } from "@/hooks/useBuddys";
import { FAMILIES, MAX_COPIES, RARITY, SPECIES, TIERS, adminHatch, type Family, type StudyResult, type TierKey } from "@/lib/buddys";
import { adminHatchServer } from "@/lib/buddysServer";
import { isServerMissing } from "@/lib/serverMissing";
import { AdminBuddyGift } from "@/components/admin/AdminBuddyGift";
import { AdminBuddyEvents } from "@/components/admin/AdminBuddyEvents";

/**
 * Ferramenta do admin: choca qualquer ovo (ou um Buddy específico) na coleção deste aparelho.
 * O acesso à página é decidido no servidor (papel admin); aqui não há créditos nem plano envolvidos.
 */
export function AdminBuddyHatcher() {
  const { uid, state } = useBuddys();
  const [tier, setTier] = useState<TierKey>("estrela");
  const [family, setFamily] = useState<Family | "auto">("auto");
  const [speciesId, setSpeciesId] = useState<string>("sorteio");
  const [pro, setPro] = useState(true);
  const [shiny, setShiny] = useState(false);
  const [result, setResult] = useState<StudyResult | null>(null);
  const [msg, setMsg] = useState("");

  const [busy, setBusy] = useState(false);
  const hatch = async () => {
    const opts = { pro, shiny, speciesId: speciesId === "sorteio" ? undefined : speciesId, family: family === "auto" ? null : family };
    let res: StudyResult;
    let localOnly = !uid;
    if (uid) {
      // Com login: choca na coleção do servidor (o servidor confere se é admin; não conta no ranking).
      setBusy(true);
      try { res = await adminHatchServer(uid, tier, opts); }
      catch (e) {
        // Banco dos Buddys ainda sem a atualização: choca na coleção deste aparelho, como sem login.
        if (!isServerMissing(e)) { setMsg("Não deu para chocar agora. Tente de novo em instantes."); return; }
        res = adminHatch(uid, tier, opts);
        localOnly = true;
      }
      finally { setBusy(false); }
    } else res = adminHatch(uid, tier, opts);
    if (res.hatched) {
      setResult(res);
      setMsg(uid && localOnly ? "Chocado só neste aparelho: a atualização do banco dos Buddys (20261212150000_buddy_server_mastery.sql) ainda não foi aplicada no site." : "");
    }
    else setMsg(speciesId === "sorteio" ? "Todos os Buddys possíveis para esse ovo já têm 3 cópias." : `Esse Buddy já tem ${MAX_COPIES} cópias — o limite.`);
  };

  return (
    <div className="space-y-5">
      <AdminBuddyEvents />
      <AdminBuddyGift />

      <h3 className="pt-2 font-display text-lg font-black">Chocar ovos de teste</h3>
      <p className="text-sm text-muted-foreground">
        Choque qualquer ovo para testar a coleção. Vale só para a coleção deste aparelho e respeita o limite de {MAX_COPIES} cópias por Buddy.
      </p>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {TIERS.map((t) => (
          <button key={t.key} type="button" aria-pressed={tier === t.key} onClick={() => setTier(t.key)}
            className={`flex flex-col items-center rounded-2xl p-2 ring-1 transition active:scale-95 ${tier === t.key ? "bg-primary/15 ring-2 ring-primary" : "bg-card/50 ring-border/70"}`}>
            <EggArt tier={t.key} size={52} still />
            <span className="text-xs font-black">{t.min >= 120 ? "2 h" : `${t.min} min`}</span>
            <span className="text-[10px] text-muted-foreground">{t.label}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Família (matéria)</Label>
          <Select value={family} onValueChange={(v) => setFamily(v as Family | "auto")}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Sorteio</SelectItem>
              {(Object.keys(FAMILIES) as Family[]).map((f) => <SelectItem key={f} value={f}>{FAMILIES[f].label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Buddy específico (opcional)</Label>
          <Select value={speciesId} onValueChange={setSpeciesId}>
            <SelectTrigger className="rounded-xl"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72">
              <SelectItem value="sorteio">Sortear pelo ovo</SelectItem>
              {SPECIES.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} · {RARITY[s.rarity].label}{s.pro ? " · Pro" : ""} ({state.owned[s.id]?.count ?? 0}/{MAX_COPIES})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className="flex items-center justify-between gap-3 rounded-xl bg-card/50 p-3 ring-1 ring-border/70">
          <span className="text-sm font-medium">Sortear como assinante Pro</span>
          <Switch checked={pro} onCheckedChange={setPro} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-xl bg-card/50 p-3 ring-1 ring-border/70">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium"><Sparkles className="h-4 w-4 text-[#FDE047]" />Forçar Brilhante</span>
          <Switch checked={shiny} onCheckedChange={setShiny} />
        </label>
      </div>

      <Button variant="hero" className="gap-2 rounded-full" onClick={() => void hatch()} disabled={busy}><Egg className="h-4 w-4" />{busy ? "Chocando…" : "Chocar ovo"}</Button>
      {msg && <p className="text-sm font-semibold text-destructive">{msg}</p>}

      <div>
        <p className="mb-2 text-sm font-semibold">Coleção deste aparelho: {Object.keys(state.owned).length}/{SPECIES.length}</p>
        <div className="flex flex-wrap gap-2">
          {SPECIES.filter((s) => state.owned[s.id]).map((s) => (
            <div key={s.id} className="flex flex-col items-center rounded-xl bg-card/50 p-1.5 ring-1 ring-border/60" title={s.name}>
              <BuddyArt species={s} shiny={!!state.owned[s.id].useShiny} size={44} still />
              <span className="text-[10px] font-bold">{state.owned[s.id].count}/{MAX_COPIES}</span>
            </div>
          ))}
        </div>
      </div>

      <HatchDialog result={result} onClose={() => setResult(null)} />
    </div>
  );
}
