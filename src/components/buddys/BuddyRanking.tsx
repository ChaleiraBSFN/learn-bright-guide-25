import { useEffect, useState } from "react";
import { Crown, Gem, Medal } from "lucide-react";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { MasteryRing } from "@/components/buddys/MasteryTrack";
import { loadMasteryRanking, loadRareRanking, type MasteryRow, type RareRow } from "@/lib/buddysServer";
import { masteryOf, masteryTitle } from "@/lib/buddyMastery";
import { RARITY, speciesById } from "@/lib/buddys";
import { tx } from "@/i18n/tx";

type Board = "raros" | "maestria";
interface Row { userId: string; name: string; main: string; sub: string; speciesId: string | null; shiny: boolean; level: number }

const PODIUM = [
  { h: "h-16", tint: "220 14% 70%", label: "2º" },
  { h: "h-24", tint: "45 93% 55%", label: "1º" },
  { h: "h-12", tint: "25 75% 50%", label: "3º" },
];

const fromRare = (r: RareRow): Row => ({
  userId: r.userId, name: r.name || tx("Estudante"), speciesId: r.bestSpecies, shiny: r.bestShiny, level: 0,
  main: tx("{n} pts").replace("{n}", String(r.score)),
  sub: tx(r.distinct === 1 ? "{n} Buddy" : "{n} Buddys").replace("{n}", String(r.distinct)),
});
const fromMastery = (r: MasteryRow): Row => {
  const sp = speciesById(r.bestSpecies);
  const level = sp ? masteryOf(sp, r.bestMastery).level : 0;
  const title = masteryTitle(level);
  return {
    userId: r.userId, name: r.name || tx("Estudante"), speciesId: r.bestSpecies, shiny: false, level,
    main: tx(r.mastered === 1 ? "{n} completa" : "{n} completas").replace("{n}", String(r.mastered)),
    sub: sp && title ? tx(title).replace("{nome}", sp.name) : tx("{n} pts").replace("{n}", String(r.points)),
  };
};

/** Ranking global de Buddys: quem tem os mais raros e quem completou mais trilhas de maestria. */
export function BuddyRanking({ myId }: { myId: string | null }) {
  const [board, setBoard] = useState<Board>("maestria");
  const [rows, setRows] = useState<Record<Board, Row[] | null>>({ raros: null, maestria: null });
  const [failed, setFailed] = useState<Record<Board, boolean>>({ raros: false, maestria: false });

  useEffect(() => {
    if (rows[board]) return;
    let alive = true;
    (board === "raros" ? loadRareRanking().then((l) => l.map(fromRare)) : loadMasteryRanking().then((l) => l.map(fromMastery)))
      .then((l) => { if (alive) setRows((r) => ({ ...r, [board]: l })); })
      .catch(() => { if (alive) { setFailed((f) => ({ ...f, [board]: true })); setRows((r) => ({ ...r, [board]: [] })); } });
    return () => { alive = false; };
  }, [board, rows]);

  const list = rows[board];
  const me = list && myId ? list.findIndex((r) => r.userId === myId) : -1;
  const top3 = list?.slice(0, 3) ?? [];
  const art = (r: Row, size: number) => {
    const sp = speciesById(r.speciesId);
    if (!sp) return <span className="grid place-items-center rounded-full bg-foreground/10" style={{ width: size, height: size }}>?</span>;
    return <MasteryRing level={r.level} size={size}><BuddyArt species={sp} stage="mestre" shiny={r.shiny} size={size} still /></MasteryRing>;
  };

  return (
    <div className="space-y-4">
      <div className="flex rounded-full bg-foreground/5 p-1">
        {([["maestria", Medal, tx("Maestria")], ["raros", Gem, tx("Buddys raros")]] as const).map(([k, Icon, label]) => (
          <button key={k} type="button" onClick={() => setBoard(k)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-sm font-semibold transition-all ${board === k ? "bg-background text-foreground shadow" : "text-muted-foreground hover:text-foreground"}`}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {board === "maestria"
          ? tx("Top global de Maestria: primeiro quem completou mais trilhas de Buddys, depois quem tem mais pontos de maestria.")
          : tx("Pontos por Buddy chocado estudando: comum 1, raro 3, épico 8, lendário 20 e supremo 50. Brilhante vale o dobro.")}
      </p>
      {myId && list && (
        <p className={`rounded-2xl px-3 py-2 text-sm font-semibold ${me >= 0 ? "bg-primary/15 text-primary" : "bg-foreground/5 text-muted-foreground"}`}>
          {me >= 0 ? tx("Você está em #{n} neste ranking!").replace("{n}", String(me + 1))
            : board === "maestria" ? tx("Você ainda não está aqui: estude com seu companheiro para subir na trilha de maestria.")
            : tx("Você ainda não está aqui: estude com o cronômetro para chocar ovos.")}
        </p>
      )}

      {!list ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted" />)}</div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center gap-2 p-8 text-center">
          <Crown className="h-10 w-10 text-muted-foreground/40" />
          <p className="font-medium">{failed[board] ? tx("O ranking de Buddys ainda não está disponível.") : tx("Ninguém neste ranking ainda")}</p>
          <p className="text-sm text-muted-foreground">{failed[board] ? tx("Tente de novo mais tarde.") : tx("Seja o primeiro: estude com o cronômetro da rotina!")}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 items-end gap-2">
            {[top3[1], top3[0], top3[2]].map((u, i) => u ? (
              <div key={u.userId} className="flex flex-col items-center gap-1 text-center">
                <div className="relative">{art(u, i === 1 ? 64 : 52)}{i === 1 && <Crown className="absolute -top-4 left-1/2 h-5 w-5 -translate-x-1/2 text-yellow-400" />}</div>
                <p className="w-full truncate text-sm font-semibold">{u.name}</p>
                <p className="text-xs font-bold tabular-nums">{u.main}</p>
                <p className="w-full truncate text-[11px] text-muted-foreground">{u.sub}</p>
                <div className={`grid w-full place-items-center rounded-t-2xl font-display text-xl font-black ${PODIUM[i].h}`}
                  style={{ background: `linear-gradient(180deg, hsl(${PODIUM[i].tint} / 0.35), hsl(${PODIUM[i].tint} / 0.08))` }}>{PODIUM[i].label}</div>
              </div>
            ) : <div key={i} />)}
          </div>
          <ol className="space-y-1.5">
            {list.slice(3).map((u, idx) => {
              const mine = u.userId === myId;
              const sp = speciesById(u.speciesId);
              return (
                <li key={u.userId} className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${mine ? "bg-primary/15 ring-1 ring-primary/40" : "bg-card ring-1 ring-foreground/5"}`}>
                  <span className="w-7 text-center text-sm font-bold tabular-nums text-muted-foreground">{idx + 4}</span>
                  {art(u, 34)}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{u.name}{mine && <span className="ml-1.5 text-xs text-primary">({tx("você")})</span>}</p>
                    <p className="lb-ink truncate text-[11px]" style={{ color: sp && board === "raros" ? RARITY[sp.rarity].color : undefined }}>{u.sub}</p>
                  </div>
                  <span className="font-display text-sm font-bold tabular-nums">{u.main}</span>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
