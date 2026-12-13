import { supabase } from "@/integrations/supabase/client";
import {
  MAX_COPIES, TIERS, loadBuddys, saveBuddys, speciesById, tierByKey,
  type BuddyState, type Family, type OwnedBuddy, type StudyResult, type TierKey,
} from "@/lib/buddys";

/**
 * Coleção de Buddys no servidor (contas logadas). O servidor cronometra a sessão, sorteia o ovo e
 * soma XP e maestria; aqui só chamamos as funções e guardamos uma cópia no aparelho para abrir rápido.
 */

interface ServerOwned {
  species_id: string;
  xp: number;
  count: number;
  ranked: number;
  shiny: number;
  ranked_shiny: number;
  use_shiny: boolean;
  mastery: number;
  hatched_at: string;
}
interface ServerProfile {
  active: string | null;
  hatched: number;
  total_minutes: number;
  best_session: number;
  by_tier: Record<string, number> | null;
  imported_at: string | null;
}
export interface ServerState { profile: ServerProfile | null; owned: ServerOwned[] | null }

export interface MasteryGain { speciesId: string; before: number; after: number; gained: number }
export interface ServerFinishResult { result: StudyResult; mastery: MasteryGain | null; closed: boolean }

const rpc = (name: string, args?: Record<string, unknown>) =>
  (supabase.rpc as unknown as (n: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(name, args);

const n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));

export function toBuddyState(st: ServerState): BuddyState {
  const owned: Record<string, OwnedBuddy> = {};
  for (const o of st.owned ?? []) {
    if (!speciesById(o.species_id)) continue;
    owned[o.species_id] = {
      xp: n(o.xp),
      count: Math.min(MAX_COPIES, Math.max(1, n(o.count))),
      hatchedAt: String(o.hatched_at || ""),
      shiny: n(o.shiny),
      useShiny: !!o.use_shiny && n(o.shiny) > 0,
      mastery: n(o.mastery),
      ranked: n(o.ranked),
    };
  }
  const p = st.profile;
  const byTier: BuddyState["byTier"] = {};
  for (const t of TIERS) if (p?.by_tier?.[t.key]) byTier[t.key] = n(p.by_tier[t.key]);
  return {
    owned,
    active: p?.active && owned[p.active] ? p.active : null,
    hatched: n(p?.hatched),
    totalMinutes: n(p?.total_minutes),
    bestSession: n(p?.best_session),
    byTier,
  };
}

function apply(uid: string, data: unknown): BuddyState | null {
  const st = data as ServerState | null;
  if (!st || typeof st !== "object" || !("owned" in st)) return null;
  const s = toBuddyState(st);
  saveBuddys(uid, s);
  return s;
}

/** Traz a coleção que estava só no aparelho, uma única vez por conta (não pontua no ranking). */
async function importLocalOnce(uid: string): Promise<BuddyState | null> {
  const mine = loadBuddys(uid);
  const local = Object.keys(mine.owned).length ? mine : loadBuddys(null);
  const { data, error } = await rpc("buddy_import_local", {
    _owned: local.owned,
    _active: local.active,
    _stats: { hatched: local.hatched, totalMinutes: local.totalMinutes, bestSession: local.bestSession },
  });
  if (error) throw new Error(error.message);
  return apply(uid, data);
}

let inflight: Promise<BuddyState | null> | null = null;
let lastSync = { uid: "", at: 0 };

/** Atualiza a cópia local com o servidor (agrupa chamadas próximas de vários componentes). */
export function fetchServerBuddys(uid: string, force = false): Promise<BuddyState | null> {
  if (!force && lastSync.uid === uid && Date.now() - lastSync.at < 30_000) return Promise.resolve(null);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const { data, error } = await rpc("get_my_buddys");
      if (error) throw new Error(error.message);
      const st = data as ServerState;
      lastSync = { uid, at: Date.now() };
      if (st?.profile && !st.profile.imported_at) return await importLocalOnce(uid);
      return apply(uid, st);
    } catch (e) {
      console.warn("Buddys: servidor indisponível, usando a cópia do aparelho", e);
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export async function startServerSession(): Promise<string | null> {
  const { data, error } = await rpc("buddy_session_start");
  if (error || typeof data !== "string") return null;
  return data;
}

interface RawFinish {
  error?: string;
  counted?: number;
  tier?: TierKey | null;
  hatched?: { species: string; isNew: boolean; shiny: boolean; copies: number } | null;
  maxed?: boolean;
  evolved?: { species: string; stage: string } | null;
  mastery?: { species: string; before: number; after: number; gained: number } | null;
  state?: ServerState;
}

function toResult(r: RawFinish): StudyResult {
  const sp = r.hatched ? speciesById(r.hatched.species) : undefined;
  const ev = r.evolved ? speciesById(r.evolved.species) : undefined;
  return {
    counted: n(r.counted),
    tier: sp ? tierByKey(r.tier) ?? null : null,
    hatched: sp && r.hatched ? { species: sp, isNew: !!r.hatched.isNew, shiny: !!r.hatched.shiny, copies: n(r.hatched.copies) } : null,
    maxed: !!r.maxed,
    evolved: ev && r.evolved ? { species: ev, stage: r.evolved.stage } : null,
  };
}

/** Entrega a sessão ao servidor. Lança erro se a chamada falhar (o app cai no modo local). */
export async function finishServerSession(
  uid: string,
  sessionId: string,
  opts: { minutes: number; correct: number; family: Family | null },
): Promise<ServerFinishResult> {
  const { data, error } = await rpc("buddy_session_finish", {
    _session: sessionId,
    _minutes: Math.max(0, Math.floor(opts.minutes)),
    _correct: Math.max(0, Math.floor(opts.correct)),
    _family: opts.family,
  });
  if (error) throw new Error(error.message);
  const r = (data ?? {}) as RawFinish;
  if (r.state) apply(uid, r.state);
  if (r.error === "session_closed") {
    return { result: { counted: 0, tier: null, hatched: null, evolved: null }, mastery: null, closed: true };
  }
  const m = r.mastery && speciesById(r.mastery.species)
    ? { speciesId: r.mastery.species, before: n(r.mastery.before), after: n(r.mastery.after), gained: n(r.mastery.gained) }
    : null;
  return { result: toResult(r), mastery: m, closed: false };
}

/** Troca de companheiro: muda na hora no aparelho e confirma no servidor. */
export async function setActiveServer(uid: string, speciesId: string): Promise<void> {
  const s = loadBuddys(uid);
  if (s.owned[speciesId]) { s.active = speciesId; saveBuddys(uid, s); }
  const { data, error } = await rpc("buddy_set_active", { _species: speciesId });
  if (!error) apply(uid, data);
}

export async function setShinyServer(uid: string, speciesId: string, on: boolean): Promise<void> {
  const s = loadBuddys(uid);
  const b = s.owned[speciesId];
  if (b && b.shiny) { b.useShiny = on; saveBuddys(uid, s); }
  const { data, error } = await rpc("buddy_set_shiny", { _species: speciesId, _on: on });
  if (!error) apply(uid, data);
}

/** Painel admin: choca na própria coleção (o servidor confere o papel de admin; não conta no ranking). */
export async function adminHatchServer(
  uid: string,
  tierKey: TierKey,
  opts: { pro: boolean; speciesId?: string; shiny?: boolean; family?: Family | null },
): Promise<StudyResult> {
  const { data, error } = await rpc("buddy_admin_hatch", {
    _tier: tierKey,
    _species: opts.speciesId ?? null,
    _shiny: !!opts.shiny,
    _family: opts.family ?? null,
    _pro: opts.pro,
  });
  if (error) throw new Error(error.message);
  const r = (data ?? {}) as RawFinish;
  if (r.state) apply(uid, r.state);
  return toResult(r);
}

export interface RareRow { userId: string; name: string; score: number; distinct: number; bestSpecies: string | null; bestShiny: boolean }
export interface MasteryRow { userId: string; name: string; mastered: number; points: number; bestSpecies: string | null; bestMastery: number }

export async function loadRareRanking(): Promise<RareRow[]> {
  const { data, error } = await rpc("get_buddy_rare_ranking", { _limit: 100 });
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
    userId: String(r.user_id), name: String(r.display_name || ""), score: n(r.score), distinct: n(r.distinct_count),
    bestSpecies: (r.best_species as string) ?? null, bestShiny: !!r.best_shiny,
  }));
}

export async function loadMasteryRanking(): Promise<MasteryRow[]> {
  const { data, error } = await rpc("get_buddy_mastery_ranking", { _limit: 100 });
  if (error) throw new Error(error.message);
  return (Array.isArray(data) ? data : []).map((r: Record<string, unknown>) => ({
    userId: String(r.user_id), name: String(r.display_name || ""), mastered: n(r.mastered), points: n(r.points),
    bestSpecies: (r.best_species as string) ?? null, bestMastery: n(r.best_mastery),
  }));
}
